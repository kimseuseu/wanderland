// 지도 타일 내려받기: MapGenie 날코트 지도 (운영자에게 내려받아 쓰는 것을 허락받음)
//
//   node scripts/fetch-map-tiles.mjs          전체 (우리 지도 Z 0~6)
//   node scripts/fetch-map-tiles.mjs 4        Z 0~4 까지만
//
// 받은 파일은 public/map-tiles/{Z}/{y}/{x}.jpg 로 저장한다. Z, x, y는 우리 지도(Leaflet) 기준 번호라서
// LeafletMap.js가 그대로 불러 쓴다. 이미 있는 파일은 건너뛰므로 중간에 끊겨도 다시 실행하면 이어서 받는다.
// 좌표 상수는 src/components/LeafletMap.js와 같아야 한다.
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const SOURCE = 'https://tiles.mapgenie.io/games/once-human/nalcott/default-v5';
const OUT_DIR = path.join(process.cwd(), 'public', 'map-tiles');
const ZOOM_OFFSET = 10;   // 우리 Z + 10 = MapGenie z
const TILE_ORIGIN = 127;  // z8에서 지도가 놓인 타일 번호
const MAX_Z = Math.min(6, Number(process.argv[2] ?? 6));
const WORKERS = 6;
const PAUSE_MS = 40;      // 상대 서버에 부담을 주지 않게 요청 사이에 쉰다

// 지도 이미지가 덮는 게임 좌표 범위와, 그중 내려받을 범위(게임 좌표 ±LIMIT)
const IMG_MIN_X = -12999.6, IMG_SPAN_X = 25924.7, IMG_MAX_Y = 12834.9, IMG_SPAN_Y = 25801.4;
const LIMIT = 8700;

function range(Z) {
  const n = 2 ** (Z + ZOOM_OFFSET - 8);
  return {
    x0: Math.floor(((-LIMIT - IMG_MIN_X) / IMG_SPAN_X) * n),
    x1: Math.ceil(((LIMIT - IMG_MIN_X) / IMG_SPAN_X) * n) - 1,
    y0: Math.floor(((IMG_MAX_Y - LIMIT) / IMG_SPAN_Y) * n),
    y1: Math.ceil(((IMG_MAX_Y + LIMIT) / IMG_SPAN_Y) * n) - 1,
  };
}

const jobs = [];
for (let Z = 0; Z <= MAX_Z; Z += 1) {
  const { x0, x1, y0, y1 } = range(Z);
  const shift = TILE_ORIGIN * 2 ** (Z + ZOOM_OFFSET - 8);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      jobs.push({
        url: `${SOURCE}/${Z + ZOOM_OFFSET}/${y + shift}/${x + shift}.jpg`,
        file: path.join(OUT_DIR, String(Z), String(y), `${x}.jpg`),
      });
    }
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = (f) => access(f).then(() => true, () => false);
const stat = { done: 0, skipped: 0, failed: [], bytes: 0 };

async function fetchTile(job) {
  if (await exists(job.file)) { stat.skipped += 1; return; }
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const res = await fetch(job.url, { headers: { 'User-Agent': 'wanderland-map-tiles/1.0' } });
      if (res.status === 404) { stat.failed.push(`${job.url} 404`); return; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      // JPEG가 아닌 응답(오류 페이지 등)은 저장하지 않는다
      if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('not a JPEG');
      await mkdir(path.dirname(job.file), { recursive: true });
      await writeFile(job.file, buf);
      stat.done += 1; stat.bytes += buf.length;
      return;
    } catch (e) {
      if (attempt === 4) stat.failed.push(`${job.url} ${e.message}`);
      else await sleep(500 * attempt);
    }
  }
}

let next = 0;
async function worker() {
  while (next < jobs.length) {
    const job = jobs[next]; next += 1;
    await fetchTile(job);
    await sleep(PAUSE_MS);
    const seen = stat.done + stat.skipped + stat.failed.length;
    if (seen % 2000 === 0) console.log(`${seen}/${jobs.length} (${(stat.bytes / 1048576).toFixed(0)}MB 받음)`);
  }
}

console.log(`타일 ${jobs.length}장, Z 0~${MAX_Z}`);
await Promise.all(Array.from({ length: WORKERS }, worker));
console.log(`끝: 받음 ${stat.done}, 건너뜀 ${stat.skipped}, 실패 ${stat.failed.length}, ${(stat.bytes / 1048576).toFixed(0)}MB`);
if (stat.failed.length) { console.log(stat.failed.slice(0, 20).join('\n')); process.exitCode = 1; }
