'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { Icons } from './Icons';
import { useApi } from '@/hooks/useApi';
import { useNicknames } from '@/hooks/useNicknames';
import BuildCreateForm from './BuildCreateForm';
import BuildDetail from './BuildDetail';

const categories = ['전체', '총기', '원소', '하이브리드'];
const weaponTypes = ['전체', '권총', '산탄총', '기관단총', '돌격소총', '저격소총', '경기관총', '석궁'];
const GRADE_KEY = { 전설: 'legend', 영웅: 'epic', 희귀: 'rare' };

/* ── 빌드 카드 ── */
function BuildCard({ build, index, onOpen, liked, onLike, resolveNick }) {
  const gradeKey = GRADE_KEY[build.grade] || 'none';
  return (
    <article
      className={`lo-card lo-grade--${gradeKey} lo-enter`}
      style={{ animationDelay: `${Math.min(index, 8) * 30}ms` }}
    >
      <button type="button" className="lo-card-hit" onClick={onOpen} aria-label={`${build.name} 빌드 열기`} />
      <div className="lo-card-art">
        {build.image
          ? <img src={build.image} alt="" loading="lazy" />
          : <span className="lo-card-noart">{build.weaponType || '이미지 없음'}</span>}
      </div>
      <div className="lo-card-body">
        <h3 className="lo-card-name">{build.name}</h3>
        <dl className="lo-card-weapons">
          <div>
            <dt>주무기</dt>
            <dd>{build.mainWeapon}</dd>
          </div>
          {build.subWeapon && (
            <div>
              <dt>보조무기</dt>
              <dd>{build.subWeapon}</dd>
            </div>
          )}
        </dl>
        <div className="lo-tags">
          {build.grade && <span className="lo-tag lo-tag--grade">{build.grade}</span>}
          {build.category && <span className="lo-tag">{build.category}</span>}
          {build.weaponType && <span className="lo-tag">{build.weaponType}</span>}
          {build.tags?.map((t) => <span key={t} className="lo-tag">{t}</span>)}
        </div>
        <div className="lo-card-foot">
          <span className="lo-card-by">{resolveNick(build.discordId, build.author)}{build.date ? ` ${build.date}` : ''}</span>
          <button
            type="button"
            className={`lo-like${liked ? ' is-on' : ''}`}
            onClick={() => onLike?.(build.id)}
            aria-pressed={liked}
            aria-label={liked ? '좋아요 취소' : '좋아요'}
          >
            <span aria-hidden="true">{liked ? '♥' : '♡'}</span> {build.likes || 0}
          </button>
        </div>
      </div>
    </article>
  );
}

/* ═══════════════════════════════════════════
   빌드 목록 페이지
   ═══════════════════════════════════════════ */
/* 주소(?page=builds&id=3)와 브라우저 기록에서 지금 보여줄 화면을 읽는다. */
function readView() {
  const params = new URLSearchParams(window.location.search);
  const state = window.history.state || {};
  const id = Number(params.get('id')) || null;
  if (state.view === 'create') return { mode: 'create', id: null };
  if (state.view === 'edit' && id) return { mode: 'edit', id };
  return id ? { mode: 'detail', id } : { mode: 'list', id: null };
}

export default function BuildsPage() {
  const { data: session } = useSession();
  const { data: builds, loading, mutate } = useApi('/api/builds');
  const resolveNick = useNicknames();
  const [view, setView] = useState({ mode: 'list', id: null });
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('전체');
  const [weaponFilter, setWeaponFilter] = useState('전체');
  const [likedIds, setLikedIds] = useState(new Set());
  const listScroll = useRef(0);

  // 화면 전환을 브라우저 기록과 맞춘다: 뒤로가기/앞으로가기, 상단 메뉴 이동, 공유 링크 진입
  useEffect(() => {
    const sync = () => {
      const next = readView();
      setView(next);
      if (next.mode === 'list') {
        const y = listScroll.current;
        requestAnimationFrame(() => window.scrollTo(0, y));
      }
    };
    setView(readView());
    window.addEventListener('popstate', sync);
    window.addEventListener('wl:navigate', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('wl:navigate', sync);
    };
  }, []);

  /* 새 화면을 기록에 쌓으며 연다. wlPushed는 "사이트 안에서 연 화면"이라는 표시다. */
  const pushView = (next, url, extra = {}) => {
    if (view.mode === 'list') listScroll.current = window.scrollY;
    window.history.pushState({ page: 'builds', wlPushed: true, ...extra }, '', url);
    setView(next);
    window.scrollTo(0, 0);
  };
  const openDetail = (id) => pushView({ mode: 'detail', id }, `/?page=builds&id=${id}`);
  const openEdit = (id) => pushView({ mode: 'edit', id }, `/?page=builds&id=${id}`, { view: 'edit' });
  const openCreate = () => pushView({ mode: 'create', id: null }, '/?page=builds', { view: 'create' });

  /* 한 단계 뒤로. 사이트 안에서 연 화면이면 기록을 되돌리고, 링크로 바로 들어온 화면이면 목록으로 바꾼다. */
  const goBack = () => {
    if (window.history.state?.wlPushed) {
      window.history.back();
    } else {
      window.history.replaceState({ page: 'builds' }, '', '/?page=builds');
      setView({ mode: 'list', id: null });
      window.scrollTo(0, 0);
    }
  };

  // 좋아요 목록 로드
  useEffect(() => {
    if (session?.discordId) {
      fetch('/api/build-likes').then((r) => r.json()).then((d) => {
        setLikedIds(new Set(d.ids || []));
      }).catch((e) => console.warn('[likes] load failed:', e));
    }
  }, [session?.discordId]);

  const handleLike = async (buildId) => {
    if (!session?.isMember) return;
    try {
      const res = await fetch(`/api/builds/${buildId}/like`, { method: 'POST' });
      if (!res.ok) return;
      const data = await res.json();
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (data.liked) next.add(buildId);
        else next.delete(buildId);
        return next;
      });
      mutate();
    } catch (e) { console.warn('[builds] like failed:', e); }
  };

  const checkOwner = (build) => {
    if (!session || !build) return false;
    if (session.isAdmin) return true;
    if (build.discordId && session.discordId) return build.discordId === session.discordId;
    if (!build.discordId && session.user?.name) return build.author === session.user.name;
    return false;
  };

  const sel = view.id != null ? builds?.find((x) => x.id === view.id) : null;

  /* 상세 페이지 */
  if (view.mode === 'detail' && sel) {
    return (
      <BuildDetail
        key={sel.id}
        build={sel}
        onBack={goBack}
        canEdit={checkOwner(sel)}
        onEdit={() => openEdit(sel.id)}
        resolveNick={resolveNick}
        onDelete={async () => {
          try {
            await fetch(`/api/builds/${sel.id}`, { method: 'DELETE' });
            mutate();
          } catch (e) { console.warn('[builds] delete failed:', e); }
          goBack();
        }}
      />
    );
  }

  /* 수정 폼 */
  if (view.mode === 'edit' && sel && checkOwner(sel)) {
    return (
      <BuildCreateForm
        key={`edit-${sel.id}`}
        onBack={goBack}
        onCreated={() => { mutate(); goBack(); }}
        initialData={sel}
        editId={sel.id}
      />
    );
  }

  /* 작성 폼 */
  if (view.mode === 'create' && session?.isMember) {
    return <BuildCreateForm key="create" onBack={goBack} onCreated={() => { mutate(); goBack(); }} />;
  }

  /* 로딩 */
  if (loading || !builds) {
    return (
      <div className="lo lo-list" aria-busy="true" aria-label="빌드 불러오는 중">
        <div className="lo-list-head">
          <h1 className="lo-list-title">빌드</h1>
        </div>
        <div className="lo-grid">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="lo-card lo-card--skeleton" />)}
        </div>
      </div>
    );
  }

  /* 목록 필터링 */
  const filtered = builds.filter((b) => {
    const s = search.toLowerCase();
    const ms = !s || b.name?.toLowerCase().includes(s) || b.author?.toLowerCase().includes(s) || b.mainWeapon?.toLowerCase().includes(s) || (b.tags && b.tags.some((t) => t.toLowerCase().includes(s)));
    const mc = catFilter === '전체' || b.category === catFilter;
    const mw = weaponFilter === '전체' || b.weaponType === weaponFilter;
    return ms && mc && mw;
  });
  const isFiltered = search || catFilter !== '전체' || weaponFilter !== '전체';
  const clearFilters = () => { setSearch(''); setCatFilter('전체'); setWeaponFilter('전체'); };

  return (
    <div className="lo lo-list lo-enter">
      <div className="lo-list-head">
        <div>
          <h1 className="lo-list-title">빌드</h1>
          <p className="lo-list-sub">하이브원이 공유한 장비와 모듈 세팅입니다.</p>
        </div>
        {session?.isMember && (
          <button type="button" className="lo-btn lo-btn--primary" onClick={openCreate}>
            <Icons.Plus /> 빌드 작성
          </button>
        )}
      </div>

      {/* ── 대분류 탭 + 검색 ── */}
      <div className="lo-tabbar">
        <div className="lo-tabs" role="group" aria-label="대분류">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={`lo-tab${catFilter === c ? ' is-on' : ''}`}
              aria-pressed={catFilter === c}
              onClick={() => setCatFilter(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <label className="lo-search">
          <Icons.Search />
          <span className="lo-sr">빌드 검색</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="무기, 작성자, 태그"
          />
        </label>
      </div>

      {/* ── 무기 종류 ── */}
      <div className="lo-subtabs" role="group" aria-label="무기 종류">
        {weaponTypes.map((w) => (
          <button
            key={w}
            type="button"
            className={`lo-subtab${weaponFilter === w ? ' is-on' : ''}`}
            aria-pressed={weaponFilter === w}
            onClick={() => setWeaponFilter(w)}
          >
            {w}
          </button>
        ))}
        <span className="lo-count">{filtered.length}개</span>
      </div>

      {filtered.length > 0 ? (
        <div className="lo-grid">
          {filtered.map((b, i) => (
            <BuildCard
              key={b.id}
              build={b}
              index={i}
              liked={likedIds.has(b.id)}
              onLike={handleLike}
              resolveNick={resolveNick}
              onOpen={() => openDetail(b.id)}
            />
          ))}
        </div>
      ) : (
        <div className="lo-empty">
          <p className="lo-empty-title">조건에 맞는 빌드가 없습니다</p>
          {isFiltered && (
            <button type="button" className="lo-btn" onClick={clearFilters}>필터 지우기</button>
          )}
        </div>
      )}
    </div>
  );
}
