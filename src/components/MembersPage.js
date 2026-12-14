'use client';

import { useState, useEffect } from 'react';
import { useSession, signIn } from 'next-auth/react';
import { Icons } from './Icons';

export default function MembersPage() {
  const { data: session, status } = useSession();

  // 비로그인 또는 비멤버 → 접근 차단
  if (status === 'loading') {
    return (
      <div className="mb" aria-busy="true">
        <header className="pg-head">
          <div>
            <h1 className="pg-title">멤버</h1>
            <p className="pg-sub">로그인 상태를 확인하고 있습니다.</p>
          </div>
        </header>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mb fade-in">
        <div className="pg-empty">
          <h2>멤버 목록은 로그인 후 볼 수 있습니다</h2>
          <p>Discord 계정으로 로그인하면 서버 멤버 목록이 열립니다.</p>
          <button type="button" className="pg-btn pg-btn--discord" onClick={() => signIn('discord')}>
            <Icons.Discord />Discord로 로그인
          </button>
        </div>
      </div>
    );
  }

  if (!session.isMember) {
    return (
      <div className="mb fade-in">
        <div className="pg-empty">
          <h2>서버 멤버만 볼 수 있습니다</h2>
          <p>프로젝트 낙원에 등록된 디스코드 서버의 멤버 계정으로 로그인해 주세요.</p>
        </div>
      </div>
    );
  }

  return <MembersContent />;
}

function MembersContent() {
  const [guilds, setGuilds] = useState([]);
  const [activeGuild, setActiveGuild] = useState(null);
  const [members, setMembers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(false);
  const [error, setError] = useState(null);

  // 서버 목록 로드
  useEffect(() => {
    fetch('/api/discord-members?action=guilds')
      .then((r) => {
        if (r.status === 401) throw new Error('unauthorized');
        if (!r.ok) throw new Error('fetch_error');
        return r.json();
      })
      .then((data) => {
        setGuilds(data);
        if (data.length > 0) {
          setActiveGuild(data[0].id);
        }
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message === 'unauthorized' ? 'unauthorized' : 'error');
        setLoading(false);
      });
  }, []);

  // 선택된 서버 멤버 로드
  useEffect(() => {
    if (!activeGuild) return;
    setMembersLoading(true);
    fetch(`/api/discord-members?action=members&guildId=${activeGuild}`)
      .then((r) => {
        if (!r.ok) throw new Error('fetch_error');
        return r.json();
      })
      .then((data) => {
        setMembers(data.members || []);
        setRoles(data.roles || []);
        setMembersLoading(false);
      })
      .catch((e) => {
        console.warn('[members] load failed:', e);
        setMembers([]);
        setRoles([]);
        setMembersLoading(false);
      });
  }, [activeGuild]);

  const activeGuildInfo = guilds.find((g) => g.id === activeGuild);

  const filtered = members.filter((m) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      m.displayName.toLowerCase().includes(q) ||
      m.username.toLowerCase().includes(q)
    );
  });

  const head = (sub, count) => (
    <header className="pg-head">
      <div>
        <h1 className="pg-title">멤버</h1>
        <p className="pg-sub">{sub}</p>
      </div>
      {count != null && (
        <p className="mb-count"><strong>{count}</strong>명</p>
      )}
    </header>
  );

  const skeleton = (
    <div className="mb-grid" aria-busy="true" aria-label="멤버를 불러오는 중">
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i} className="mb-card mb-card--skeleton">
          <span className="mb-avatar" />
          <span className="mb-card-info">
            <span className="pg-bone" style={{ width: '60%' }} />
            <span className="pg-bone" style={{ width: '40%' }} />
          </span>
        </div>
      ))}
    </div>
  );

  // 초기 로딩
  if (loading) {
    return (
      <div className="mb">
        {head('서버 정보를 불러오고 있습니다.')}
        {skeleton}
      </div>
    );
  }

  // 인증 에러
  if (error === 'unauthorized') {
    return (
      <div className="mb fade-in">
        <div className="pg-empty">
          <h2>로그인이 필요합니다</h2>
          <p>Discord 계정으로 로그인하면 멤버 목록을 볼 수 있습니다.</p>
        </div>
      </div>
    );
  }

  // 기타 에러
  if (error) {
    return (
      <div className="mb fade-in">
        <div className="pg-empty">
          <h2>멤버 정보를 불러오지 못했습니다</h2>
          <p>잠시 뒤 페이지를 새로 고쳐 주세요.</p>
        </div>
      </div>
    );
  }

  // 서버 없음
  if (guilds.length === 0) {
    return (
      <div className="mb fade-in">
        <div className="pg-empty">
          <h2>연결된 서버가 없습니다</h2>
          <p>봇이 참여한 디스코드 서버가 있어야 멤버 목록이 표시됩니다.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mb fade-in">
      {head(`${activeGuildInfo?.name || '서버'} 디스코드 서버 기준입니다.`, membersLoading ? null : filtered.length)}

      <div className="pg-bar mb-bar">
        {guilds.length > 1 ? (
          <div className="pg-tabs" role="group" aria-label="서버">
            {guilds.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`pg-tab${activeGuild === g.id ? ' is-on' : ''}`}
                aria-pressed={activeGuild === g.id}
                onClick={() => {
                  if (activeGuild !== g.id) {
                    setActiveGuild(g.id);
                    setSearch('');
                  }
                }}
              >
                {g.icon
                  ? <img src={g.icon} alt="" className="mb-tab-icon" />
                  : <span className="mb-tab-icon mb-tab-icon--default">{g.name[0]}</span>}
                {g.name}
                <span className="mb-tab-count">{g.memberCount}</span>
              </button>
            ))}
          </div>
        ) : <span />}
        <label className="pg-search mb-search">
          <Icons.Search />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="이름으로 검색"
            aria-label="멤버 검색"
          />
          {search && (
            <button type="button" onClick={() => setSearch('')} aria-label="검색어 지우기">
              <Icons.X />
            </button>
          )}
        </label>
      </div>

      {membersLoading ? skeleton : filtered.length === 0 ? (
        <div className="pg-empty">
          <h2>{search ? `"${search}" 검색 결과가 없습니다` : '멤버가 없습니다'}</h2>
          {search && <p>이름이나 아이디의 일부만 입력해 보세요.</p>}
        </div>
      ) : (
        <div className="mb-grid">
          {filtered.map((m, i) => (
            <div
              key={m.id}
              className="mb-card fade-in"
              style={{ animationDelay: `${Math.min(i, 24) * 0.02}s` }}
            >
              {m.avatar ? (
                <img src={m.avatar} alt="" className="mb-avatar" loading="lazy" decoding="async" />
              ) : (
                <span
                  className="mb-avatar mb-avatar--default"
                  style={{ color: m.roles[0]?.color || 'var(--ink-2)' }}
                >
                  {m.displayName[0]?.toUpperCase()}
                </span>
              )}
              <div className="mb-card-info">
                <div className="mb-card-name">{m.displayName}</div>
                {m.roles.length > 0 && (
                  <span className="mb-card-role" style={{ '--role-color': m.roles[0].color || 'var(--ink-2)' }}>
                    {m.roles[0].name}
                  </span>
                )}
                {m.joinedAt && (
                  <div className="mb-card-date">
                    {new Date(m.joinedAt).toLocaleDateString('ko-KR', { year: 'numeric', month: 'short', day: 'numeric' })} 가입
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
