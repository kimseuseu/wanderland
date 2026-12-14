'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useScroll, useTransform, useMotionValue, useSpring, useReducedMotion } from 'motion/react';
import { Reveal, CountUp, EASE_OUT } from './Motion';

const GRADE_KEY = { 전설: 'legend', 영웅: 'epic', 희귀: 'rare' };

function formatDate(unix) {
  const d = new Date(unix * 1000);
  const now = new Date();
  const diff = now - d;
  if (diff < 3600000) return '방금 전';
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}시간 전`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}일 전`;
  return d.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
}

/* 히어로에 떠 있는 빌드 카드. 스크롤과 마우스에 따라 깊이별로 다르게 움직인다. */
function FloatCard({ build, slot, travel, depth, progress, sx, sy, delay, reduce, onOpen }) {
  const scrollY = useTransform(progress, [0, 1], [0, travel]);
  const px = useTransform(sx, (v) => v * depth);
  const py = useTransform(sy, (v) => v * depth * 0.6);
  return (
    <motion.div className={`hm-float hm-float--${slot}`} style={reduce ? undefined : { y: scrollY }}>
      <motion.div style={reduce ? undefined : { x: px, y: py }}>
        <motion.button
          type="button"
          className={`hm-float-card hm-grade--${GRADE_KEY[build.grade] || 'none'}`}
          onClick={() => onOpen(build.id)}
          initial={reduce ? false : { opacity: 0, y: 36, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay, ease: EASE_OUT }}
          whileHover={reduce ? undefined : { scale: 1.03, transition: { duration: 0.2, ease: EASE_OUT } }}
          whileTap={reduce ? undefined : { scale: 0.98 }}
        >
          <img src={build.image} alt="" loading="eager" decoding="async" />
          <span className="hm-float-name">{build.name}</span>
        </motion.button>
      </motion.div>
    </motion.div>
  );
}

/* 최근 빌드 줄. 화면을 지나가는 동안 옆으로 천천히 흐른다. */
function BuildRow({ builds, reduce, onOpen, onMore }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -120]);
  return (
    <section className="hm-section" ref={ref} aria-labelledby="hm-builds-title">
      <Reveal className="hm-head">
        <h2 id="hm-builds-title">최근 빌드</h2>
        <button type="button" className="hm-more" onClick={onMore}>전체 보기</button>
      </Reveal>
      <div className="hm-row">
        <motion.ul className="hm-row-track" style={reduce ? undefined : { x }}>
          {builds.map((b, i) => (
            <Reveal as="li" key={b.id} delay={Math.min(i, 5) * 0.06}>
              <button type="button" className={`hm-build hm-grade--${GRADE_KEY[b.grade] || 'none'}`} onClick={() => onOpen(b.id)}>
                <span className="hm-build-img"><img src={b.image} alt="" loading="lazy" decoding="async" /></span>
                <span className="hm-build-name">{b.name}</span>
                <span className="hm-build-meta">{[b.category, b.weaponType].filter(Boolean).join(' / ')}</span>
              </button>
            </Reveal>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}

export default function HomePage({ onNavigate }) {
  const [memberCount, setMemberCount] = useState(0);
  const [builds, setBuilds] = useState([]);
  const [news, setNews] = useState([]);
  const router = useRouter();
  const reduce = useReducedMotion();

  const heroRef = useRef(null);

  useEffect(() => {
    fetch('/api/member-count')
      .then((r) => (r.ok ? r.json() : { count: 0 }))
      .then((d) => setMemberCount(d.count || 0))
      .catch((e) => console.warn('[home] member count load failed:', e));

    fetch('/api/builds')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setBuilds(Array.isArray(d) ? d : []))
      .catch((e) => console.warn('[home] builds load failed:', e));

    fetch('/api/news')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setNews(d.slice(0, 4)))
      .catch((e) => console.warn('[home] news load failed:', e));
  }, []);

  /* 스크롤 패럴랙스: 히어로가 화면 위로 빠져나가는 동안 층마다 다른 속도로 움직인다 */
  const { scrollYProgress: heroProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const ghostY = useTransform(heroProgress, [0, 1], [0, 180]);
  const copyY = useTransform(heroProgress, [0, 1], [0, 70]);
  const copyOpacity = useTransform(heroProgress, [0, 0.75], [1, 0]);

  /* 마우스 패럴랙스 (마우스가 있을 때만) */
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
    window.history.pushState({ page: 'builds', wlPushed: true }, '', `/?page=builds&id=${id}`);
    window.dispatchEvent(new Event('wl:navigate'));
  };

  const withImage = builds.filter((b) => b.image);
  const floats = withImage.slice(0, 3);
  const recent = withImage.slice(0, 8);
  const [lead, ...restNews] = news;

  const rise = (delay) => ({
    initial: reduce ? false : { opacity: 0, y: 22 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.55, delay, ease: EASE_OUT },
  });

  return (
    <div className="hm">
      {/* ═══ 히어로 ═══ */}
      <header className="hm-hero" ref={heroRef} onPointerMove={onHeroMove} onPointerLeave={onHeroLeave}>
        <motion.div className="hm-ghost" aria-hidden="true" style={reduce ? undefined : { y: ghostY }}>
          WANDERLAND
        </motion.div>

        <motion.div className="hm-copy" style={reduce ? undefined : { y: copyY, opacity: copyOpacity }}>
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

        <div className="hm-stage">
          {floats[0] && <FloatCard build={floats[0]} slot="a" travel={-150} depth={-34} progress={heroProgress} sx={sx} sy={sy} delay={0.2} reduce={reduce} onOpen={openBuild} />}
          {floats[1] && <FloatCard build={floats[1]} slot="b" travel={-260} depth={-64} progress={heroProgress} sx={sx} sy={sy} delay={0.32} reduce={reduce} onOpen={openBuild} />}
          {floats[2] && <FloatCard build={floats[2]} slot="c" travel={-70} depth={-16} progress={heroProgress} sx={sx} sy={sy} delay={0.44} reduce={reduce} onOpen={openBuild} />}
        </div>
      </header>

      {/* ═══ 숫자 ═══ */}
      <Reveal as="dl" className="hm-facts">
        <div>
          <dt>멤버</dt>
          <dd><CountUp value={memberCount} /></dd>
        </div>
        <div>
          <dt>공유된 빌드</dt>
          <dd><CountUp value={builds.length} /></dd>
        </div>
      </Reveal>

      {/* ═══ 최근 빌드 ═══ */}
      {recent.length > 0 && (
        <BuildRow builds={recent} reduce={reduce} onOpen={openBuild} onMore={() => onNavigate('builds')} />
      )}

      {/* ═══ 최신 소식 ═══ */}
      {lead && (
        <section className="hm-section" aria-labelledby="hm-news-title">
          <Reveal className="hm-head">
            <h2 id="hm-news-title">최신 소식</h2>
            <button type="button" className="hm-more" onClick={() => onNavigate('news')}>전체 보기</button>
          </Reveal>
          <div className="hm-news">
            <Reveal as="a" className={`hm-news-lead${lead.image ? '' : ' hm-news-lead--text'}`} href={lead.url} target="_blank" rel="noopener noreferrer">
              {lead.image && <span className="hm-news-lead-img"><img src={lead.image} alt="" loading="lazy" decoding="async" /></span>}
              <time>{formatDate(lead.date)}</time>
              <h3>{lead.titleKo || lead.title}</h3>
            </Reveal>
            <ul className="hm-news-list">
              {restNews.map((item, i) => (
                <Reveal as="li" key={item.id} delay={0.08 + i * 0.07}>
                  <a href={item.url} target="_blank" rel="noopener noreferrer">
                    <time>{formatDate(item.date)}</time>
                    <h3>{item.titleKo || item.title}</h3>
                  </a>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
