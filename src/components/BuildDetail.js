'use client';

import { useMemo, useState } from 'react';
import { Icons } from './Icons';
import { suffixIcon } from '@/data/modIcons';
import { groupMods, modId } from '@/lib/buildMods';
import { patchState } from '@/lib/patch';
import { useEquipChecks } from '@/hooks/useEquip';

const GRADE_KEY = { 전설: 'legend', 영웅: 'epic', 희귀: 'rare' };
const TYPE_KEY = { 섬광: 'shiny', 신판: 'new', 클래식: 'classic' };

/* 패치 기준 안내 문구. 최신 기준이면 null. */
function patchNotice(state) {
  if (state.kind === 'outdated') {
    return `${state.patch} 패치 기준으로 작성된 빌드입니다. 지금은 ${state.current}라서 달라진 부분이 있을 수 있습니다.`;
  }
  if (state.kind === 'old') {
    return `작성한 지 ${state.months}개월이 넘은 빌드입니다. 그사이 패치로 달라진 부분이 있을 수 있습니다.`;
  }
  return null;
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

export default function BuildDetail({ build, onBack, canEdit, onEdit, onDelete, resolveNick, currentPatch }) {
  const [shareCopied, setShareCopied] = useState(false);
  const { checked, toggle, reset, synced } = useEquipChecks(build.id);
  const patch = patchState(build, currentPatch);
  const notice = patchNotice(patch);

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
    const url = `${window.location.origin}/builds/${build.id}`;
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
            {patch.patch && <span className="lo-head-date">{patch.patch} 기준</span>}
          </p>
        </div>
      </header>

      {notice && <p className="lo-notice" role="note">{notice}</p>}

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
              <p className="lo-hint">
                게임에서 모듈을 끼울 때마다 마름모를 눌러 체크하세요.{' '}
                {synced
                  ? '체크는 계정에 저장되어 다른 기기에서도 이어집니다.'
                  : '체크는 이 브라우저에 저장됩니다. 서버 멤버로 로그인하면 계정에 저장됩니다.'}
              </p>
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
