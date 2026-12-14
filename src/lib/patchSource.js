import { compareVersion, versionFromTitle } from './patch';

const STEAM_APP_ID = 2139460;
const API_URL = `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${STEAM_APP_ID}&count=40&maxlength=1`;

/* Steam 공식 공지 제목에서 가장 높은 버전을 지금 패치로 본다. 못 읽으면 null. */
export async function getCurrentPatch() {
  try {
    const res = await fetch(API_URL, { next: { revalidate: 1800 } });
    if (!res.ok) return null;
    const json = await res.json();
    const items = json.appnews?.newsitems || [];
    const official = items.filter((i) => i.feedname === 'steam_community_announcements');
    const versions = (official.length ? official : items)
      .map((i) => versionFromTitle(i.title))
      .filter(Boolean);
    if (!versions.length) return null;
    return versions.sort(compareVersion).pop();
  } catch {
    return null;
  }
}
