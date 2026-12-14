'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';

const PREFIX = 'wl-build-equip-';
const EVENT = 'wl:equip';
const SAVE_DELAY = 500;

function readLocal(buildId) {
  try {
    const raw = window.localStorage.getItem(PREFIX + buildId);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeLocal(buildId, list) {
  try { window.localStorage.setItem(PREFIX + buildId, JSON.stringify(list)); } catch { /* 저장 불가 환경은 무시 */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { buildId, list } }));
}

function readAllLocal() {
  const map = new Map();
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      const id = Number(key.slice(PREFIX.length));
      if (id) map.set(id, readLocal(id));
    }
  } catch { /* 무시 */ }
  return map;
}

const fetchServer = () => fetch('/api/build-equips')
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => d?.items || null)
  .catch(() => null);

const pushServer = (buildId, list) => fetch('/api/build-equips', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ buildId, checked: list }),
  keepalive: true,
}).catch(() => {});

/* 빌드 하나의 모듈 장착 체크.
   언제나 이 브라우저에 저장하고, 서버 멤버로 로그인했으면 계정에도 저장해 다른 기기와 맞춘다.
   synced: 계정 저장이 켜져 있는지. */
export function useEquipChecks(buildId) {
  const { data: session } = useSession();
  const canSync = !!session?.isMember;
  const [checked, setChecked] = useState(() => new Set());
  const [synced, setSynced] = useState(false);
  const dirty = useRef(false);
  const pending = useRef(null);
  const timer = useRef(null);

  useEffect(() => {
    dirty.current = false;
    setChecked(new Set(readLocal(buildId)));
  }, [buildId]);

  // 계정에 저장된 체크를 받아 온다. 계정에 기록이 없으면 이 브라우저의 체크를 올린다.
  useEffect(() => {
    if (!canSync) { setSynced(false); return undefined; }
    let alive = true;
    fetchServer().then((items) => {
      if (!alive || !items) return;
      setSynced(true);
      if (dirty.current) return; // 받는 사이에 누른 체크가 우선
      const remote = items[buildId];
      if (Array.isArray(remote)) {
        writeLocal(buildId, remote);
        setChecked(new Set(remote));
      } else {
        const local = readLocal(buildId);
        if (local.length) pushServer(buildId, local);
      }
    });
    return () => { alive = false; };
  }, [buildId, canSync]);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (pending.current) {
      pushServer(buildId, pending.current);
      pending.current = null;
    }
  }, [buildId]);

  // 화면을 떠날 때 아직 보내지 않은 체크를 보낸다
  useEffect(() => flush, [flush]);

  const save = (next) => {
    const list = [...next];
    dirty.current = true;
    setChecked(next);
    writeLocal(buildId, list);
    if (canSync) {
      pending.current = list;
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY);
    }
  };

  const toggle = (id) => {
    const next = new Set(checked);
    if (next.has(id)) next.delete(id); else next.add(id);
    save(next);
  };
  const reset = () => save(new Set());

  return { checked, toggle, reset, synced };
}

/* 모든 빌드의 장착 체크 (목록 화면용). Map<buildId, string[]> */
export function useAllEquips() {
  const { data: session } = useSession();
  const canSync = !!session?.isMember;
  const [map, setMap] = useState(() => new Map());

  useEffect(() => {
    setMap(readAllLocal());
    const onChange = (e) => {
      const { buildId, list } = e.detail || {};
      if (!buildId) return;
      setMap((prev) => new Map(prev).set(Number(buildId), list));
    };
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!canSync) return undefined;
    let alive = true;
    fetchServer().then((items) => {
      if (!alive || !items) return;
      setMap((prev) => {
        const next = new Map(prev);
        Object.entries(items).forEach(([id, list]) => {
          if (Array.isArray(list)) next.set(Number(id), list);
        });
        return next;
      });
    });
    return () => { alive = false; };
  }, [canSync]);

  return map;
}
