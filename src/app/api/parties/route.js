import { NextResponse } from 'next/server';
import { requireMember } from '@/lib/auth';
import { parsePartyInput } from '@/lib/parties';

// 모집 글 목록 (서버 멤버 전용)
export async function GET() {
  const session = await requireMember();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!process.env.DATABASE_URL) return NextResponse.json([]);

  try {
    const { listParties } = await import('@/lib/partyStore');
    return NextResponse.json(await listParties());
  } catch (error) {
    console.error('GET /api/parties error:', error);
    return NextResponse.json({ error: 'Failed to load parties' }, { status: 500 });
  }
}

export async function POST(req) {
  const session = await requireMember();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const parsed = parsePartyInput(await req.json());
    if (parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const { db } = await import('@/db');
    const { parties } = await import('@/db/schema');
    const result = await db.insert(parties).values({
      ...parsed.value,
      status: 'open',
      author: session.user?.name || '익명',
      discordId: session.discordId || null,
    }).returning();

    const { announceParty } = await import('@/lib/partyNotify');
    await announceParty(result[0]);

    return NextResponse.json({ ...result[0], members: [] }, { status: 201 });
  } catch (error) {
    console.error('POST /api/parties error:', error);
    return NextResponse.json({ error: 'Failed to create party' }, { status: 500 });
  }
}
