'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { Reveal } from './Motion';

const FEED_LABELS = {
  'community announcements': '공지',
  community_announcements: '공지',
  steam_community_blog: '블로그',
  steam_community: '커뮤니티',
};

function feedName(feedLabel) {
  if (!feedLabel) return null;
  return FEED_LABELS[feedLabel] || FEED_LABELS[feedLabel.toLowerCase()] || null;
}

function formatDate(unix) {
  const d = new Date(unix * 1000);
  const now = new Date();
  const diff = now - d;
  if (diff < 3600000) return `${Math.floor(diff / 60000)}분 전`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}시간 전`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}일 전`;
  return d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'short', day: 'numeric' });
}

const REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes

/* 맨 위 소식. 이미지가 있으면 스크롤에 따라 사진이 틀 안에서 천천히 움직인다. */
function NewsLead({ item, title, desc }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const imgY = useTransform(scrollYProgress, [0, 1], ['-7%', '7%']);
  const tag = feedName(item.feedLabel);

  return (
    <Reveal
      as="a"
      ref={ref}
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`news-lead${item.image ? '' : ' news-lead--text'}`}
    >
      {item.image && (
        <span className="news-lead-img">
          <motion.img src={item.image} alt="" decoding="async" style={reduce ? undefined : { y: imgY }} />
        </span>
      )}
      <span className="news-lead-body">
        <span className="news-meta">
          {tag && <span className="news-tag">{tag}</span>}
          <time>{formatDate(item.date)}</time>
        </span>
        <h2 className="news-lead-title">{title}</h2>
        {desc && <span className="news-lead-desc">{desc}</span>}
        <span className="news-go">Steam에서 보기</span>
      </span>
    </Reveal>
  );
}

export default function NewsPage() {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState('all');
  const [translated, setTranslated] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchNews = useCallback((silent = false) => {
    if (!silent) setLoading(true);
    fetch('/api/news')
      .then((r) => r.json())
      .then((data) => {
        setNews(Array.isArray(data) ? data : []);
        setFailed(false);
        setLastUpdated(new Date());
        setLoading(false);
      })
      .catch((e) => {
        console.warn('[news] load failed:', e);
        if (!silent) setFailed(true);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchNews();
    const interval = setInterval(() => fetchNews(true), REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchNews]);

  const filtered = filter === 'all' ? news : news.filter((n) => n.feedLabel === filter);
  const feedTypes = [...new Set(news.map((n) => n.feedLabel))].filter(Boolean);
  const text = (item) => ({
    title: translated && item.titleKo ? item.titleKo : item.title,
    desc: translated && item.contentsKo ? item.contentsKo : item.contents,
  });
  const [lead, ...rest] = filtered;

  return (
    <div className="news">
      <header className="pg-head">
        <div>
          <h1 className="pg-title">공식 뉴스</h1>
          <p className="pg-sub">Steam에 올라온 Once Human 공식 소식입니다.</p>
        </div>
        <div className="pg-seg" role="group" aria-label="표시 언어">
          <button type="button" className={translated ? 'is-on' : ''} aria-pressed={translated} onClick={() => setTranslated(true)}>번역</button>
          <button type="button" className={translated ? '' : 'is-on'} aria-pressed={!translated} onClick={() => setTranslated(false)}>원문</button>
        </div>
      </header>

      <div className="pg-bar">
        <div className="pg-tabs" role="group" aria-label="분류">
          <button type="button" className={`pg-tab${filter === 'all' ? ' is-on' : ''}`} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>전체</button>
          {feedTypes.map((ft) => (
            <button key={ft} type="button" className={`pg-tab${filter === ft ? ' is-on' : ''}`} aria-pressed={filter === ft} onClick={() => setFilter(ft)}>
              {feedName(ft) || ft}
            </button>
          ))}
        </div>
        {lastUpdated && (
          <span className="pg-note">
            {lastUpdated.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} 갱신
          </span>
        )}
      </div>

      {loading ? (
        <div className="news-grid" aria-busy="true" aria-label="뉴스를 불러오는 중">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="news-card news-card--skeleton">
              <span className="news-card-body">
                <span className="pg-bone" style={{ width: '28%' }} />
                <span className="pg-bone pg-bone--lg" style={{ width: '82%' }} />
                <span className="pg-bone" style={{ width: '64%' }} />
              </span>
            </div>
          ))}
        </div>
      ) : failed ? (
        <div className="pg-empty">
          <h2>뉴스를 불러오지 못했습니다</h2>
          <p>잠시 뒤 다시 시도해 주세요.</p>
          <button type="button" className="pg-btn" onClick={() => fetchNews()}>다시 불러오기</button>
        </div>
      ) : !lead ? (
        <div className="pg-empty">
          <h2>표시할 뉴스가 없습니다</h2>
          <p>다른 분류를 선택해 보세요.</p>
        </div>
      ) : (
        <>
          <NewsLead key={lead.id} item={lead} {...text(lead)} />
          <div className="news-grid">
            {rest.map((item, i) => {
              const { title, desc } = text(item);
              const tag = feedName(item.feedLabel);
              return (
                <Reveal
                  as="a"
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="news-card"
                  delay={(i % 2) * 0.06}
                  y={20}
                >
                  <span className="news-card-body">
                    <span className="news-meta">
                      {tag && <span className="news-tag">{tag}</span>}
                      <time>{formatDate(item.date)}</time>
                    </span>
                    <h3 className="news-card-title">{title}</h3>
                    {desc && <span className="news-card-desc">{desc}</span>}
                  </span>
                  {item.image && (
                    <span className="news-card-img">
                      <img src={item.image} alt="" loading="lazy" decoding="async" />
                    </span>
                  )}
                </Reveal>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
