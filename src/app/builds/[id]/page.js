import SiteApp from '@/components/SiteApp';
import { getBuildById } from '@/lib/builds';

/* 빌드 공유 주소. 화면은 사이트 본체와 같고, 링크 미리보기(디스코드 등)에 쓰일 정보만 빌드별로 채운다. */
export const revalidate = 300;

const GRADE_COLOR = { 전설: '#e3b54a', 영웅: '#b584f2', 희귀: '#5c9df2' };

function describe(build) {
  const kind = [build.grade, build.category, build.weaponType].filter(Boolean).join(' ');
  const lines = [kind ? `${kind} 빌드.` : null];
  lines.push(`주무기 ${build.mainWeapon}${build.subWeapon ? `, 보조무기 ${build.subWeapon}` : ''}.`);
  const affixes = (build.modules || []).filter(Boolean);
  if (affixes.length) lines.push(`접미사 ${affixes.slice(0, 5).join(', ')}.`);
  return lines.filter(Boolean).join(' ').slice(0, 200);
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const build = await getBuildById(id);
  if (!build) {
    return { title: '빌드 | WANDERLAND' };
  }

  const title = `${build.name} | WANDERLAND 빌드`;
  const description = describe(build);
  const images = build.image ? [{ url: build.image, alt: `${build.mainWeapon} 무기 이미지` }] : undefined;

  return {
    title,
    description,
    alternates: { canonical: `/builds/${build.id}` },
    openGraph: {
      type: 'article',
      siteName: 'WANDERLAND',
      title: build.name,
      description,
      url: `/builds/${build.id}`,
      images,
    },
    twitter: {
      card: build.image ? 'summary_large_image' : 'summary',
      title: build.name,
      description,
      images: build.image ? [build.image] : undefined,
    },
  };
}

export async function generateViewport({ params }) {
  const { id } = await params;
  const build = await getBuildById(id);
  // 디스코드 미리보기 카드의 옆줄 색을 등급 색으로 맞춘다
  return { themeColor: GRADE_COLOR[build?.grade] || '#0a0a0a' };
}

export default function BuildPage() {
  return <SiteApp initialPage="builds" />;
}
