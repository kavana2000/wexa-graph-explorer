require('dotenv').config({ path: '.env.local' });
const neo4j = require('neo4j-driver');

const SEED_PACKAGES = ['express', 'react', 'lodash', 'axios', 'next', 'vue', 'chalk', 'commander'];
const MAX_PACKAGES = 250;
const MAX_DEPTH = 3;
const DELAY_MS = 150; // be polite to the npm registry
const MAX_RETRIES = 4;

const driver = neo4j.driver(
  process.env.COGNODB_URI,
  neo4j.auth.basic(process.env.COGNODB_USER, process.env.COGNODB_PASSWORD),
  {
    maxConnectionLifetime: 60_000,       // recycle connections every 60s
    maxConnectionPoolSize: 5,             // free tier allows up to 200, but keep it small
    connectionAcquisitionTimeout: 30_000,
    connectionTimeout: 15_000,
  }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Run a single Cypher statement with its own fresh session + retry on transient errors
async function runCypher(cypher, params = {}) {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const session = driver.session();
    try {
      const result = await session.run(cypher, params);
      return result;
    } catch (err) {
      const transient =
        err.code === 'ServiceUnavailable' ||
        err.retriable === true ||
        err.retryable === true ||
        /ECONNRESET|ETIMEDOUT/.test(err.message || '');
      if (transient && attempt < MAX_RETRIES) {
        const backoff = 500 * attempt;
        console.log(`  transient error (attempt ${attempt}/${MAX_RETRIES}), retrying in ${backoff}ms...`);
        await sleep(backoff);
        continue;
      }
      throw err;
    } finally {
      await session.close();
    }
  }
}

async function fetchPackageMeta(name) {
  const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`);
  if (!res.ok) return null;
  return res.json();
}

async function fetchDownloads(name) {
  try {
    const res = await fetch(`https://api.npmjs.org/downloads/point/last-week/${encodeURIComponent(name)}`);
    if (!res.ok) return 0;
    const data = await res.json();
    return data.downloads || 0;
  } catch {
    return 0;
  }
}

async function savePackage(meta, downloads) {
  const latestVersion = meta['dist-tags']?.latest;
  const latest = meta.versions?.[latestVersion];
  if (!latest) return [];

  await runCypher(
    `MERGE (p:Package {name: $name})
     SET p.description = $description,
         p.latestVersion = $latestVersion,
         p.weeklyDownloads = $downloads`,
    {
      name: meta.name,
      description: meta.description || '',
      latestVersion,
      downloads: neo4j.int(downloads),
    }
  );

  for (const m of meta.maintainers || []) {
    await runCypher(
      `MERGE (mt:Maintainer {username: $username})
       SET mt.email = $email
       WITH mt
       MATCH (p:Package {name: $pkgName})
       MERGE (mt)-[:MAINTAINS]->(p)`,
      { username: m.name, email: m.email || '', pkgName: meta.name }
    );
  }

  const versionEntries = Object.entries(meta.versions).slice(-8);
  for (const [ver, verData] of versionEntries) {
    await runCypher(
      `MATCH (p:Package {name: $pkgName})
       MERGE (v:Version {semver: $ver, package: $pkgName})
       SET v.releaseDate = $releaseDate,
           v.deprecated = $deprecated
       MERGE (p)-[:PUBLISHED]->(v)`,
      {
        pkgName: meta.name,
        ver,
        releaseDate: meta.time?.[ver] || null,
        deprecated: !!verData.deprecated,
      }
    );
  }

  return Object.keys(latest.dependencies || {});
}

async function saveDependency(from, to) {
  await runCypher(
    `MERGE (a:Package {name: $from})
     MERGE (b:Package {name: $to})
     MERGE (a)-[:DEPENDS_ON]->(b)`,
    { from, to }
  );
}

async function main() {
  const visited = new Set();
  const queue = SEED_PACKAGES.map((name) => ({ name, depth: 0 }));

  while (queue.length > 0 && visited.size < MAX_PACKAGES) {
    const { name, depth } = queue.shift();
    if (visited.has(name) || depth > MAX_DEPTH) continue;
    visited.add(name);

    console.log(`[${visited.size}/${MAX_PACKAGES}] ${name} (depth ${depth})`);

    try {
      const meta = await fetchPackageMeta(name);
      await sleep(DELAY_MS);
      if (!meta || !meta.versions) {
        console.log(`  skip: no metadata for ${name}`);
        continue;
      }

      const downloads = await fetchDownloads(name);
      await sleep(DELAY_MS);

      const depNames = await savePackage(meta, downloads);

      for (const dep of depNames) {
        await saveDependency(name, dep);
        if (!visited.has(dep) && depth < MAX_DEPTH) {
          queue.push({ name: dep, depth: depth + 1 });
        }
      }
    } catch (err) {
      console.error(`  FAILED on ${name} after retries: ${err.message}`);
      console.log('  continuing with next package...');
    }
  }

  console.log(`Done. Seeded ${visited.size} packages.`);
  await driver.close();
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});