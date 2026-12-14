import { cache } from 'react';
import { BUILDS } from '@/data';

/* DB 행을 화면에서 쓰는 빌드 객체로 바꾼다. */
export function mapBuild(r) {
  return {
    id: r.id, name: r.name, author: r.author, discordId: r.discordId, image: r.image,
    mainWeapon: r.mainWeapon, subWeapon: r.subWeapon, grade: r.grade,
    tuning: r.tuning || [], modules: r.modules || [],
    infections: r.infections || [], doping: r.doping || [],
    armorSet: r.armorSet, armorOptions: r.armorOptions || [],
    suffixes: r.suffixes || [], leather: r.leather || [],
    notes: r.notes, category: r.category, weaponType: r.weaponType,
    tags: r.tags || [], likes: r.likes || 0, date: r.date, patch: r.patch || null,
  };
}

/* 빌드 하나를 읽는다. DB가 없는 로컬에서는 내장 데이터를 쓴다. 없거나 실패하면 null. */
export const getBuildById = cache(async (id) => {
  const parsedId = parseInt(id, 10);
  if (Number.isNaN(parsedId)) return null;
  if (!process.env.DATABASE_URL) {
    return BUILDS.find((b) => b.id === parsedId) || null;
  }
  try {
    const { db } = await import('@/db');
    const { builds } = await import('@/db/schema');
    const { eq } = await import('drizzle-orm');
    const rows = await db.select().from(builds).where(eq(builds.id, parsedId));
    return rows.length ? mapBuild(rows[0]) : null;
  } catch (error) {
    console.error('[builds] getBuildById failed:', error);
    return null;
  }
});
