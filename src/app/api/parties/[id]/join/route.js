import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { partyMembers } from '@/db/schema';
import { requireMember, isOwner } from '@/lib/auth';
import { getParty } from '@/lib/partyStore';

// 참가 / 참가 취소 (누를 때마다 바뀐다)
export async function POST(req, { params }) {
  const session = await requireMember();
  if (!session?.discordId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const partyId = parseInt(id, 10);
    if (Number.isNaN(partyId)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const party = await getParty(partyId);
    if (!party) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (isOwner(session, party, 'author')) {
      return NextResponse.json({ error: '모집한 사람은 이미 파티에 들어 있습니다.' }, { status: 400 });
    }

    const mine = and(eq(partyMembers.partyId, partyId), eq(partyMembers.discordId, session.discordId));
    const joined = party.members.some((m) => m.discordId === session.discordId);

    if (joined) {
      await db.delete(partyMembers).where(mine);
    } else {
      if (party.status !== 'open') {
        return NextResponse.json({ error: '마감된 모집입니다.' }, { status: 409 });
      }
      if (party.members.length + 1 >= party.capacity) {
        return NextResponse.json({ error: '자리가 다 찼습니다.' }, { status: 409 });
      }
      await db.insert(partyMembers)
        .values({ partyId, discordId: session.discordId, name: session.user?.name || '익명' })
        .onConflictDoNothing();
    }

    return NextResponse.json(await getParty(partyId));
  } catch (error) {
    console.error('POST /api/parties/[id]/join error:', error);
    return NextResponse.json({ error: 'Failed to join' }, { status: 500 });
  }
}
