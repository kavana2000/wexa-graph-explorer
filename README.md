# depgraph — npm supply-chain risk explorer

A web app for exploring npm package dependency trees and maintainer risk, backed by
[CognoDB](https://console.cognodb.com), a managed graph database.

## The use case

Every npm package sits inside a web of dependencies and maintainers. When a maintainer's
account is compromised (a real, recurring category of supply-chain attack), the blast radius
isn't just their own packages — it's every package, direct or transitive, that depends on
anything they maintain.

This app lets you:
- Search any package and see its full transitive dependency tree, several hops deep
- See which maintainers control a given package
- Surface **shared-maintainer exposure**: cases where a maintainer also owns a *different*
  package that some other package in the ecosystem depends on — a risk path that isn't visible
  by looking at any single package in isolation
- View a dashboard of maintainers who control the most packages (highest blast radius)

## Why a graph database?

The two questions this app is built around are naturally graph questions, and both get
awkward fast in a relational schema:

**1. Multi-hop dependency traversal.** "What does `express` transitively depend on, up to 3
levels deep?" In CognoDB this is one line:

```cypher
MATCH (p:Package {name: $name})-[:DEPENDS_ON*1..3]->(dep:Package)
RETURN DISTINCT dep.name, dep.weeklyDownloads
```

In a relational schema, `DEPENDS_ON` would be a self-referencing join table
(`package_id`, `depends_on_id`). Walking it 3 levels deep requires either a recursive CTE with
manual cycle handling, or 3 chained self-joins — and if you later want "any depth" instead of
a fixed number, the SQL has to change shape entirely. The Cypher query doesn't.

**2. Shared-maintainer exposure.** "Which packages are exposed because a maintainer of package
A also maintains package B, and package B feeds into some other package's dependency tree?"
This crosses two different relationship types (`MAINTAINS` and `DEPENDS_ON`) and a variable-
depth hop, in a single pattern match:

```cypher
MATCH (m:Maintainer)-[:MAINTAINS]->(p1:Package {name: $name})
MATCH (m)-[:MAINTAINS]->(p2:Package)
WHERE p1.name <> p2.name
MATCH (target:Package)-[:DEPENDS_ON*1..2]->(p2)
WHERE target.name <> p1.name
RETURN DISTINCT m.username, p2.name, target.name
```

In SQL, this is a multi-way self-join across two different join tables, with an extra
recursive step folded in for the dependency hop. It's not impossible, but it stops being
readable, and every added hop of depth makes the query longer rather than just changing a
number in a range.

In both cases, the graph model doesn't just make the query shorter — it makes the *question*
itself easy to ask in the first place, which matters when the whole point of the app is
letting someone explore "what if" chains they didn't know to look for.

## Data model

- **`Package`** — `name` (unique), `description`, `latestVersion`, `weeklyDownloads`
- **`Maintainer`** — `username` (unique), `email`
- **`Version`** — `semver`, `releaseDate`, `deprecated`

Relationships:
- `(Maintainer)-[:MAINTAINS]->(Package)`
- `(Package)-[:DEPENDS_ON]->(Package)` — self-referencing, this is what enables multi-hop
  traversal
- `(Package)-[:PUBLISHED]->(Version)`

<!-- Add your schema diagram image here, e.g.: ![data model](./docs/schema.png) -->

## Dataset

Seeded from the live npm registry (`registry.npmjs.org`), starting from 8 popular packages
(`express`, `react`, `lodash`, `axios`, `next`, `vue`, `chalk`, `commander`) and crawling their
dependency tree breadth-first up to 3 hops deep.

Current dataset size: **926 nodes, 1,148 relationships**.

## Setup

### 1. Create a CognoDB instance

1. Sign up at [console.cognodb.com/signup](https://console.cognodb.com/signup) (no card required)
2. Create a free (c0) instance, pick a region
3. Save the generated `bolt+s://...` URI and the password for user `cognodb` — the password is
   shown once

### 2. Configure environment variables

Create `.env.local` in the project root (never committed — already gitignored):

```
COGNODB_URI=bolt+s://<instance-id>.databases.cognodb.cloud
COGNODB_USER=cognodb
COGNODB_PASSWORD=<your-generated-password>
```

### 3. Install dependencies

```bash
npm install
```

### 4. Set up database constraints

```bash
node scripts/setup-constraints.js
```

### 5. Seed the graph

```bash
node scripts/seed.js
```

Takes a few minutes — it rate-limits requests to the npm registry on purpose. Prints progress
as it goes.

### 6. Run the app

```bash
npm run dev
```

Visit `http://localhost:3000`.

## Project structure

```
src/
  app/
    page.js                    → search page
    dashboard/page.js          → maintainer risk dashboard
    package/[name]/page.js     → per-package risk detail
    api/
      package/[name]/route.js       → package info + dependency tree
      package/[name]/risk/route.js  → shared-maintainer risk
      dashboard/route.js            → top maintainers by package count
  lib/
    db.js       → CognoDB driver connection
    queries.js  → all parameterized Cypher queries
scripts/
  setup-constraints.js  → one-time uniqueness constraints
  seed.js               → crawls npm registry, loads the graph
```

## Main queries, explained

**`getDependencyTree(name, depth)`** — the multi-hop traversal. Walks `DEPENDS_ON` edges up to
`depth` hops (clamped 1–5), returns distinct packages sorted by popularity. Powers the search
page's results list.

**`getSharedMaintainerRisk(name)`** — the relational-awkward query. For the searched package,
finds maintainers who also own other packages, then checks whether those other packages sit in
some other package's dependency chain. Powers the per-package risk page.

**`getTopRiskyMaintainers(limit)`** — aggregate query, counts packages per maintainer, filters
to those with more than one. Powers the dashboard.

All values are passed as driver parameters (`$name`, `$limit`, etc.) — no string-concatenated
Cypher anywhere. The one exception is the hop-count bound in variable-length patterns
(`*1..N`), which Cypher requires as a literal integer rather than a parameter; this is clamped
server-side to a safe range (1–5) before being inserted, so it's never derived from
unsanitized user input.

## Error handling

All three API routes catch database errors and return a `503` with a plain-language message
rather than leaking a stack trace. The UI shows a dedicated error state for this case,
distinct from "no results found."

## Screenshots

<!-- Add screenshots here before submitting, e.g.:
![search page](./docs/schema.png)
![search page](./docs/search.png)
![dashboard](./docs/dashboardscreen.png)
![risk detail](./docs/riskdashboard.png)
-->

## Demo

- Hosted demo: <!-- add your deployed URL here -->
- Screen recording: <!-- add your recording link here -->
