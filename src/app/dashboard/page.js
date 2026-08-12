'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function DashboardPage() {
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [maintainers, setMaintainers] = useState([]);

  useEffect(() => {
    fetch('/api/dashboard?limit=15')
      .then((res) => {
        if (!res.ok) throw new Error('bad response');
        return res.json();
      })
      .then((json) => {
        setMaintainers(json.maintainers);
        setStatus('success');
      })
      .catch(() => setStatus('error'));
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-medium mb-2">Maintainer blast radius</h1>
      <p className="text-wire mb-8 max-w-lg text-sm">
        Maintainers who control the most packages in this graph — a proxy for how much of the
        ecosystem a single compromised account could affect.
      </p>

      {status === 'loading' && (
        <div className="border border-wire/30 rounded-md p-8 text-center text-wire text-sm">
          Aggregating maintainer data…
        </div>
      )}

      {status === 'error' && (
        <div className="border border-signal/40 bg-signal/5 rounded-md p-8 text-center">
          <p className="font-medium mb-1">Couldn't reach the database</p>
          <p className="text-wire text-sm">Try again in a moment.</p>
        </div>
      )}

      {status === 'success' && maintainers.length === 0 && (
        <div className="border border-wire/20 rounded-md p-8 text-center text-wire text-sm">
          No maintainer overlaps found in this dataset.
        </div>
      )}

      {status === 'success' && maintainers.length > 0 && (
        <ul className="border border-wire/20 rounded-md divide-y divide-wire/15">
          {maintainers.map((m, i) => (
            <li key={m.maintainer} className="px-4 py-3 text-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-mono text-signal">{m.maintainer}</span>
                <span className="text-xs text-wire">{m.packageCount} packages</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {m.packages.map((pkg) => (
                  <Link
                    key={pkg}
                    href={`/package/${encodeURIComponent(pkg)}`}
                    className="font-mono text-xs bg-ink/5 hover:bg-signal/10 hover:text-signal px-2 py-0.5 rounded"
                  >
                    {pkg}
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}