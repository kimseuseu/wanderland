'use client';

import { useEffect, useState } from 'react';

let cached; // undefined: 아직 안 읽음, null: 알 수 없음
let pending = null;

function load() {
  if (cached !== undefined) return Promise.resolve(cached);
  if (!pending) {
    pending = fetch('/api/patch')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { cached = d?.version || null; return cached; })
      .catch(() => { cached = null; return null; });
  }
  return pending;
}

/* 지금 게임 버전 (예: '3.2.2'). 읽는 중이거나 알 수 없으면 null. */
export function usePatch() {
  const [version, setVersion] = useState(cached ?? null);
  useEffect(() => {
    let alive = true;
    load().then((v) => { if (alive) setVersion(v); });
    return () => { alive = false; };
  }, []);
  return version;
}
