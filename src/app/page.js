'use client';

import { useState } from 'react';
import Link from 'next/link';

const EXAMPLE_PACKAGES = ['express', 'react', 'lodash', 'axios', 'next', 'vue'];

export default function HomePage() {
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | success | notfound | error
  const [data, setData] = useState(null);

  async function runSearch(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setStatus('loading');
    setData(null);
    try {
      const res = await fetch(`/api/package/${encodeURIComponent(trimmed)}?depth=3`);
      if (res.status === 404) {
        setStatus('notfound');
        return;
      }
      if (!res.ok) {
        setStatus('error');
        return;
      }
      const json = await res.json();
      setData(json);
      setStatus('success');
    } catch {
      setStatus('error');
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    runSearch(input);
  }

  return (
    <div>
      <h1 className="text-2xl font-medium mb-2">Explore an npm package's dependency graph</h1>
      <p className="text-wire mb-8 max-w-lg">
        Search any package we've indexed to see its transitive dependencies and which
        maintainers control them.
      </p>

      <form onSubmit={handleSubmit} className="flex gap-2 mb-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g. express"
          className="flex-1 border border-wire/40 bg-white/50 px-4 py-2.5 rounded-md font-mono text-sm
                     focus:outline-none focus:ring-2 focus:ring-signal/40 focus:border-signal"
        />
        <button
          type="submit"
          className="bg-ink text-paper px-5 py-2.5 rounded-md text-sm font-medium hover:bg-signal transition-colors"
        >
          Search
        </button>
      </form>

      <div className="flex gap-2 flex-wrap mb-10 text-xs">
        <span className="text-wire">try:</span>
        {EXAMPLE_PACKAGES.map((pkg) => (
          <button
            key={pkg}
            onClick={() => {
              setInput(pkg);
              runSearch(pkg);
            }}
            className="font-mono text-signal hover:underline"
          >
            {pkg}
          </button>
        ))}
      </div>

      {status === 'loading' && (
        <div className="border border-wire/30 rounded-md p-8 text-center text-wire text-sm">
          Querying the graph…
        </div>
      )}

      {status === 'notfound' && (
        <div className="border border-signal/40 bg-signal/5 rounded-md p-8 text-center">
          <p className="font-medium mb-1">No package named "{input.trim()}" in this graph</p>
          <p className="text-wire text-sm">
            This dataset covers a seeded subset of npm, not the full registry. Try one of the
            examples above.
          </p>
        </div>
      )}

      {status === 'error' && (
        <div className="border border-signal/40 bg-signal/5 rounded-md p-8 text-center">
          <p className="font-medium mb-1">Couldn't reach the database</p>
          <p className="text-wire text-sm">The graph database may be temporarily unreachable. Try again in a moment.</p>
        </div>
      )}

      {status === 'success' && data && (
        <div>
          <div className="border border-wire/30 rounded-md p-5 mb-6">
            <div className="flex items-baseline justify-between mb-1">
              <h2 className="font-mono font-medium text-lg">{data.package.name}</h2>
              <span className="font-mono text-xs text-wire">v{data.package.latestVersion}</span>
            </div>
            <p className="text-sm text-wire mb-3">{data.package.description || 'No description available.'}</p>
            <div className="flex items-center justify-between">
              <span className="text-xs text-wire">
                {data.package.weeklyDownloads.toLocaleString()} weekly downloads
              </span>
              <Link
                href={`/package/${encodeURIComponent(data.package.name)}`}
                className="text-xs text-signal hover:underline"
              >
                view maintainer risk →
              </Link>
            </div>
          </div>

          <h3 className="text-sm font-medium mb-3 text-wire">
            Dependencies (up to 3 hops) — {data.dependencies.length} found
          </h3>

          {data.dependencies.length === 0 ? (
            <div className="border border-wire/20 rounded-md p-6 text-center text-wire text-sm">
              No dependencies found within 3 hops.
            </div>
          ) : (
            <ul className="border border-wire/20 rounded-md divide-y divide-wire/15">
              {data.dependencies.map((dep) => (
                <li key={dep.name} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="font-mono">{dep.name}</span>
                  <span className="text-xs text-wire">
                    {dep.weeklyDownloads.toLocaleString()} dl/wk
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
