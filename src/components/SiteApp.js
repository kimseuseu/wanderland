'use client';

import { useState, useEffect, useCallback } from 'react';
import { PageTransition } from '@/components/Motion';
import NavBar from '@/components/NavBar';
import HomePage from '@/components/HomePage';
import BuildsPage from '@/components/BuildsPage';
import MembersPage from '@/components/MembersPage';
import BlacklistPage from '@/components/BlacklistPage';
import PartyPage from '@/components/PartyPage';
import GuidePage from '@/components/GuidePage';
import NewsPage from '@/components/NewsPage';
import AboutPage from '@/components/AboutPage';
import AuthGate from '@/components/AuthGate';

const VALID_PAGES = ['home', 'news', 'about', 'builds', 'members', 'blacklist', 'parties', 'guides'];
const BUILD_PATH = /^\/builds\/\d+/;

function getPageFromUrl() {
  // 빌드 공유 주소(/builds/35)는 빌드 페이지다
  if (BUILD_PATH.test(window.location.pathname)) return 'builds';
  const params = new URLSearchParams(window.location.search);
  const p = params.get('page');
  // 거래소 자리에 파티 모집이 들어왔다. 예전 주소로 와도 그쪽으로 보낸다.
  if (p === 'trades') return 'parties';
  return VALID_PAGES.includes(p) ? p : 'home';
}

export default function SiteApp({ initialPage = 'home' }) {
  const [page, setPage] = useState(initialPage);
  const [synced, setSynced] = useState(false);

  // URL → state 초기화
  useEffect(() => {
    setPage(getPageFromUrl());
    setSynced(true);
  }, []);

  // pushState로 URL 업데이트하며 페이지 전환
  const navigate = useCallback((newPage) => {
    setPage(newPage);
    const url = newPage === 'home' ? '/' : `/?page=${newPage}`;
    window.history.pushState({ page: newPage }, '', url);
    window.scrollTo(0, 0);
    // 같은 페이지 안에서 하위 화면(빌드 상세 등)을 보고 있을 때도 주소에 맞춰 돌아가게 한다
    window.dispatchEvent(new Event('wl:navigate'));
  }, []);

  // 뒤로가기/앞으로가기 지원
  useEffect(() => {
    const handlePopState = (e) => {
      const p = e.state?.page || getPageFromUrl();
      // 페이지가 바뀔 때만 맨 위로 올린다. 같은 페이지 안의 이동(빌드 목록 ↔ 상세)은 각 화면이 위치를 정한다.
      setPage((prev) => {
        if (prev !== p) window.scrollTo(0, 0);
        return p;
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 'var(--z-navbar)' }}>
        <NavBar activePage={page} onNavigate={navigate} />
      </div>

      {/* Content */}
      <main style={{ maxWidth: 1200, margin: '0 auto', padding: '26px 24px 56px' }}>
        <PageTransition pageKey={page} instant={!synced}>
          {page === 'home' && <HomePage onNavigate={navigate} />}
        {page === 'news' && <NewsPage />}
        {page === 'builds' && <BuildsPage />}
        {page === 'members' && <MembersPage />}
        {page === 'parties' && <AuthGate><PartyPage /></AuthGate>}
        {page === 'guides' && <AuthGate><GuidePage /></AuthGate>}
        {page === 'blacklist' && <AuthGate><BlacklistPage /></AuthGate>}
        {page === 'about' && <AboutPage onNavigate={navigate} />}
        </PageTransition>
      </main>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid var(--border)', padding: '16px 24px', textAlign: 'center' }}>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', letterSpacing: '0.04em' }}>
          WANDERLAND · 프로젝트 낙원 · Once Human · 제작: 춘영 · {new Date().getFullYear()}
        </p>
      </footer>
    </div>
  );
}
