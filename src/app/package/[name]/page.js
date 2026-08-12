'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';

export default function PackageRiskPage({ params }) {
  const { name } = use(params);
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [risk, setRisk] = useState([]);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    fetch(`/api/package/${encodeURIComponent(name)}/risk`)
      .then((res) => {
        if (!res.ok) throw new Error('bad response');
        return res.json();
      })
      .then((json) => {
        if (cancelled) return;
        setRisk(json.risk);
        setStatus('success');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [name]);

  return (
    <div>
      <Link href="/" className="text-xs text-wire hover:text-signal mb-6 inline-block">
        ← back to search
      </Link>
      <h1 className="text-2xl font-medium mb-1 font-mono">{name}</h1>
      <p className="text-wire mb-8 max-w-lg text-sm">
        Shared-maintainer exposure: other packages this package's maintainers also control, and
        what depends on those packages.
      </p>

      {status === 'loading' && (
        <div className="border border-wire/30 rounded-md p-8 text-center text-wire text-sm">
          Tracing maintainer overlap…
        </div>
      )}

      {status === 'error' && (
        <div className="border border-signal/40 bg-signal/5 rounded-md p-8 text-center">
          <p className="font-medium mb-1">Couldn't reach the database</p>
          <p className="text-wire text-sm">Try again in a moment.</p>
        </div>
      )}

      {status === 'success' && risk.length === 0 && (
        <div className="border border-moss/40 bg-moss/5 rounded-md p-8 text-center">
          <p className="font-medium mb-1 text-moss">No shared-maintainer exposure found</p>
          <p className="text-wire text-sm">
            None of this package's maintainers control other packages that feed into a shared
            dependency chain, at least within this dataset.
          </p>
        </div>
      )}

      {status === 'success' && risk.length > 0 && (
        <ul className="border border-wire/20 rounded-md divide-y divide-wire/15">
          {risk.map((r, i) => (
            <li key={i} className="px-4 py-3 text-sm flex flex-wrap gap-x-2 items-baseline">
              <span className="font-mono text-signal">{r.maintainer}</span>
              <span className="text-wire text-xs">also maintains</span>
              <span className="font-mono">{r.alsoOwns}</span>
              <span className="text-wire text-xs">which</span>
              <span className="font-mono">{r.exposedPackage}</span>
              <span className="text-wire text-xs">depends on</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
