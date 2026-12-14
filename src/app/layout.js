import './globals.css';
import AuthProvider from '@/components/AuthProvider';
import { Analytics } from '@vercel/analytics/next';

/* 서치콘솔 소유확인 토큰. 콘솔에서 'HTML 태그' 방식을 고르면 나오는
   content="..." 안의 값만 넣습니다. 비어 있으면 메타태그를 출력하지 않습니다.
   구글: search.google.com/search-console → 설정 → 소유권 확인 → HTML 태그
   네이버: searchadvisor.naver.com → 사이트 등록 → HTML 태그 */
const GOOGLE_SITE_VERIFICATION = '';
const NAVER_SITE_VERIFICATION = '';

export const metadata = {
  metadataBase: new URL('https://wanderland.co.kr'),
  openGraph: { siteName: 'WANDERLAND', type: 'website' },
  verification: {
    ...(GOOGLE_SITE_VERIFICATION ? { google: GOOGLE_SITE_VERIFICATION } : {}),
    ...(NAVER_SITE_VERIFICATION
      ? { other: { 'naver-site-verification': NAVER_SITE_VERIFICATION } }
      : {}),
  },
  title: 'WANDERLAND — 프로젝트 낙원',
  description: 'Once Human 프로젝트 낙원 공식 웹사이트. 장비 빌드 공유, 게임 지도, 멤버 관리, 블랙리스트.',
  icons: {
    icon: '/images/pabicon.png',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthProvider>{children}</AuthProvider>
        <Analytics />
      </body>
    </html>
  );
}
