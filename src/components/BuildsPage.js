'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { Icons } from './Icons';
import { useApi } from '@/hooks/useApi';
import { useNicknames } from '@/hooks/useNicknames';
import { usePatch } from '@/hooks/usePatch';
import { useAllEquips } from '@/hooks/useEquip';
import { affixIcon } from '@/data/modIcons';
import { buildAffixes, buildModIds, buildSearchText } from '@/lib/buildMods';
import { patchState } from '@/lib/patch';
import BuildCreateForm from './BuildCreateForm';
import BuildDetail from './BuildDetail';

const categories = ['전체', '총기', '원소', '하이브리드'];
const weaponTypes = ['전체', '권총', '산탄총', '기관단총', '돌격소총', '저격소총', '경기관총', '석궁'];
const GRADE_KEY = { 전설: 'legend', 영웅: 'epic', 희귀: 'rare' };
const SITE_TITLE = 'WANDERLAND — 프로젝트 낙원';

/* ── 빌드 카드 ── */
function BuildCard({ build, index, onOpen, liked, onLike, resolveNick, patch, progress }) {
  const gradeKey = GRADE_KEY[build.grade] || 'none';
  const stale = patch.kind === 'outdated' ? '이전 패치' : patch.kind === 'old' ? '오래된 빌드' : null;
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
        {(progress.done > 0 || patch.patch || stale) && (
          <p className="lo-card-meta">
            {progress.done > 0 && (
              <span className="lo-card-equip">
                {progress.done >= progress.total ? '장착 완료' : `장착 ${progress.done}/${progress.total}`}
              </span>
            )}
            {patch.patch && <span>{patch.patch} 기준</span>}
            {stale && <span className="lo-stale">{stale}</span>}
          </p>
        )}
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
/* 주소(/builds/3, 예전 꼴은 ?page=builds&id=3)와 브라우저 기록에서 지금 보여줄 화면을 읽는다. */
function readView() {
  const params = new URLSearchParams(window.location.search);
  const state = window.history.state || {};
  const pathId = (window.location.pathname.match(/^\/builds\/(\d+)/) || [])[1];
  const id = Number(pathId || params.get('id')) || null;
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
  const [scope, setScope] = useState('all');
  const [affixSel, setAffixSel] = useState(() => new Set());
  const [affixOpen, setAffixOpen] = useState(false);
  const listScroll = useRef(0);
  const currentPatch = usePatch();
  const equips = useAllEquips();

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
    // 예전 공유 주소나 주소에 남은 질의를 새 주소(/builds/3)로 정리한다
    const first = readView();
    if (first.id && window.location.search) {
      window.history.replaceState(window.history.state, '', `/builds/${first.id}`);
    }
    setView(first);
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
  const openDetail = (id) => pushView({ mode: 'detail', id }, `/builds/${id}`);
  const openEdit = (id) => pushView({ mode: 'edit', id }, `/builds/${id}`, { view: 'edit' });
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

  const isMine = (build) => {
    if (!session || !build) return false;
    if (build.discordId && session.discordId) return build.discordId === session.discordId;
    if (!build.discordId && session.user?.name) return build.author === session.user.name;
    return false;
  };
  const checkOwner = (build) => !!session?.isAdmin || isMine(build);

  /* 빌드별로 미리 계산해 두는 값: 검색 글자, 접미사, 모듈 식별자 */
  const index = useMemo(() => new Map((builds || []).map((b) => [b.id, {
    text: buildSearchText(b),
    affixes: buildAffixes(b),
    modIds: buildModIds(b),
  }])), [builds]);

  /* 접미사별 빌드 수 (많이 쓰인 순) */
  const affixStats = useMemo(() => {
    const counts = new Map();
    index.forEach(({ affixes }) => affixes.forEach((a) => counts.set(a, (counts.get(a) || 0) + 1)));
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'));
  }, [index]);

  const progressOf = (build) => {
    const modIds = index.get(build.id)?.modIds || [];
    const saved = equips.get(build.id);
    if (!saved?.length || !modIds.length) return { done: 0, total: modIds.length };
    return { done: modIds.filter((id) => saved.includes(id)).length, total: modIds.length };
  };

  const sel = view.id != null ? builds?.find((x) => x.id === view.id) : null;

  // 탭 제목을 지금 화면에 맞춘다 (공유 주소로 들어왔다가 목록으로 나가도 빌드 이름이 남지 않게)
  const detailName = view.mode === 'detail' ? sel?.name : null;
  useEffect(() => {
    document.title = detailName ? `${detailName} | WANDERLAND 빌드` : SITE_TITLE;
    return () => { document.title = SITE_TITLE; };
  }, [detailName]);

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
        currentPatch={currentPatch}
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
        currentPatch={currentPatch}
      />
    );
  }

  /* 작성 폼 */
  if (view.mode === 'create' && session?.isMember) {
    return <BuildCreateForm key="create" onBack={goBack} onCreated={() => { mutate(); goBack(); }} currentPatch={currentPatch} />;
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

  /* 모아 보기: 로그인해야 쓸 수 있는 항목은 멤버에게만 보인다 */
  const scopes = [
    { key: 'all', label: '전체' },
    ...(session?.isMember ? [{ key: 'mine', label: '내 빌드' }, { key: 'liked', label: '좋아요' }] : []),
    { key: 'equip', label: '맞추는 중' },
  ];
  const activeScope = scopes.some((x) => x.key === scope) ? scope : 'all';

  /* 목록 필터링 */
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = builds.filter((b) => {
    const info = index.get(b.id);
    if (activeScope === 'mine' && !isMine(b)) return false;
    if (activeScope === 'liked' && !likedIds.has(b.id)) return false;
    if (activeScope === 'equip' && progressOf(b).done === 0) return false;
    if (catFilter !== '전체' && b.category !== catFilter) return false;
    if (weaponFilter !== '전체' && b.weaponType !== weaponFilter) return false;
    if (affixSel.size && ![...affixSel].every((a) => info.affixes.includes(a))) return false;
    return words.every((w) => info.text.includes(w));
  });
  const isFiltered = search || catFilter !== '전체' || weaponFilter !== '전체' || affixSel.size > 0;
  const clearFilters = () => { setSearch(''); setCatFilter('전체'); setWeaponFilter('전체'); setAffixSel(new Set()); };
  const toggleAffix = (name) => setAffixSel((prev) => {
    const next = new Set(prev);
    if (next.has(name)) next.delete(name); else next.add(name);
    return next;
  });
  const showAffixes = affixOpen || affixSel.size > 0;

  const emptyTitle = isFiltered
    ? '조건에 맞는 빌드가 없습니다'
    : {
      all: '아직 공유된 빌드가 없습니다',
      mine: '아직 작성한 빌드가 없습니다',
      liked: '좋아요를 누른 빌드가 없습니다',
      equip: '맞추는 중인 빌드가 없습니다',
    }[activeScope];
  const emptyHelp = !isFiltered && {
    liked: '빌드 카드의 하트를 누르면 여기에 모입니다.',
    equip: '빌드 상세에서 모듈 마름모를 눌러 체크하면 여기에 모입니다.',
  }[activeScope];

  return (
    <div className="lo lo-list lo-enter">
      <div className="lo-list-head">
        <div>
          <h1 className="lo-list-title">빌드</h1>
          <p className="lo-list-sub">하이브원이 공유한 장비와 모듈 세팅입니다.</p>
        </div>
        <div className="lo-list-actions">
          <div className="lo-seg" role="group" aria-label="모아 보기">
            {scopes.map((x) => (
              <button
                key={x.key}
                type="button"
                className={activeScope === x.key ? 'is-on' : ''}
                aria-pressed={activeScope === x.key}
                onClick={() => setScope(x.key)}
              >
                {x.label}
              </button>
            ))}
          </div>
          {session?.isMember && (
            <button type="button" className="lo-btn lo-btn--primary" onClick={openCreate}>
              <Icons.Plus /> 빌드 작성
            </button>
          )}
        </div>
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
            placeholder="무기, 모듈, 접미사, 작성자"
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
        <button
          type="button"
          className={`lo-subtab lo-affix-toggle${showAffixes ? ' is-open' : ''}`}
          aria-expanded={showAffixes}
          aria-controls="lo-affix-panel"
          onClick={() => setAffixOpen((v) => !v)}
        >
          접미사로 찾기{affixSel.size > 0 ? ` ${affixSel.size}` : ''}
        </button>
        <span className="lo-count">{filtered.length}개</span>
      </div>

      {showAffixes && (
        <div id="lo-affix-panel" className="lo-affix-panel lo-enter" role="group" aria-label="접미사">
          {affixStats.map(({ name, count }) => {
            const on = affixSel.has(name);
            const icon = affixIcon(name);
            return (
              <button
                key={name}
                type="button"
                className={`lo-affix${on ? ' is-on' : ''}`}
                aria-pressed={on}
                onClick={() => toggleAffix(name)}
              >
                {icon && <img src={icon} alt="" width="18" height="18" loading="lazy" decoding="async" />}
                <span>{name}</span>
                <span className="lo-affix-n">{count}</span>
              </button>
            );
          })}
        </div>
      )}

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
              patch={patchState(b, currentPatch)}
              progress={progressOf(b)}
              onOpen={() => openDetail(b.id)}
            />
          ))}
        </div>
      ) : (
        <div className="lo-empty">
          <p className="lo-empty-title">{emptyTitle}</p>
          {emptyHelp && <p className="lo-empty-help">{emptyHelp}</p>}
          {isFiltered && (
            <button type="button" className="lo-btn" onClick={clearFilters}>필터 지우기</button>
          )}
        </div>
      )}
    </div>
  );
}
