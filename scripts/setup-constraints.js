require('dotenv').config({ path: '.env.local' });
const neo4j = require('neo4j-driver');

async function main() {
  const driver = neo4j.driver(
    process.env.COGNODB_URI,
    neo4j.auth.basic(process.env.COGNODB_USER, process.env.COGNODB_PASSWORD)
  );
  const session = driver.session();
  try {
    await session.run(
      'CREATE CONSTRAINT package_name IF NOT EXISTS FOR (p:Package) REQUIRE p.name IS UNIQUE'
    );
    await session.run(
      'CREATE CONSTRAINT maintainer_username IF NOT EXISTS FOR (m:Maintainer) REQUIRE m.username IS UNIQUE'
    );
    console.log('Constraints created successfully');
  } finally {
    await session.close();
    await driver.close();
  }
}

main().catch(console.error);