import { findAffixes } from '@/data/modIcons';

/* ── 부위 이름 헬퍼 (하의① → 하의 / ①) ── */
const NUM_RE = /[①②③④⑤⑥⑦⑧⑨⑩]$/;
export const basePart = (p = '') => p.replace(NUM_RE, '').trim();
export const partNum = (p = '') => (p.match(NUM_RE) || [''])[0];

/* 게임 모듈 탭의 부위 순서: 무기 → 헬멧 → 상의 → 하의 → 신발 → 장갑 → 마스크 */
const MOD_SLOT_ORDER = ['무기', '헬멧', '상의', '하의', '신발', '장갑', '마스크'];

/* 장착 체크에 쓰는 모듈 식별자 */
export const modId = (m) => `${m.part}|${m.suffix}|${m.keyword}`;

const isFilled = (s) => s && (s.suffix || s.keyword);

/* 부위별 모듈을 게임 탭 순서대로 묶는다. 보조무기는 게임과 같이 무기 탭에 넣는다. */
export function groupMods(suffixes = []) {
  const map = new Map();
  suffixes.forEach((s, idx) => {
    if (!isFilled(s)) return;
    const base = basePart(s.part) || '기타';
    const slot = base === '보조무기' ? '무기' : base;
    const role = slot === '무기' ? (base === '보조무기' ? '보조무기' : '주무기') : '';
    if (!map.has(slot)) map.set(slot, []);
    map.get(slot).push({ ...s, idx, role, num: partNum(s.part) });
  });
  const ordered = MOD_SLOT_ORDER.filter((k) => map.has(k));
  const rest = [...map.keys()].filter((k) => !MOD_SLOT_ORDER.includes(k));
  return [...ordered, ...rest].map((slot) => ({ slot, mods: map.get(slot) }));
}

/* 빌드에 등록된 모듈의 식별자 목록 */
export const buildModIds = (build) => (build?.suffixes || []).filter(isFilled).map(modId);

/* 빌드에 쓰인 접미사 이름 (중복 없이). 접미사 구성과 부위별 모듈의 접미사를 모두 본다. */
export function buildAffixes(build) {
  const set = new Set();
  (build?.modules || []).forEach((m) => findAffixes(m).forEach((a) => set.add(a)));
  (build?.suffixes || []).forEach((s) => findAffixes(s?.keyword).forEach((a) => set.add(a)));
  return [...set];
}

/* 검색에 쓰는 글자 묶음: 이름, 무기, 작성자, 태그, 모듈 이름, 접미사 */
export function buildSearchText(build) {
  return [
    build.name, build.author, build.mainWeapon, build.subWeapon, build.armorSet,
    ...(build.tags || []),
    ...(build.modules || []),
    ...(build.suffixes || []).flatMap((s) => [s?.suffix, s?.keyword]),
  ].filter(Boolean).join(' ').toLowerCase();
}
