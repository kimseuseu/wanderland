/* 모듈 접미사(키워드) 아이콘.
   게임에서 모듈 타일의 그림은 모듈 이름이 아니라 접미사에 따라 정해진다.
   파일은 public/mods/ 에 있다. */
const FILES = {
  '일반': 'normal',
  '격렬': 'violent',
  '정밀': 'precision',
  '어빌리티': 'ability',
  '공명': 'resonance',
  '공명 어빌리티': 'resonance-ability',
  '달의 수호': 'lunar-guard',
  '달의 수호 어빌리티': 'lunar-guard-ability',
  '달의 징조': 'lunar-omen',
  '달의 징조 어빌리티': 'lunar-omen-ability',
  '추락하는 별': 'falling-star',
  '추락하는 별 어빌리티': 'falling-star-ability',
  '어스': 'earth',
  '어스 어빌리티': 'earth-ability',
  '황야': 'wildland',
  '황야 어빌리티': 'wildland-ability',
  '플레임': 'flame',
  '파워서지': 'power-surge',
  '프로스트 볼텍스': 'frost-vortex',
  '헌터 마크': 'hunter-mark',
  '포트리스 워페어': 'fortress-warfare',
  '불안정한 폭탄': 'unstable-bomber',
  '패스트거너': 'fast-gunner',
  '바운스': 'bounce',
  '유산탄': 'shrapnel',
};

const squash = (s) => s.replace(/\s+/g, '');
const BY_KEY = Object.fromEntries(Object.entries(FILES).map(([name, file]) => [squash(name), `/mods/${file}.webp`]));

/* 자유 입력된 접미사 문자열에서 아이콘을 찾는다.
   "헌터마크", "격렬 (상위자)", "달의 징조 / 황야", "섬광 프로스트 볼텍스"처럼 적혀 있어도
   첫 번째 접미사를 기준으로 맞춘다. 없으면 null. */
export function suffixIcon(text) {
  if (!text) return null;
  const first = String(text)
    .split(/\s*(?:\/|,|\bor\b)\s*/)[0]
    .replace(/\(.*?\)/g, '')
    .replace(/^(섬광|신판|클래식)\s+/, '');
  return BY_KEY[squash(first)] || null;
}

/* 접미사 이름 목록 (긴 이름부터). "달의 징조 어빌리티"가 "달의 징조"보다 먼저 잡히게 한다. */
const NAMES_LONG_FIRST = Object.keys(FILES)
  .filter((name) => name !== '일반')
  .sort((a, b) => squash(b).length - squash(a).length);

/* 자유 입력된 문자열에서 알려진 접미사를 모두 찾는다.
   "격렬 / 헌터 마크", "달의 수호 (없으면 달의 징조)" 같은 표기에서 각각을 꺼낸다. */
export function findAffixes(text) {
  if (!text) return [];
  let rest = squash(String(text));
  const found = [];
  NAMES_LONG_FIRST.forEach((name) => {
    const key = squash(name);
    if (rest.includes(key)) {
      found.push(name);
      rest = rest.split(key).join('|');
    }
  });
  return found;
}

export const affixIcon = (name) => BY_KEY[squash(name)] || null;
