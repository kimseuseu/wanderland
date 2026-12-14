/* 파티 모집 공통 값. 서버 검증과 화면이 같이 쓴다. */
export const PARTY_ACTIVITIES = [
  { key: 'silo', label: '사일로' },
  { key: 'boss', label: '보스' },
  { key: 'cargo', label: '화물쟁탈' },
  { key: 'etc', label: '기타' },
];
export const PARTY_SCENARIOS = ['무한의꿈', '혹독한겨울', '터치오브스카이', '비정상수용'];
export const PARTY_MIN = 2;
export const PARTY_MAX = 20;

const ACTIVITY_KEYS = PARTY_ACTIVITIES.map((a) => a.key);
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export const activityLabel = (key) => PARTY_ACTIVITIES.find((a) => a.key === key)?.label || '기타';

/* 요청 본문을 저장할 값으로 다듬는다. 문제가 있으면 { error }를 돌려준다. */
export function parsePartyInput(body) {
  const title = text(body?.title, 80);
  if (!title) return { error: '제목을 입력하세요.' };

  const activity = ACTIVITY_KEYS.includes(body?.activity) ? body.activity : 'etc';

  const capacity = parseInt(body?.capacity, 10);
  if (Number.isNaN(capacity) || capacity < PARTY_MIN || capacity > PARTY_MAX) {
    return { error: `인원은 ${PARTY_MIN}명에서 ${PARTY_MAX}명 사이로 정하세요.` };
  }

  let startsAt = null;
  if (body?.startsAt) {
    const d = new Date(body.startsAt);
    if (Number.isNaN(d.getTime())) return { error: '시작 시간을 다시 확인하세요.' };
    startsAt = d;
  }

  const scenario = PARTY_SCENARIOS.includes(body?.scenario) ? body.scenario : null;

  return {
    value: {
      title,
      activity,
      capacity,
      startsAt,
      scenario,
      server: text(body?.server, 40) || null,
      description: text(body?.description, 1000) || null,
    },
  };
}
