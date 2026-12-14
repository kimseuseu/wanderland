'use client';

import { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { Reveal, EASE_OUT } from './Motion';

const FACTS = [
  ['시작', '2025년 1월'],
  ['출발', '낙원 하이브'],
  ['지금', '프로젝트 낙원'],
  ['파트너', '나비클랜'],
];

const FEATURES = [
  { name: '빌드', desc: '장비와 모듈 세팅을 올리고 검색합니다.', page: 'builds' },
  { name: '지도', desc: '주요 좌표를 지도에 기록합니다.', href: '/map' },
  { name: '멤버', desc: '여러 디스코드 서버의 멤버를 한곳에서 봅니다.', page: 'members' },
  { name: '블랙리스트', desc: '주의가 필요한 유저 정보를 공유합니다.', page: 'blacklist' },
  { name: '디스코드 봇', desc: '서버 안에서 바로 데이터를 검색합니다.' },
];

const RULES = [
  ['자유 행동', '플레이 방식은 자유입니다. 솔로든 파티든 상관없습니다.'],
  ['정보 공유', '아는 정보는 공유합니다. 빌드, 공략, 좌표 등.'],
  ['기본 매너', '서로 불쾌하지 않게 해주세요. 그것이 전부입니다.'],
];

export default function AboutPage({ onNavigate }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const heroRef = useRef(null);

  /* 이름을 이루는 두 낱말이 스크롤에 따라 서로 반대쪽으로 흘러간다 */
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const wanderX = useTransform(scrollYProgress, [0, 1], ['0%', '-14%']);
  const landX = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, 60]);

  const word = (delay) => ({
    initial: reduce ? false : { y: '105%' },
    animate: { y: '0%' },
    transition: { duration: 0.7, delay, ease: EASE_OUT },
  });

  const open = (f) => (f.href ? router.push(f.href) : onNavigate?.(f.page));

  return (
    <div className="about">
      {/* ═══ 이름 ═══ */}
      <header className="about-hero" ref={heroRef}>
        <h1 className="about-word" aria-label="Wanderland">
          <motion.span className="about-word-row" aria-hidden="true" style={reduce ? undefined : { x: wanderX }}>
            <span className="about-word-clip"><motion.span {...word(0)}>WANDER</motion.span></span>
          </motion.span>
          <motion.span className="about-word-row about-word-row--land" aria-hidden="true" style={reduce ? undefined : { x: landX }}>
            <span className="about-word-clip"><motion.span {...word(0.1)}>LAND</motion.span></span>
          </motion.span>
        </h1>
        <motion.div className="about-hero-copy" style={reduce ? undefined : { y: copyY }}>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.35, ease: EASE_OUT }}
          >
            <p className="about-lede">원더랜드가 아닙니다.</p>
            <p className="about-hero-sub">
              방랑하다(Wander)와 땅(Land)을 붙인 이름입니다. 떠돌던 사람들이 모여서 자리 잡은 곳입니다.
            </p>
          </motion.div>
        </motion.div>
      </header>

      {/* ═══ 현황 ═══ */}
      <section className="about-section" aria-labelledby="about-now">
        <Reveal as="h2" id="about-now" className="about-statement">
          Once Human 한국 커뮤니티 여러 개를 한 곳에서 관리하는 플랫폼입니다.
        </Reveal>
        <dl className="about-facts">
          {FACTS.map(([k, v], i) => (
            <Reveal key={k} delay={i * 0.06}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </Reveal>
          ))}
        </dl>
      </section>

      {/* ═══ 기능 ═══ */}
      <section className="about-section" aria-labelledby="about-features">
        <Reveal as="h2" id="about-features" className="about-h2">여기서 하는 일</Reveal>
        <ul className="about-features">
          {FEATURES.map((f, i) => {
            const inner = (
              <>
                <span className="about-feature-name">{f.name}</span>
                <span className="about-feature-desc">{f.desc}</span>
              </>
            );
            return (
              <Reveal as="li" key={f.name} delay={i * 0.05} y={18}>
                {f.page || f.href
                  ? <button type="button" className="about-feature" onClick={() => open(f)}>{inner}</button>
                  : <div className="about-feature about-feature--static">{inner}</div>}
              </Reveal>
            );
          })}
        </ul>
      </section>

      {/* ═══ 파트너 ═══ */}
      <section className="about-section" aria-labelledby="about-partner">
        <Reveal className="about-partner">
          <h2 id="about-partner" className="about-h2">나비클랜</h2>
          <p className="about-body">
            프로젝트 낙원과 함께 운영 중인 파트너 클랜입니다. 블랙리스트와 빌드 데이터를 공유하고 있습니다.
          </p>
        </Reveal>
      </section>

      {/* ═══ 규약 ═══ */}
      <section className="about-section about-rules" aria-labelledby="about-rules">
        <Reveal as="h2" id="about-rules" className="about-h2 about-rules-title">운영 규약</Reveal>
        <ul className="about-rules-list">
          {RULES.map(([title, desc], i) => (
            <Reveal as="li" key={title} delay={i * 0.07}>
              <h3>{title}</h3>
              <p>{desc}</p>
            </Reveal>
          ))}
        </ul>
      </section>
    </div>
  );
}
