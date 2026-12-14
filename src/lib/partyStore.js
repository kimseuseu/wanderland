import { db } from '@/db';
import { parties, partyMembers } from '@/db/schema';
import { desc, eq, inArray } from 'drizzle-orm';

const LIST_LIMIT = 100;

function withMembers(rows, memberRows) {
  const byParty = new Map();
  memberRows.forEach((m) => {
    if (!byParty.has(m.partyId)) byParty.set(m.partyId, []);
    byParty.get(m.partyId).push({ discordId: m.discordId, name: m.name });
  });
  return rows.map((p) => ({ ...p, members: byParty.get(p.id) || [] }));
}

/* 최근 모집 글과 참가자 */
export async function listParties() {
  const rows = await db.select().from(parties).orderBy(desc(parties.createdAt)).limit(LIST_LIMIT);
  if (rows.length === 0) return [];
  const memberRows = await db.select().from(partyMembers)
    .where(inArray(partyMembers.partyId, rows.map((r) => r.id)))
    .orderBy(partyMembers.id);
  return withMembers(rows, memberRows);
}

/* 모집 글 하나와 참가자. 없으면 null. */
export async function getParty(id) {
  const rows = await db.select().from(parties).where(eq(parties.id, id));
  if (rows.length === 0) return null;
  const memberRows = await db.select().from(partyMembers)
    .where(eq(partyMembers.partyId, id))
    .orderBy(partyMembers.id);
  return withMembers(rows, memberRows)[0];
}
