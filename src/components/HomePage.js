'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useScroll, useTransform, useMotionValue, useSpring, useReducedMotion } from 'motion/react';
import { Reveal, CountUp, EASE_OUT } from './Motion';
import { useSession } from 'next-auth/react';
import { Icons } from './Icons';
import { usePatch } from '@/hooks/usePatch';
import { buildAffixes } from '@/lib/buildMods';
import { affixIcon } from '@/data/modIcons';

const GRADE_KEY = { 전설: 'legend', 영웅: 'epic', 희귀: 'rare' };
const gradeClass = (b) => `hm-grade--${GRADE_KEY[b.grade] || 'none'}`;

/* 화면 한 장씩 넘어가는 구역. 오른쪽 길잡이와 순서가 같다. */
const SCENES = [
  ['hm-top', '처음'],
  ['hm-builds', '빌드'],
  ['hm-news', '소식'],
  ['hm-go', '바로 가기'],
];
/* 넓고 높은 화면에서만 한 장씩 딱 맞춰 넘긴다 (globals.css의 조건과 같다) */
const IMMERSIVE_QUERY = '(min-width: 861px) and (min-height: 620px)';
const WALL_SLOTS = 18;

/* 마지막 화면의 메뉴. 모두 서버 멤버 로그인이 필요하다. */
const DOORS = [
  { key: 'map', href: '/map', name: '지도', desc: '주요 좌표를 지도에 기록합니다.', icon: <Icons.Map /> },
  { key: 'parties', name: '파티', desc: '같이 갈 사람을 구하고 시간을 맞춥니다.', icon: <Icons.Sword /> },
  { key: 'guides', name: '가이드', desc: '공략과 팁을 정리해 둡니다.', icon: <Icons.Guide /> },
  { key: 'members', name: '멤버', desc: '여러 디스코드 서버의 멤버를 한곳에서 봅니다.', icon: <Icons.Users /> },
  { key: 'blacklist', name: '블랙리스트', desc: '주의가 필요한 유저 정보를 공유합니다.', icon: <Icons.Ban /> },
];
/* 문마다 스크롤에 다른 깊이로 움직인다 */
const DOOR_DEPTH = [34, -16, 26, -24, 14];

function formatDate(unix) {
  const d = new Date(unix * 1000);
  const diff = Date.now() - d;
  if (diff < 3600000) return '방금 전';
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}시간 전`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}일 전`;
  return d.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
}

function useImmersive() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(IMMERSIVE_QUERY);
    const sync = () => setOn(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return on;
}

/* 스크롤 진행도에 맞춰 위아래로 다른 속도로 움직이는 층. range가 클수록 앞쪽 층이다. */
function Depth({ p, range, on, as = 'div', className, children }) {
  const y = useTransform(p, [0, 1], [range, -range]);
  const Tag = motion[as];
  return <Tag className={className} style={on ? { y } : undefined}>{children}</Tag>;
}

/* 화면 한 장. 지나가는 동안 내용은 떠오르며 나타났다 사라지고, 뒤의 큰 숫자는 반대로 느리게 움직인다. */
function Scene({ id, labelledBy, className = '', ghost, immersive, reduce, children }) {
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(p, [0, 0.5, 1], [90, 0, -90]);
  const opacity = useTransform(p, [0.1, 0.36, 0.64, 0.9], [0, 1, 1, 0]);
  const ghostY = useTransform(p, [0, 1], [-150, 150]);
  const move = !reduce;
  return (
    <section id={id} ref={ref} className={`hm-scene ${className}`} aria-labelledby={labelledBy}>
      {ghost != null && (
        <motion.div className="hm-ghost" aria-hidden="true" style={move ? { y: ghostY } : undefined}>
          {ghost}
        </motion.div>
      )}
      <motion.div className="hm-scene-body" style={move && immersive ? { y, opacity } : undefined}>
        {typeof children === 'function' ? children(p, move) : children}
      </motion.div>
    </section>
  );
}

/* 첫 화면 뒤에 깔리는 무기 카드 벽. 세 줄이 스크롤에 따라 서로 다른 속도와 방향으로 흐른다. */
function Wall({ builds, progress, sx, sy, reduce }) {
  const yA = useTransform(progress, [0, 1], [0, -280]);
  const yB = useTransform(progress, [0, 1], [-150, 90]);
  const yC = useTransform(progress, [0, 1], [-40, -170]);
  const px = useTransform(sx, (v) => v * -28);
  const py = useTransform(sy, (v) => v * -18);

  const slots = Array.from({ length: Math.min(WALL_SLOTS, Math.max(builds.length, 6)) }, (_, i) => builds[i % builds.length]);
  const cols = [yA, yB, yC].map((y, c) => ({ y, items: slots.filter((_, i) => i % 3 === c) }));

  return (
    <div className="hm-wall" aria-hidden="true">
      <motion.div className="hm-wall-in" style={reduce ? undefined : { x: px, y: py }}>
        {cols.map((col, c) => (
          <motion.div key={c} className="hm-wall-col" style={reduce ? undefined : { y: col.y }}>
            <motion.div
              className="hm-wall-stack"
              initial={reduce ? false : { opacity: 0, y: 90 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 + c * 0.12, ease: EASE_OUT }}
            >
              {col.items.map((b, i) => (
                <span key={`${b.id}-${i}`} className={`hm-wall-card ${gradeClass(b)}`}>
                  <img src={b.image} alt="" loading="eager" decoding="async" />
                </span>
              ))}
            </motion.div>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}

export default function HomePage({ onNavigate }) {
  const [memberCount, setMemberCount] = useState(0);
  const [builds, setBuilds] = useState(null); // null = 불러오는 중
  const [news, setNews] = useState(null);
  const [active, setActive] = useState('hm-top');
  const router = useRouter();
  const reduce = useReducedMotion();
  const immersive = useImmersive();
  const patch = usePatch();
  const { data: session, status: sessionStatus } = useSession();
  const heroRef = useRef(null);

  useEffect(() => {
    fetch('/api/member-count')
      .then((r) => (r.ok ? r.json() : { count: 0 }))
      .then((d) => setMemberCount(d.count || 0))
      .catch((e) => console.warn('[home] member count load failed:', e));

    fetch('/api/builds')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setBuilds(Array.isArray(d) ? d : []))
      .catch((e) => { console.warn('[home] builds load failed:', e); setBuilds([]); });

    fetch('/api/news')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setNews(Array.isArray(d) ? d.slice(0, 4) : []))
      .catch((e) => { console.warn('[home] news load failed:', e); setNews([]); });
  }, []);

  /* 홈에 있는 동안만 문서를 한 장씩 넘기는 방식으로 바꾼다. 상단 메뉴 높이만큼은 비워 둔다. */
  useEffect(() => {
    const root = document.documentElement;
    const nav = document.querySelector('nav');
    const measure = () => {
      const h = Math.round(nav?.getBoundingClientRect().height || 49);
      root.style.setProperty('--hm-nav', `${h}px`);
    };
    measure();
    root.classList.add('wl-fullpage');
    window.addEventListener('resize', measure);
    return () => {
      root.classList.remove('wl-fullpage');
      root.style.removeProperty('--hm-nav');
      window.removeEventListener('resize', measure);
    };
  }, []);

  /* 화면 가운데를 지나는 구역을 길잡이에 표시한다 */
  useEffect(() => {
    const els = SCENES.map(([id]) => document.getElementById(id)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
    }, { rootMargin: '-50% 0px -50% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  /* 첫 화면: 스크롤로 빠져나가는 동안의 패럴랙스 */
  const { scrollYProgress: heroProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const copyY = useTransform(heroProgress, [0, 1], [0, -70]);
  const copyOpacity = useTransform(heroProgress, [0, 0.7], [1, 0]);

  /* 첫 화면: 마우스 패럴랙스 (마우스가 있을 때만) */
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 70, damping: 20 });
  const sy = useSpring(my, { stiffness: 70, damping: 20 });
  const onHeroMove = (e) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onHeroLeave = () => { mx.set(0); my.set(0); };

  const openBuild = (id) => {
    onNavigate('builds');
    window.history.pushState({ page: 'builds', wlPushed: true }, '', `/builds/${id}`);
    window.dispatchEvent(new Event('wl:navigate'));
  };
  const goScene = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  const withImage = (builds || []).filter((b) => b.image);
  const [lead, ...others] = withImage;
  const next = others.slice(0, 4);
  const leadAffixes = lead ? buildAffixes(lead).slice(0, 4) : [];

  const rise = (delay) => ({
    initial: reduce ? false : { opacity: 0, y: 26 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay, ease: EASE_OUT },
  });

  const openDoor = (d) => (d.href ? router.push(d.href) : onNavigate(d.key));

  return (
    <div className="hm">
      {/* ═══ 길잡이 ═══ */}
      <nav className="hm-rail" aria-label="홈 화면 구역">
        <ul>
          {SCENES.map(([id, label]) => (
            <li key={id}>
              <button
                type="button"
                className={active === id ? 'is-on' : ''}
                aria-current={active === id ? 'true' : undefined}
                onClick={() => goScene(id)}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* ═══ 처음 ═══ */}
      <header
        id="hm-top"
        className="hm-scene hm-hero"
        ref={heroRef}
        onPointerMove={onHeroMove}
        onPointerLeave={onHeroLeave}
      >
        {withImage.length > 0 && (
          <Wall builds={withImage} progress={heroProgress} sx={sx} sy={sy} reduce={reduce} />
        )}
        <motion.div className="hm-scene-body hm-copy" style={reduce ? undefined : { y: copyY, opacity: copyOpacity }}>
          <motion.h1 className="hm-title" {...rise(0)}>
            <img src="/images/logo.png" alt="Wanderland" className="hm-logo" />
          </motion.h1>
          <motion.p className="hm-desc" {...rise(0.08)}>
            Once Human 커뮤니티 원더랜드. 빌드와 지도, 공식 소식을 한곳에서 봅니다.
          </motion.p>
          <motion.div className="hm-cta" {...rise(0.16)}>
            <button type="button" className="hm-btn hm-btn--primary" onClick={() => onNavigate('builds')}>빌드 보기</button>
            <button type="button" className="hm-btn" onClick={() => router.push('/map')}>지도 열기</button>
          </motion.div>
        </motion.div>
      </header>

      {/* ═══ 빌드 ═══ */}
      <Scene
        id="hm-builds"
        labelledBy="hm-builds-title"
        className="hm-scene--builds"
        immersive={immersive}
        reduce={reduce}
        ghost={builds && builds.length > 0 ? <CountUp value={builds.length} /> : null}
      >
        {(p, move) => (
          <>
            <div className="hm-head">
              <h2 id="hm-builds-title">최근 빌드</h2>
              <div className="hm-head-side">
                {builds && builds.length > 0 && (
                  <p className="hm-stat"><strong>{builds.length}</strong>개 공유됨</p>
                )}
                <button type="button" className="hm-more" onClick={() => onNavigate('builds')}>빌드 보기</button>
              </div>
            </div>

            {builds === null && (
              <div className="hm-builds" aria-busy="true" aria-label="빌드 불러오는 중">
                <div className="hm-lead-bones">
                  <span className="pg-bone hm-bone-img" />
                  <span className="pg-bone pg-bone--lg" style={{ width: '70%' }} />
                  <span className="pg-bone" style={{ width: '45%' }} />
                </div>
                <div className="hm-next-bones">
                  {[0, 1, 2, 3].map((i) => <span key={i} className="pg-bone pg-bone--lg" />)}
                </div>
              </div>
            )}

            {builds !== null && !lead && (
              <div className="hm-none">
                <p>아직 공유된 빌드가 없습니다. 쓰고 있는 세팅을 먼저 올려 보세요.</p>
              </div>
            )}

            {lead && (
              <div className="hm-builds">
                <Depth p={p} range={26} on={move && immersive}>
                  <button type="button" className={`hm-lead ${gradeClass(lead)}`} onClick={() => openBuild(lead.id)}>
                    <span className="hm-lead-img"><img src={lead.image} alt="" loading="lazy" decoding="async" /></span>
                    <span className="hm-lead-meta">{[lead.grade, lead.category, lead.weaponType].filter(Boolean).join(' / ')}</span>
                    <span className="hm-lead-name">{lead.name}</span>
                    {lead.mainWeapon && (
                      <span className="hm-lead-weapons">
                        주무기 {lead.mainWeapon}{lead.subWeapon ? `, 보조무기 ${lead.subWeapon}` : ''}
                      </span>
                    )}
                    {leadAffixes.length > 0 && (
                      <span className="hm-lead-affixes">
                        {leadAffixes.map((name) => {
                          const icon = affixIcon(name);
                          return (
                            <span key={name} className="hm-chip">
                              {icon && <img src={icon} alt="" width="16" height="16" loading="lazy" decoding="async" />}
                              {name}
                            </span>
                          );
                        })}
                      </span>
                    )}
                  </button>
                </Depth>

                {next.length > 0 && (
                  <Depth p={p} range={-22} on={move && immersive} as="ul" className="hm-next">
                    {next.map((b, i) => (
                      <Reveal as="li" key={b.id} delay={0.05 + i * 0.06} y={18}>
                        <button type="button" className={gradeClass(b)} onClick={() => openBuild(b.id)}>
                          <span className="hm-next-img"><img src={b.image} alt="" loading="lazy" decoding="async" /></span>
                          <span className="hm-next-text">
                            <span className="hm-next-name">{b.name}</span>
                            <span className="hm-next-meta">{[b.category, b.weaponType].filter(Boolean).join(' / ')}</span>
                          </span>
                        </button>
                      </Reveal>
                    ))}
                  </Depth>
                )}
              </div>
            )}
          </>
        )}
      </Scene>

      {/* ═══ 소식 ═══ */}
      <Scene
        id="hm-news"
        labelledBy="hm-news-title"
        className="hm-scene--news"
        immersive={immersive}
        reduce={reduce}
        ghost={patch}
      >
        <div className="hm-head">
          <h2 id="hm-news-title">최신 소식</h2>
          <div className="hm-head-side">
            {patch && <p className="hm-stat">현재 버전 <strong>{patch}</strong></p>}
            <button type="button" className="hm-more" onClick={() => onNavigate('news')}>소식 더 보기</button>
          </div>
        </div>

        {news === null && (
          <div className="hm-news-bones" aria-busy="true" aria-label="소식 불러오는 중">
            {[0, 1, 2, 3].map((i) => <span key={i} className="pg-bone pg-bone--lg" style={{ width: `${86 - i * 9}%` }} />)}
          </div>
        )}

        {news !== null && news.length === 0 && (
          <div className="hm-none">
            <p>지금은 소식을 불러올 수 없습니다. 잠시 뒤 다시 열어 보세요.</p>
          </div>
        )}

        {news && news.length > 0 && (
          <ol className="hm-news">
            {news.map((item, i) => (
              <Reveal as="li" key={item.id} delay={i * 0.07} y={18}>
                <a href={item.url} target="_blank" rel="noopener noreferrer">
                  <time>{formatDate(item.date)}</time>
                  <h3>{item.titleKo || item.title}</h3>
                </a>
              </Reveal>
            ))}
          </ol>
        )}
      </Scene>

      {/* ═══ 바로 가기 ═══ */}
      <Scene
        id="hm-go"
        labelledBy="hm-go-title"
        className="hm-scene--go"
        immersive={immersive}
        reduce={reduce}
        ghost={memberCount > 0 ? <CountUp value={memberCount} /> : null}
      >
        {(p, move) => (
          <>
            <div className="hm-head">
              <h2 id="hm-go-title">바로 가기</h2>
              {memberCount > 0 && (
                <div className="hm-head-side">
                  <p className="hm-stat">멤버 <strong>{memberCount}</strong>명</p>
                </div>
              )}
            </div>
            <ul className="hm-doors">
              {DOORS.map((d, i) => (
                <Depth key={d.key} as="li" p={p} range={DOOR_DEPTH[i]} on={move && immersive}>
                  <button type="button" className="hm-door" onClick={() => openDoor(d)}>
                    <span className="hm-door-icon" aria-hidden="true">{d.icon}</span>
                    <span className="hm-door-name">{d.name}</span>
                    <span className="hm-door-desc">{d.desc}</span>
                  </button>
                </Depth>
              ))}
            </ul>
            {sessionStatus !== 'loading' && !session?.isMember && (
              <p className="hm-doors-note">다섯 메뉴 모두 디스코드 서버 멤버로 로그인하면 열립니다.</p>
            )}
          </>
        )}
      </Scene>
    </div>
  );
}
