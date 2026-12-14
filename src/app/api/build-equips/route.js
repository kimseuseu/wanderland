import { db } from '@/db';
import { buildEquips } from '@/db/schema';
import { requireMember } from '@/lib/auth';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';

const MAX_ITEMS = 80;
const MAX_ID_LENGTH = 300;

// 로그인한 멤버의 빌드별 모듈 장착 체크. { items: { [buildId]: string[] } }
export async function GET() {
  const session = await requireMember();
  if (!session?.discordId) {
    return NextResponse.json({ items: {} });
  }

  try {
    const rows = await db.select({ buildId: buildEquips.buildId, checked: buildEquips.checked })
      .from(buildEquips)
      .where(eq(buildEquips.discordId, session.discordId));
    const items = {};
    rows.forEach((r) => { items[r.buildId] = Array.isArray(r.checked) ? r.checked : []; });
    return NextResponse.json({ items });
  } catch (error) {
    console.error('GET /api/build-equips error:', error);
    return NextResponse.json({ items: {} }, { status: 500 });
  }
}

// 빌드 하나의 체크 목록을 통째로 저장한다. 비운 상태도 기록으로 남겨 다른 기기에 전달한다.
export async function PUT(req) {
  const session = await requireMember();
  if (!session?.discordId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const buildId = parseInt(body.buildId, 10);
    if (Number.isNaN(buildId)) return NextResponse.json({ error: 'Invalid build' }, { status: 400 });
    if (!Array.isArray(body.checked)) return NextResponse.json({ error: 'Invalid checked' }, { status: 400 });

    const checked = [...new Set(
      body.checked.filter((v) => typeof v === 'string' && v.length > 0 && v.length <= MAX_ID_LENGTH)
    )].slice(0, MAX_ITEMS);

    await db.insert(buildEquips)
      .values({ discordId: session.discordId, buildId, checked, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [buildEquips.discordId, buildEquips.buildId],
        set: { checked, updatedAt: new Date() },
      });

    return NextResponse.json({ buildId, checked });
  } catch (error) {
    console.error('PUT /api/build-equips error:', error);
    return NextResponse.json({ error: 'Failed to save' }, { status: 500 });
  }
}
