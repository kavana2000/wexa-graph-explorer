import { getDriver } from './db';

/**
 * Run a query with its own session, always closing it afterward.
 * Every query in this file uses this — no raw string concatenation,
 * all values passed as parameters.
 */
async function query(cypher, params = {}) {
  const session = getDriver().session();
  try {
    const result = await session.run(cypher, params);
    return result.records;
  } finally {
    await session.close();
  }
}

/**
 * Basic info for a single package — used for the search/detail page header.
 */
export async function getPackageInfo(name) {
  const records = await query(
    `MATCH (p:Package {name: $name})
     RETURN p.name AS name,
            p.description AS description,
            p.latestVersion AS latestVersion,
            p.weeklyDownloads AS weeklyDownloads`,
    { name }
  );
  if (records.length === 0) return null;
  const r = records[0];
  return {
    name: r.get('name'),
    description: r.get('description'),
    latestVersion: r.get('latestVersion'),
    weeklyDownloads: r.get('weeklyDownloads')?.toNumber?.() ?? 0,
  };
}

/**
 * Multi-hop dependency traversal (2+ hops) — the required "multi-hop" query.
 * Returns distinct packages reachable within maxDepth hops, sorted by popularity.
 */
export async function getDependencyTree(name, maxDepth = 3) {
  // maxDepth is bounded and interpolated (not user string data) since Cypher
  // variable-length patterns don't accept parameters for hop counts.
  const safeDepth = Math.min(Math.max(parseInt(maxDepth, 10) || 1, 1), 5);
  const records = await query(
    `MATCH (p:Package {name: $name})-[:DEPENDS_ON*1..${safeDepth}]->(dep:Package)
     RETURN DISTINCT dep.name AS name,
            dep.description AS description,
            dep.weeklyDownloads AS weeklyDownloads
     ORDER BY weeklyDownloads DESC
     LIMIT 50`,
    { name }
  );
  return records.map((r) => ({
    name: r.get('name'),
    description: r.get('description'),
    weeklyDownloads: r.get('weeklyDownloads')?.toNumber?.() ?? 0,
  }));
}

/**
 * The "SQL-awkward" query, scoped to one package: for a given package,
 * find maintainers who also own other packages, where those other packages
 * are depended on by yet another package — i.e. this package's blast radius
 * via shared maintainers. This is the standout query for the README.
 */
export async function getSharedMaintainerRisk(name) {
  const records = await query(
    `MATCH (m:Maintainer)-[:MAINTAINS]->(p1:Package {name: $name})
     MATCH (m)-[:MAINTAINS]->(p2:Package)
     WHERE p1.name <> p2.name
     MATCH (target:Package)-[:DEPENDS_ON*1..2]->(p2)
     WHERE target.name <> p1.name
     RETURN DISTINCT m.username AS maintainer,
            p2.name AS alsoOwns,
            target.name AS exposedPackage
     LIMIT 30`,
    { name }
  );
  return records.map((r) => ({
    maintainer: r.get('maintainer'),
    alsoOwns: r.get('alsoOwns'),
    exposedPackage: r.get('exposedPackage'),
  }));
}

/**
 * Dashboard aggregate: maintainers with the largest "blast radius"
 * (most packages owned). Used on the risk dashboard landing page.
 */
export async function getTopRiskyMaintainers(limit = 15) {
  const records = await query(
    `MATCH (m:Maintainer)-[:MAINTAINS]->(p:Package)
     WITH m, count(p) AS packageCount, collect(p.name) AS packages
     WHERE packageCount > 1
     RETURN m.username AS maintainer, packageCount, packages
     ORDER BY packageCount DESC
     LIMIT $limit`,
    { limit: Math.min(Math.max(parseInt(limit, 10) || 15, 1), 50) }
  );
  return records.map((r) => ({
    maintainer: r.get('maintainer'),
    packageCount: r.get('packageCount')?.toNumber?.() ?? 0,
    packages: r.get('packages'),
  }));
}