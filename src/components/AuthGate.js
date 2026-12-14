'use client';

import { useSession, signIn } from 'next-auth/react';
import { Icons } from './Icons';

export default function AuthGate({ children }) {
  const { data: session, status } = useSession();

  if (status === 'loading') {
    return (
      <div className="pg-empty" aria-busy="true">
        <p>로그인 상태를 확인하고 있습니다.</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="pg-empty fade-in">
        <h2>로그인이 필요합니다</h2>
        <p>이 페이지는 등록된 디스코드 서버 멤버만 접근할 수 있습니다.</p>
        <button type="button" className="pg-btn pg-btn--discord" onClick={() => signIn('discord')}>
          <Icons.Discord />
          Discord로 로그인
        </button>
      </div>
    );
  }

  if (!session.isMember) {
    return (
      <div className="pg-empty fade-in">
        <h2>서버 멤버 전용</h2>
        <p>프로젝트 낙원에 등록된 디스코드 서버 멤버만 이용할 수 있습니다.</p>
        <p className="pg-note">로그인 계정: {session.user?.name}</p>
      </div>
    );
  }

  return children;
}
