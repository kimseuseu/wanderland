import { activityLabel } from './parties';

const SITE_URL = process.env.NEXTAUTH_URL || 'https://wanderland.co.kr';

/* 새 모집 글을 디스코드 채널에 알린다.
   DISCORD_PARTY_CHANNEL_ID 와 DISCORD_BOT_TOKEN 이 둘 다 있을 때만 보낸다. 실패해도 글 등록은 그대로 둔다. */
export async function announceParty(party) {
  const channelId = process.env.DISCORD_PARTY_CHANNEL_ID;
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!channelId || !token) return;

  const fields = [
    { name: '활동', value: activityLabel(party.activity), inline: true },
    { name: '인원', value: `${party.capacity}명`, inline: true },
    {
      name: '시작',
      value: party.startsAt ? `<t:${Math.floor(new Date(party.startsAt).getTime() / 1000)}:F>` : '시간 협의',
      inline: true,
    },
  ];
  if (party.scenario) fields.push({ name: '시나리오', value: party.scenario, inline: true });
  if (party.server) fields.push({ name: '서버', value: party.server, inline: true });

  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        embeds: [{
          title: party.title.slice(0, 250),
          url: `${SITE_URL}/?page=parties`,
          description: party.description ? party.description.slice(0, 500) : undefined,
          color: 0xd4915a,
          fields,
          footer: { text: `${party.author} 님이 모집 중` },
        }],
        allowed_mentions: { parse: [] },
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) console.warn('[party] discord announce failed:', res.status);
  } catch (error) {
    console.warn('[party] discord announce error:', error?.message);
  }
}
