/* 게임 버전(패치) 헬퍼. 순수 함수라 서버와 브라우저에서 같이 쓴다. */

const CLEAN_RE = /^\d{1,2}\.\d{1,2}(\.\d{1,3})?$/;

/* 입력값을 '3.2' 또는 '3.2.2' 꼴로만 받아들인다. 아니면 null. */
export function cleanPatch(value) {
  if (typeof value !== 'string') return null;
  const v = value.trim().replace(/^v/i, '');
  return CLEAN_RE.test(v) ? v : null;
}

const parts = (v) => String(v).split('.').map((n) => parseInt(n, 10) || 0);

export function compareVersion(a, b) {
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < 3; i += 1) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

/* 소식 제목에서 버전을 읽는다. "3.2.2 Bug Fixes", "Version 3.3 Update" 같은 꼴만 인정한다.
   날짜(12.11)나 배율(1.5x)을 버전으로 잘못 읽지 않도록 두 자리 버전은 Version/Ver 뒤에 올 때만 받는다. */
export function versionFromTitle(title) {
  if (!title) return null;
  const three = String(title).match(/(?:^|[^\d.])(\d{1,2}\.\d{1,2}\.\d{1,3})(?![\d.])/);
  if (three) return three[1];
  const two = String(title).match(/\bver(?:sion)?\.?\s*(\d{1,2}\.\d{1,2})(?![\d.])/i);
  return two ? two[1] : null;
}

const OLD_AFTER_DAYS = 90;

/* 빌드가 지금 패치 기준으로 얼마나 오래됐는지.
   kind: 'current' (같은 큰 버전) | 'outdated' (큰 버전이 바뀜) | 'old' (버전 기록이 없고 오래됨) | 'none' */
export function patchState(build, current, now = Date.now()) {
  const patch = cleanPatch(build?.patch || '');
  if (patch) {
    if (!current) return { kind: 'current', patch };
    const [bMajor, bMinor] = parts(patch);
    const [cMajor, cMinor] = parts(current);
    const behind = bMajor < cMajor || (bMajor === cMajor && bMinor < cMinor);
    return { kind: behind ? 'outdated' : 'current', patch, current };
  }
  const written = build?.date ? Date.parse(build.date) : NaN;
  if (!Number.isNaN(written)) {
    const days = Math.floor((now - written) / 86400000);
    if (days >= OLD_AFTER_DAYS) return { kind: 'old', months: Math.max(3, Math.floor(days / 30)) };
  }
  return { kind: 'none' };
}
