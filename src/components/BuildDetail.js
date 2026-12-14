'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icons } from './Icons';
import { suffixIcon } from '@/data/modIcons';

/* ── 부위 이름 헬퍼 (하의① → 하의 / ①) ── */
const NUM_RE = /[①②③④⑤⑥⑦⑧⑨⑩]$/;
const basePart = (p = '') => p.replace(NUM_RE, '').trim();
const partNum = (p = '') => (p.match(NUM_RE) || [''])[0];

/* 게임 모듈 탭의 부위 순서: 무기 → 헬멧 → 상의 → 하의 → 신발 → 장갑 → 마스크 */
const MOD_SLOT_ORDER = ['무기', '헬멧', '상의', '하의', '신발', '장갑', '마스크'];
const GRADE_KEY = { 전설: 'legend', 영웅: 'epic', 희귀: 'rare' };
const TYPE_KEY = { 섬광: 'shiny', 신판: 'new', 클래식: 'classic' };

const modId = (m) => `${m.part}|${m.suffix}|${m.keyword}`;

/* 부위별 모듈을 게임 탭 순서대로 묶는다. 보조무기는 게임과 같이 무기 탭에 넣는다. */
function groupMods(suffixes = []) {
  const map = new Map();
  suffixes.forEach((s, idx) => {
    if (!s || !(s.suffix || s.keyword)) return;
    const base = basePart(s.part) || '기타';
    const slot = base === '보조무기' ? '무기' : base;
    const role = slot === '무기' ? (base === '보조무기' ? '보조무기' : '주무기') : '';
    if (!map.has(slot)) map.set(slot, []);
    map.get(slot).push({ ...s, idx, role, num: partNum(s.part) });
  });
  const ordered = MOD_SLOT_ORDER.filter((k) => map.has(k));
  const rest = [...map.keys()].filter((k) => !MOD_SLOT_ORDER.includes(k));
  return [...ordered, ...rest].map((slot) => ({ slot, mods: map.get(slot) }));
}

/* 장착 체크는 이 브라우저에만 저장한다. */
function useEquipChecks(buildId) {
  const key = `wl-build-equip-${buildId}`;
  const [checked, setChecked] = useState(() => new Set());

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      setChecked(new Set(raw ? JSON.parse(raw) : []));
    } catch {
      setChecked(new Set());
    }
  }, [key]);

  const save = (next) => {
    setChecked(next);
    try { window.localStorage.setItem(key, JSON.stringify([...next])); } catch { /* 저장 불가 환경은 무시 */ }
  };
  const toggle = (id) => {
    const next = new Set(checked);
    if (next.has(id)) next.delete(id); else next.add(id);
    save(next);
  };
  const reset = () => save(new Set());

  return { checked, toggle, reset };
}

function ModRow({ mod, done, onToggle }) {
  const typeKey = TYPE_KEY[mod.type] || 'classic';
  const icon = suffixIcon(mod.keyword);
  return (
    <li className={`lo-mod lo-mod--${typeKey}${done ? ' is-done' : ''}`}>
      <button
        type="button"
        className="lo-dia"
        aria-pressed={done}
        aria-label={`${mod.suffix || mod.keyword} ${done ? '장착 체크 해제' : '장착 완료로 체크'}`}
        onClick={onToggle}
      >
        <span className="lo-dia-face" aria-hidden="true" />
        {icon && <img className="lo-dia-icon" src={icon} alt="" width="30" height="30" loading="lazy" decoding="async" />}
        <span className="lo-dia-mark" aria-hidden="true">
          {done ? <Icons.Check /> : !icon && mod.type === '섬광' ? '✦' : null}
        </span>
      </button>
      <div className="lo-mod-name">
        {mod.role && <span className="lo-mod-role">{mod.role}</span>}
        <span>
          {mod.num && <span className="lo-mod-num">{mod.num}</span>}
          {mod.suffix || '미정'}
        </span>
      </div>
      <div className="lo-mod-affix">{mod.keyword}</div>
      {mod.type && <span className="lo-mod-type">{mod.type}</span>}
    </li>
  );
}

export default function BuildDetail({ build, onBack, canEdit, onEdit, onDelete, resolveNick }) {
  const [shareCopied, setShareCopied] = useState(false);
  const { checked, toggle, reset } = useEquipChecks(build.id);

  const modGroups = useMemo(() => groupMods(build.suffixes), [build.suffixes]);
  const allMods = useMemo(() => modGroups.flatMap((g) => g.mods), [modGroups]);
  const doneCount = allMods.filter((m) => checked.has(modId(m))).length;

  const tuning = (build.tuning || []).filter(Boolean);
  const armorOptions = (build.armorOptions || []).filter(Boolean);
  const leather = (build.leather || []).filter((l) => l && l.name);
  const infections = (build.infections || []).filter(Boolean);
  const doping = (build.doping || []).filter(Boolean);
  const affixes = (build.modules || []).filter(Boolean);
  const hasArmor = build.armorSet || armorOptions.length > 0;
  const hasSupply = infections.length > 0 || doping.length > 0;
  const gradeKey = GRADE_KEY[build.grade] || 'none';

  const copyShareLink = () => {
    const url = `${window.location.origin}?page=builds&id=${build.id}`;
    navigator.clipboard?.writeText(url).then(() => {
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    });
  };

  return (
    <div className="lo lo-detail lo-enter">
      <div className="lo-topbar">
        <button type="button" className="lo-back" onClick={onBack}>
          <Icons.ChevronLeft /> 빌드 목록
        </button>
        <button type="button" className="lo-btn" onClick={copyShareLink}>
          {shareCopied ? <Icons.Check /> : <Icons.Share />}
          {shareCopied ? '링크 복사됨' : '링크 복사'}
        </button>
      </div>

      {/* ── 빌드 머리말 ── */}
      <header className={`lo-head lo-grade--${gradeKey}`}>
        {build.image && (
          <div className="lo-head-art">
            <img src={build.image} alt={`${build.mainWeapon} 무기 이미지`} />
          </div>
        )}
        <div className="lo-head-info">
          <h1 className="lo-head-name">{build.name}</h1>
          <div className="lo-tags">
            {build.grade && <span className="lo-tag lo-tag--grade">{build.grade}</span>}
            {build.category && <span className="lo-tag">{build.category}</span>}
            {build.weaponType && <span className="lo-tag">{build.weaponType}</span>}
            {build.tags?.map((t) => <span key={t} className="lo-tag">{t}</span>)}
          </div>
          <p className="lo-head-by">
            {resolveNick(build.discordId, build.author)}
            {build.date && <span className="lo-head-date">{build.date}</span>}
          </p>
        </div>
      </header>

      <div className="lo-body">
        <div className="lo-col">
          {/* ── 장비: 게임 장비 탭 순서 (무기 → 방어구) ── */}
          <section className="lo-panel" aria-labelledby="lo-gear-title">
            <h2 id="lo-gear-title" className="lo-panel-title">장비</h2>

            <div className="lo-block">
              <h3 className="lo-block-title">무기</h3>
              <div className={`lo-weapon lo-grade--${gradeKey}`}>
                <span className="lo-key" aria-hidden="true">1</span>
                <div className="lo-weapon-text">
                  <span className="lo-weapon-role">주무기</span>
                  <span className="lo-weapon-name">{build.mainWeapon}</span>
                </div>
              </div>
              {tuning.length > 0 && (
                <dl className="lo-kv">
                  <dt>튜닝설계도</dt>
                  <dd>
                    {tuning.map((t, i) => <span key={i} className="lo-chip">{t}</span>)}
                  </dd>
                </dl>
              )}
              {build.subWeapon && (
                <div className="lo-weapon">
                  <span className="lo-key" aria-hidden="true">2</span>
                  <div className="lo-weapon-text">
                    <span className="lo-weapon-role">보조무기</span>
                    <span className="lo-weapon-name">{build.subWeapon}</span>
                  </div>
                </div>
              )}
            </div>

            {hasArmor && (
              <div className="lo-block">
                <h3 className="lo-block-title">방어구</h3>
                {build.armorSet && (
                  <dl className="lo-kv">
                    <dt>핵심 방어구</dt>
                    <dd className="lo-kv-strong">{build.armorSet}</dd>
                  </dl>
                )}
                {armorOptions.length > 0 && (
                  <dl className="lo-kv">
                    <dt>세트 조합</dt>
                    <dd>
                      <ul className="lo-lines">
                        {armorOptions.map((o, i) => <li key={i}>{o}</li>)}
                      </ul>
                    </dd>
                  </dl>
                )}
              </div>
            )}

            {leather.length > 0 && (
              <div className="lo-block">
                <h3 className="lo-block-title">가죽</h3>
                <ul className="lo-leather">
                  {leather.map((l, i) => (
                    <li key={i}>
                      <span className="lo-leather-part">{l.part}</span>
                      <span className="lo-leather-name">{l.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {hasSupply && (
            <section className="lo-panel" aria-labelledby="lo-supply-title">
              <h2 id="lo-supply-title" className="lo-panel-title">감염물과 도핑</h2>
              {infections.length > 0 && (
                <div className="lo-block">
                  <h3 className="lo-block-title">감염물</h3>
                  <div className="lo-chips">
                    {infections.map((x, i) => <span key={i} className="lo-chip">{x}</span>)}
                  </div>
                </div>
              )}
              {doping.length > 0 && (
                <div className="lo-block">
                  <h3 className="lo-block-title">도핑</h3>
                  <ul className="lo-lines">
                    {doping.map((d, i) => <li key={i}>{d}</li>)}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>

        {/* ── 모듈: 게임 모듈 탭과 같은 부위 순서 ── */}
        <section className="lo-panel lo-mods" aria-labelledby="lo-mods-title">
          <div className="lo-mods-head">
            <h2 id="lo-mods-title" className="lo-panel-title">모듈</h2>
            {allMods.length > 0 && (
              <div className="lo-progress">
                <span className="lo-progress-count">
                  장착 <strong>{doneCount}</strong> / {allMods.length}
                </span>
                {doneCount > 0 && (
                  <button type="button" className="lo-link" onClick={reset}>체크 지우기</button>
                )}
              </div>
            )}
          </div>
          {allMods.length > 0 && (
            <div
              className="lo-progress-bar"
              role="progressbar"
              aria-label="모듈 장착 진행"
              aria-valuemin={0}
              aria-valuemax={allMods.length}
              aria-valuenow={doneCount}
            >
              <span style={{ transform: `scaleX(${doneCount / allMods.length})` }} />
            </div>
          )}

          {affixes.length > 0 && (
            <div className="lo-affix-row">
              <span className="lo-affix-label">접미사 구성</span>
              <div className="lo-chips">
                {affixes.map((m, i) => {
                  const icon = suffixIcon(m);
                  return (
                    <span key={i} className="lo-chip lo-chip--accent">
                      {icon && <img className="lo-chip-icon" src={icon} alt="" width="14" height="14" loading="lazy" decoding="async" />}
                      {m}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {allMods.length > 0 ? (
            <>
              <div className="lo-board-cols" aria-hidden="true">
                <span>부위</span>
                <span>모듈</span>
                <span>접미사 · 키워드</span>
                <span>유형</span>
              </div>
              <div className="lo-board">
                {modGroups.map(({ slot, mods }) => (
                  <div key={slot} className="lo-slot">
                    <h3 className="lo-slot-name">{slot}</h3>
                    <ul className="lo-slot-mods">
                      {mods.map((m) => (
                        <ModRow
                          key={m.idx}
                          mod={m}
                          done={checked.has(modId(m))}
                          onToggle={() => toggle(modId(m))}
                        />
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="lo-hint">게임에서 모듈을 끼울 때마다 마름모를 눌러 체크하세요. 체크는 이 브라우저에 저장됩니다.</p>
            </>
          ) : (
            <p className="lo-empty-note">이 빌드에는 부위별 모듈이 등록되지 않았습니다.</p>
          )}
        </section>

        {build.notes && (
          <section className="lo-panel lo-notes" aria-labelledby="lo-notes-title">
            <h2 id="lo-notes-title" className="lo-panel-title">메모</h2>
            <p className="lo-notes-body">{build.notes}</p>
          </section>
        )}
      </div>

      {canEdit && (
        <div className="lo-owner">
          <button type="button" className="lo-btn" onClick={onEdit}>
            <Icons.Edit /> 수정
          </button>
          <button type="button" className="lo-btn lo-btn--danger" onClick={onDelete}>
            <Icons.Trash /> 삭제
          </button>
        </div>
      )}
    </div>
  );
}
