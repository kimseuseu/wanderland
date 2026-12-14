import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { parties, partyMembers } from '@/db/schema';
import { requireMember, canModify } from '@/lib/auth';
import { parsePartyInput } from '@/lib/parties';
import { getParty } from '@/lib/partyStore';

async function loadOwned(params) {
  const session = await requireMember();
  if (!session) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };

  const { id } = await params;
  const partyId = parseInt(id, 10);
  if (Number.isNaN(partyId)) return { error: NextResponse.json({ error: 'Invalid ID' }, { status: 400 }) };

  const party = await getParty(partyId);
  if (!party) return { error: NextResponse.json({ error: 'Not found' }, { status: 404 }) };
  if (!canModify(session, party, 'author')) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  return { party };
}

// 내용 수정 또는 모집 마감/재개 ({ status })
export async function PUT(req, { params }) {
  try {
    const { party, error } = await loadOwned(params);
    if (error) return error;

    const body = await req.json();
    const changes = {};

    if (body.status === 'open' || body.status === 'closed') changes.status = body.status;

    if (body.title !== undefined) {
      const parsed = parsePartyInput(body);
      if (parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });
      // 이미 모인 인원보다 적게 줄일 수는 없다
      if (parsed.value.capacity < party.members.length + 1) {
        return NextResponse.json({ error: '이미 참가한 인원보다 적게 줄일 수 없습니다.' }, { status: 400 });
      }
      Object.assign(changes, parsed.value);
    }

    if (Object.keys(changes).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    }

    await db.update(parties).set(changes).where(eq(parties.id, party.id));
    return NextResponse.json(await getParty(party.id));
  } catch (err) {
    console.error('PUT /api/parties/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update party' }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const { party, error } = await loadOwned(params);
    if (error) return error;

    await db.delete(partyMembers).where(eq(partyMembers.partyId, party.id));
    await db.delete(parties).where(eq(parties.id, party.id));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/parties/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete party' }, { status: 500 });
  }
}
