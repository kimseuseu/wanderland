'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Icons } from './Icons';
import { useApi } from '@/hooks/useApi';
import { useNicknames } from '@/hooks/useNicknames';
import {
  PARTY_ACTIVITIES, PARTY_SCENARIOS, PARTY_MIN, PARTY_MAX, activityLabel,
} from '@/lib/parties';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const ENDED_AFTER = 3 * 60 * 60 * 1000; // 시작하고 3시간이 지나면 지난 모집으로 본다
const pad = (n) => String(n).padStart(2, '0');

/* 모집 상태: open(모집 중) | closed(모집자가 마감) | ended(시간이 지남) */
function phaseOf(party, now) {
  if (party.status === 'closed') return 'closed';
  if (party.startsAt && Date.parse(party.startsAt) + ENDED_AFTER < now) return 'ended';
  return 'open';
}

/* 시작 시간을 날짜 줄, 시각, 남은 시간으로 나눈다. */
function whenOf(iso, now) {
  if (!iso) return null;
  const d = new Date(iso);
  const dayStart = (t) => new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  const diffDays = Math.round((dayStart(d) - dayStart(new Date(now))) / 86400000);
  const named = { 0: '오늘', 1: '내일', '-1': '어제' }[diffDays];
  const day = `${named || `${d.getMonth() + 1}월 ${d.getDate()}일`} (${WEEKDAYS[d.getDay()]})`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  const left = d.getTime() - now;
  let note = null;
  if (left <= 0 && left > -ENDED_AFTER) note = '시작함';
  else if (left > 0 && left < 3600000) note = `${Math.max(1, Math.round(left / 60000))}분 뒤`;
  else if (left >= 3600000 && left < 86400000) note = `${Math.floor(left / 3600000)}시간 뒤`;
  return { day, time, note };
}

/* <input type="datetime-local"> 값과 ISO 문자열 사이 변환 (이 기기의 시간대 기준) */
function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null);

const EMPTY_FORM = {
  activity: 'silo', title: '', startsAt: '', capacity: 4, scenario: '', server: '', description: '',
};

/* ── 모집 글 작성 / 수정 창 ── */
function PartyDialog({ party, onClose, onSaved }) {
  const ref = useRef(null);
  const [form, setForm] = useState(() => (party ? {
    activity: party.activity,
    title: party.title,
    startsAt: toLocalInput(party.startsAt),
    capacity: party.capacity,
    scenario: party.scenario || '',
    server: party.server || '',
    description: party.description || '',
  } : EMPTY_FORM));
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector('#pt-f-title')?.focus(); // 닫기 버튼 대신 제목부터 쓰게 한다
    }
  }, []);

  const taken = party ? party.members.length + 1 : 1;
  const titleError = tried && !form.title.trim() ? '제목을 입력하세요.' : null;
  const capacityError = tried && form.capacity < taken
    ? `이미 ${taken}명이 모였습니다. 그보다 적게 줄일 수 없습니다.`
    : null;

  const submit = async (e) => {
    e.preventDefault();
    setTried(true);
    if (!form.title.trim() || form.capacity < taken) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(party ? `/api/parties/${party.id}` : '/api/parties', {
        method: party ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, startsAt: fromLocalInput(form.startsAt) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '저장하지 못했습니다. 잠시 뒤 다시 시도하세요.');
      onSaved(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={ref}
      className="pt-dialog"
      aria-labelledby="pt-dialog-title"
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}
    >
      <form className="pt-form" onSubmit={submit} noValidate>
        <div className="pt-form-head">
          <h2 id="pt-dialog-title">{party ? '모집 글 수정' : '모집 글 쓰기'}</h2>
          <button type="button" className="pt-icon-btn" onClick={() => ref.current?.close()} aria-label="닫기">
            <Icons.X />
          </button>
        </div>

        <div className="pt-field" role="group" aria-labelledby="pt-f-activity">
          <span id="pt-f-activity" className="pt-label">활동</span>
          <div className="pt-options">
            {PARTY_ACTIVITIES.map((a) => (
              <button
                key={a.key}
                type="button"
                className={form.activity === a.key ? 'is-on' : ''}
                aria-pressed={form.activity === a.key}
                onClick={() => set('activity', a.key)}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-field">
          <label className="pt-label" htmlFor="pt-f-title">제목</label>
          <input
            id="pt-f-title"
            className="pt-input"
            value={form.title}
            maxLength={80}
            onChange={(e) => set('title', e.target.value)}
            placeholder="예: 화물쟁탈 같이 가실 분"
            aria-invalid={!!titleError}
            aria-describedby={titleError ? 'pt-f-title-error' : undefined}
          />
          {titleError && <p id="pt-f-title-error" className="pt-error" role="alert">{titleError}</p>}
        </div>

        <div className="pt-field-row">
          <div className="pt-field">
            <label className="pt-label" htmlFor="pt-f-when">시작 시간</label>
            <input
              id="pt-f-when"
              className="pt-input"
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) => set('startsAt', e.target.value)}
              aria-describedby="pt-f-when-help"
            />
            <p id="pt-f-when-help" className="pt-help">비워 두면 시간 협의로 표시됩니다.</p>
          </div>
          <div className="pt-field">
            <label className="pt-label" htmlFor="pt-f-capacity">인원</label>
            <div className="pt-stepper">
              <button
                type="button"
                onClick={() => set('capacity', Math.max(PARTY_MIN, form.capacity - 1))}
                disabled={form.capacity <= PARTY_MIN}
                aria-label="인원 줄이기"
              >
                -
              </button>
              <input
                id="pt-f-capacity"
                className="pt-input"
                type="number"
                min={PARTY_MIN}
                max={PARTY_MAX}
                value={form.capacity}
                onChange={(e) => {
                  const n = parseInt(e.target.value, 10);
                  set('capacity', Number.isNaN(n) ? PARTY_MIN : Math.min(PARTY_MAX, Math.max(PARTY_MIN, n)));
                }}
                aria-describedby="pt-f-capacity-help"
                aria-invalid={!!capacityError}
              />
              <button
                type="button"
                onClick={() => set('capacity', Math.min(PARTY_MAX, form.capacity + 1))}
                disabled={form.capacity >= PARTY_MAX}
                aria-label="인원 늘리기"
              >
                +
              </button>
            </div>
            {capacityError
              ? <p className="pt-error" role="alert">{capacityError}</p>
              : <p id="pt-f-capacity-help" className="pt-help">모집하는 사람을 포함한 수입니다.</p>}
          </div>
        </div>

        <div className="pt-field-row">
          <div className="pt-field">
            <label className="pt-label" htmlFor="pt-f-scenario">시나리오</label>
            <select
              id="pt-f-scenario"
              className="pt-input"
              value={form.scenario}
              onChange={(e) => set('scenario', e.target.value)}
            >
              <option value="">정하지 않음</option>
              {PARTY_SCENARIOS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="pt-field">
            <label className="pt-label" htmlFor="pt-f-server">서버</label>
            <input
              id="pt-f-server"
              className="pt-input"
              value={form.server}
              maxLength={40}
              onChange={(e) => set('server', e.target.value)}
              placeholder="플레이하는 서버 이름"
            />
          </div>
        </div>

        <div className="pt-field">
          <label className="pt-label" htmlFor="pt-f-desc">설명</label>
          <textarea
            id="pt-f-desc"
            className="pt-input"
            rows={4}
            maxLength={1000}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="필요한 조건이나 준비물, 음성 채널 사용 여부를 적어 주세요."
          />
        </div>

        {error && <p className="pt-error" role="alert">{error}</p>}

        <div className="pt-form-foot">
          <button type="button" className="pg-btn" onClick={() => ref.current?.close()}>취소</button>
          <button type="submit" className="pg-btn pg-btn--primary" disabled={saving}>
            {saving ? '저장하는 중' : party ? '수정 저장' : '모집 글 올리기'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

/* ── 모집 글 한 줄 ── */
function PartyRow({ party, index, now, session, resolveNick, busy, onJoin, onToggleStatus, onEdit, onDelete }) {
  const phase = phaseOf(party, now);
  const when = whenOf(party.startsAt, now);
  const isHost = party.discordId
    ? party.discordId === session?.discordId
    : party.author === session?.user?.name;
  const canManage = isHost || !!session?.isAdmin;
  const joined = party.members.some((m) => m.discordId === session?.discordId);
  const filled = party.members.length + 1;
  const full = filled >= party.capacity;

  const people = [
    { key: 'host', name: resolveNick(party.discordId, party.author), host: true },
    ...party.members.map((m) => ({ key: m.discordId, name: resolveNick(m.discordId, m.name) })),
  ];
  const meta = [party.scenario, party.server].filter(Boolean);

  let action = null;
  if (phase !== 'open') {
    action = <span className="pt-state">{phase === 'closed' ? '모집 마감' : '지난 모집'}</span>;
  } else if (!isHost) {
    action = joined ? (
      <button type="button" className="pg-btn" disabled={busy} onClick={() => onJoin(party)}>참가 취소</button>
    ) : (
      <button type="button" className="pg-btn pg-btn--primary" disabled={busy || full} onClick={() => onJoin(party)}>
        {full ? '자리 없음' : '참가'}
      </button>
    );
  }

  return (
    <li
      className={`pt-item fade-in${phase !== 'open' ? ' is-past' : ''}`}
      style={{ animationDelay: `${Math.min(index, 10) * 0.03}s` }}
    >
      <div className="pt-when">
        {when ? (
          <>
            <span className="pt-when-day">{when.day}</span>
            <span className="pt-when-time">{when.time}</span>
            {when.note && phase === 'open' && <span className="pt-when-note">{when.note}</span>}
          </>
        ) : (
          <span className="pt-when-open">시간 협의</span>
        )}
      </div>

      <div className="pt-body">
        <p className="pt-kind">
          {activityLabel(party.activity)}
          {meta.length > 0 && <span>{meta.join(', ')}</span>}
        </p>
        <h3 className="pt-title">{party.title}</h3>
        {party.description && <p className="pt-desc">{party.description}</p>}
        <p className="pt-people">
          {people.map((p, i) => (
            <span key={p.key} className={p.host ? 'pt-host' : undefined}>
              {p.name}{p.host ? ' (모집)' : ''}{i < people.length - 1 ? ', ' : ''}
            </span>
          ))}
        </p>
      </div>

      <div className="pt-side">
        <div className="pt-slots" role="img" aria-label={`${party.capacity}명 중 ${filled}명 참가`}>
          <span className="pt-pips" aria-hidden="true">
            {Array.from({ length: party.capacity }).map((_, i) => (
              <span key={i} className={`pt-pip${i < filled ? ' is-on' : ''}`} />
            ))}
          </span>
          <span className="pt-count" aria-hidden="true">{filled}/{party.capacity}</span>
        </div>
        {action}
        {canManage && (
          <div className="pt-manage">
            <button type="button" className="pt-link" onClick={() => onToggleStatus(party)} disabled={busy}>
              {party.status === 'closed' ? '다시 모집' : '모집 마감'}
            </button>
            <button type="button" className="pt-link" onClick={() => onEdit(party)}>수정</button>
            <button type="button" className="pt-link pt-link--danger" onClick={() => onDelete(party)} disabled={busy}>삭제</button>
          </div>
        )}
      </div>
    </li>
  );
}

/* ═══════════════════════════════════════════
   파티 모집 페이지
   ═══════════════════════════════════════════ */
export default function PartyPage() {
  const { data: session } = useSession();
  const { data: list, loading, error, mutate, setData } = useApi('/api/parties');
  const resolveNick = useNicknames();
  const [activity, setActivity] = useState('all');
  const [showPast, setShowPast] = useState(false);
  const [dialog, setDialog] = useState(null); // null | 'new' | party
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  // 남은 시간 표시를 1분마다 새로 계산한다
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const replace = (party) => setData((prev) => (prev || []).map((p) => (p.id === party.id ? party : p)));

  /* 서버에 요청을 보내고 돌아온 모집 글로 목록을 고친다. 실패하면 이유를 보여 준다. */
  const request = async (party, url, options) => {
    setBusyId(party.id);
    setNotice(null);
    try {
      const res = await fetch(url, options);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '처리하지 못했습니다. 잠시 뒤 다시 시도하세요.');
      return data;
    } catch (err) {
      setNotice(err.message);
      mutate();
      return null;
    } finally {
      setBusyId(null);
    }
  };

  const join = async (party) => {
    const data = await request(party, `/api/parties/${party.id}/join`, { method: 'POST' });
    if (data) replace(data);
  };
  const toggleStatus = async (party) => {
    const data = await request(party, `/api/parties/${party.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: party.status === 'closed' ? 'open' : 'closed' }),
    });
    if (data) replace(data);
  };
  const remove = async (party) => {
    if (!window.confirm(`"${party.title}" 모집 글을 삭제할까요? 되돌릴 수 없습니다.`)) return;
    const data = await request(party, `/api/parties/${party.id}`, { method: 'DELETE' });
    if (data) setData((prev) => (prev || []).filter((p) => p.id !== party.id));
  };
  const saved = (party) => {
    setData((prev) => {
      const rest = (prev || []).filter((p) => p.id !== party.id);
      return [party, ...rest];
    });
    setDialog(null);
  };

  const { open, past } = useMemo(() => {
    const rows = (list || []).filter((p) => activity === 'all' || p.activity === activity);
    const time = (p) => (p.startsAt ? Date.parse(p.startsAt) : null);
    const openRows = rows.filter((p) => phaseOf(p, now) === 'open').sort((a, b) => {
      const x = time(a);
      const y = time(b);
      if (x && y) return x - y; // 빨리 시작하는 순
      if (x || y) return x ? -1 : 1; // 시간이 정해진 글이 먼저
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
    const pastRows = rows.filter((p) => phaseOf(p, now) !== 'open')
      .sort((a, b) => (time(b) || Date.parse(b.createdAt)) - (time(a) || Date.parse(a.createdAt)));
    return { open: openRows, past: pastRows };
  }, [list, activity, now]);

  const head = (
    <header className="pg-head">
      <div>
        <h1 className="pg-title">파티 모집</h1>
        <p className="pg-sub">같이 갈 사람을 구하고 시간을 맞춥니다.</p>
      </div>
      {session?.isMember && (
        <button type="button" className="pg-btn pg-btn--primary" onClick={() => setDialog('new')}>
          <Icons.Plus /> 모집 글 쓰기
        </button>
      )}
    </header>
  );

  if (loading && !list) {
    return (
      <div className="pt" aria-busy="true" aria-label="모집 글 불러오는 중">
        {head}
        <ul className="pt-list">
          {Array.from({ length: 3 }).map((_, i) => (
            <li key={i} className="pt-item pt-item--skeleton">
              <span className="pg-bone pg-bone--lg" style={{ width: 90 }} />
              <span className="pg-bone pg-bone--lg" style={{ width: '60%' }} />
              <span className="pg-bone" style={{ width: 80 }} />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (error && !list) {
    return (
      <div className="pt">
        {head}
        <div className="pg-empty">
          <h2>모집 글을 불러오지 못했습니다</h2>
          <p>연결 상태를 확인한 뒤 다시 시도하세요.</p>
          <button type="button" className="pg-btn" onClick={mutate}>다시 불러오기</button>
        </div>
      </div>
    );
  }

  const rowProps = {
    now, session, resolveNick,
    onJoin: join, onToggleStatus: toggleStatus, onEdit: setDialog, onDelete: remove,
  };

  return (
    <div className="pt">
      {head}

      <div className="pg-bar">
        <div className="pg-tabs" role="group" aria-label="활동">
          {[{ key: 'all', label: '전체' }, ...PARTY_ACTIVITIES].map((a) => (
            <button
              key={a.key}
              type="button"
              className={`pg-tab${activity === a.key ? ' is-on' : ''}`}
              aria-pressed={activity === a.key}
              onClick={() => setActivity(a.key)}
            >
              {a.label}
            </button>
          ))}
        </div>
        {past.length > 0 && (
          <button
            type="button"
            className="pt-past-toggle"
            aria-pressed={showPast}
            onClick={() => setShowPast((v) => !v)}
          >
            {showPast ? '지난 모집 숨기기' : `지난 모집 ${past.length}개 보기`}
          </button>
        )}
      </div>

      {notice && <p className="pt-notice" role="alert">{notice}</p>}

      {open.length > 0 ? (
        <ul className="pt-list">
          {open.map((p, i) => (
            <PartyRow key={p.id} party={p} index={i} busy={busyId === p.id} {...rowProps} />
          ))}
        </ul>
      ) : (
        <div className="pg-empty">
          <h2>{activity === 'all' ? '지금 모집 중인 파티가 없습니다' : `모집 중인 ${activityLabel(activity)} 파티가 없습니다`}</h2>
          <p>가고 싶은 곳이 있으면 먼저 글을 올려 사람을 모아 보세요.</p>
          {session?.isMember && (
            <button type="button" className="pg-btn" onClick={() => setDialog('new')}>모집 글 쓰기</button>
          )}
        </div>
      )}

      {showPast && past.length > 0 && (
        <section className="pt-past" aria-labelledby="pt-past-title">
          <h2 id="pt-past-title" className="pt-past-title">지난 모집</h2>
          <ul className="pt-list">
            {past.map((p, i) => (
              <PartyRow key={p.id} party={p} index={i} busy={busyId === p.id} {...rowProps} />
            ))}
          </ul>
        </section>
      )}

      {dialog && (
        <PartyDialog
          key={dialog === 'new' ? 'new' : dialog.id}
          party={dialog === 'new' ? null : dialog}
          onClose={() => setDialog(null)}
          onSaved={saved}
        />
      )}
    </div>
  );
}
