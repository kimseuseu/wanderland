'use client';

import { useState, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { Icons } from './Icons';
import { upload } from '@vercel/blob/client';
import { suffixIcon } from '@/data/modIcons';

const categories = ['총기', '원소', '하이브리드'];
const weaponTypes = ['권총', '산탄총', '기관단총', '돌격소총', '저격소총', '경기관총', '석궁'];
const grades = ['전설', '영웅', '희귀'];
const GRADE_KEY = { 전설: 'legend', 영웅: 'epic', 희귀: 'rare' };
const suffixTypes = ['섬광', '클래식', '신판'];
const TYPE_KEY = { 섬광: 'shiny', 신판: 'new', 클래식: 'classic' };
const tagOptions = ['PvE', 'PvP', '시즌', '뉴비추천', '상위자'];

/* ── 부위 프리셋: 게임 모듈 탭 순서 (무기 → 헬멧 → 상의 → 하의 → 신발 → 장갑 → 마스크) ── */
const SUFFIX_PARTS = [
  { part: '무기', type: '섬광' }, { part: '보조무기', type: '섬광' },
  { part: '헬멧', type: '클래식' }, { part: '상의', type: '클래식' },
  { part: '하의', type: '신판' }, { part: '신발', type: '신판' },
  { part: '장갑', type: '신판' }, { part: '마스크', type: '클래식' },
];
const LEATHER_PARTS = ['머리', '마스크', '상하의', '장갑', '신발'];
const NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
const bp = (part) => part.replace(/[①②③④⑤⑥⑦⑧⑨⑩]$/, '');

/* ── 라벨 + 입력 한 묶음 ── */
function Field({ label, htmlFor, required, error, children }) {
  return (
    <div className="lo-field">
      <label className="lo-label" htmlFor={htmlFor}>
        {label}
        {required && <span className="lo-req">필수</span>}
      </label>
      {children}
      {error && <p className="lo-field-error" role="alert">{error}</p>}
    </div>
  );
}

/* ── 선택 버튼 묶음 (하나 또는 여러 개) ── */
function OptionGroup({ label, options, value, onChange, gradeKeys }) {
  return (
    <div className="lo-field" role="group" aria-label={label}>
      <span className="lo-label">{label}</span>
      <div className="lo-opts">
        {options.map((opt) => {
          const active = Array.isArray(value) ? value.includes(opt) : value === opt;
          const gradeKey = gradeKeys?.[opt];
          return (
            <button
              key={opt}
              type="button"
              className={`lo-opt${active ? ' is-on' : ''}${gradeKey ? ` lo-grade--${gradeKey}` : ''}`}
              aria-pressed={active}
              onClick={() => onChange(opt)}
            >
              {gradeKey && <span className="lo-opt-swatch" aria-hidden="true" />}
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ── 줄을 늘리고 줄일 수 있는 입력 목록 ── */
function ListField({ label, items, onUpdate, onAdd, onRemove, placeholder }) {
  return (
    <div className="lo-field">
      <span className="lo-label">{label}</span>
      <div className="lo-rows">
        {items.map((item, i) => (
          <div key={i} className="lo-row">
            <input
              className="lo-input"
              value={item}
              onChange={(e) => onUpdate(i, e.target.value)}
              placeholder={placeholder}
              aria-label={`${label} ${i + 1}`}
            />
            {items.length > 1 && (
              <button type="button" className="lo-iconbtn lo-iconbtn--danger" onClick={() => onRemove(i)} aria-label={`${label} ${i + 1} 삭제`}>
                <Icons.X />
              </button>
            )}
          </div>
        ))}
      </div>
      <button type="button" className="lo-add" onClick={onAdd}>
        <Icons.Plus /> 줄 추가
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════════
   빌드 작성 폼
   ═══════════════════════════════════════════ */
export default function BuildCreateForm({ onBack, onCreated, initialData, editId, currentPatch }) {
  const { data: session } = useSession();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const [tried, setTried] = useState(false);

  const [form, setForm] = useState(() => {
    if (initialData) {
      return {
        name: initialData.name || '',
        mainWeapon: initialData.mainWeapon || '',
        subWeapon: initialData.subWeapon || '',
        grade: initialData.grade || '전설',
        category: initialData.category || '',
        weaponType: initialData.weaponType || '',
        image: initialData.image || '',
        tuning: initialData.tuning?.length ? initialData.tuning : [''],
        modules: initialData.modules?.length ? initialData.modules : [''],
        infections: initialData.infections?.length ? initialData.infections : [''],
        doping: initialData.doping?.length ? initialData.doping : [''],
        armorSet: initialData.armorSet || '',
        armorOptions: initialData.armorOptions?.length ? initialData.armorOptions : [''],
        suffixes: initialData.suffixes?.length
          ? initialData.suffixes
          : SUFFIX_PARTS.map((d) => ({ part: d.part, suffix: '', keyword: '', type: d.type })),
        leather: initialData.leather?.length
          ? initialData.leather
          : LEATHER_PARTS.map((p) => ({ part: p, name: '' })),
        tags: initialData.tags || [],
        notes: initialData.notes || '',
        patch: initialData.patch || '',
      };
    }
    return {
      name: '', mainWeapon: '', subWeapon: '', grade: '전설',
      category: '', weaponType: '', image: '',
      tuning: [''], modules: [''], infections: [''], doping: [''],
      armorSet: '', armorOptions: [''],
      suffixes: SUFFIX_PARTS.map((d) => ({ part: d.part, suffix: '', keyword: '', type: d.type })),
      leather: LEATHER_PARTS.map((p) => ({ part: p, name: '' })),
      tags: [], notes: '', patch: '',
    };
  });

  /* ── 배열 헬퍼 ── */
  const updateArr = (field, i, val) =>
    setForm((p) => ({ ...p, [field]: p[field].map((v, j) => j === i ? val : v) }));
  const addArr = (field, def = '') =>
    setForm((p) => ({ ...p, [field]: [...p[field], def] }));
  const removeArr = (field, i) =>
    setForm((p) => ({ ...p, [field]: p[field].filter((_, j) => j !== i) }));

  const updateObjArr = (field, i, key, val) =>
    setForm((p) => ({ ...p, [field]: p[field].map((v, j) => j === i ? { ...v, [key]: val } : v) }));
  const removeObjArr = (field, i) =>
    setForm((p) => ({ ...p, [field]: p[field].filter((_, j) => j !== i) }));

  const toggleTag = (tag) =>
    setForm((p) => ({ ...p, tags: p.tags.includes(tag) ? p.tags.filter((t) => t !== tag) : [...p.tags, tag] }));

  const set = (key, val) => setForm((p) => ({ ...p, [key]: val }));

  /* ── 이미지 업로드 ── */
  const uploadImage = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 10 * 1024 * 1024) { setError('이미지는 10MB 이하만 가능합니다.'); return; }
    setUploading(true);
    setError(null);
    try {
      const blob = await upload(`builds/${Date.now()}-${file.name}`, file, {
        access: 'public',
        handleUploadUrl: '/api/upload',
      });
      set('image', blob.url);
    } catch (e) { setError(e.message); }
    finally { setUploading(false); }
  };
  const onDrop = (e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) uploadImage(f); };
  const onPaste = (e) => { const items = e.clipboardData?.items; if (!items) return; for (const item of items) { if (item.type.startsWith('image/')) { e.preventDefault(); uploadImage(item.getAsFile()); return; } } };

  /* ── 부위별 추가/삭제 (자동 넘버링) ── */
  const renumber = (arr, base) => {
    const indices = arr.reduce((a, item, i) => bp(item.part) === base ? [...a, i] : a, []);
    if (indices.length === 1) { arr[indices[0]].part = base; }
    else { indices.forEach((idx, n) => { arr[idx].part = base + NUMS[n]; }); }
  };

  const addSuffixFor = (base) => {
    setForm((p) => {
      const s = [...p.suffixes.map((x) => ({ ...x }))];
      const last = s.reduce((a, x, i) => bp(x.part) === base ? i : a, -1);
      s.splice(last + 1, 0, { part: base, suffix: '', keyword: '', type: SUFFIX_PARTS.find((d) => d.part === base)?.type || '신판' });
      renumber(s, base);
      return { ...p, suffixes: s };
    });
  };
  const removeSuffixAt = (index) => {
    setForm((p) => {
      const base = bp(p.suffixes[index].part);
      const s = p.suffixes.filter((_, i) => i !== index).map((x) => ({ ...x }));
      renumber(s, base);
      return { ...p, suffixes: s };
    });
  };

  const addLeatherFor = (base) => {
    setForm((p) => {
      const l = [...p.leather.map((x) => ({ ...x }))];
      const last = l.reduce((a, x, i) => bp(x.part) === base ? i : a, -1);
      l.splice(last + 1, 0, { part: base, name: '' });
      renumber(l, base);
      return { ...p, leather: l };
    });
  };
  const removeLeatherAt = (index) => {
    setForm((p) => {
      const base = bp(p.leather[index].part);
      const l = p.leather.filter((_, i) => i !== index).map((x) => ({ ...x }));
      renumber(l, base);
      return { ...p, leather: l };
    });
  };

  /* ── 제출 ── */
  const handleSubmit = async () => {
    if (!form.name.trim() || !form.mainWeapon.trim()) {
      setTried(true);
      setError('빌드 이름과 주무기를 입력하세요.');
      document.getElementById(!form.name.trim() ? 'bf-name' : 'bf-main')?.focus();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const body = {
        ...form,
        author: session?.user?.name || '익명',
        tuning: form.tuning.filter((v) => v.trim()),
        modules: form.modules.filter((v) => v.trim()),
        infections: form.infections.filter((v) => v.trim()),
        doping: form.doping.filter((v) => v.trim()),
        armorOptions: form.armorOptions.filter((v) => v.trim()),
        suffixes: form.suffixes.filter((s) => s.part.trim() || s.suffix.trim()),
        leather: form.leather.filter((l) => l.part.trim() || l.name.trim()),
        // 새 빌드는 비워 두면 지금 버전으로 남긴다. 수정할 때는 적힌 값 그대로 둔다.
        patch: form.patch.trim() || (editId ? '' : currentPatch || ''),
      };

      const url = editId ? `/api/builds/${editId}` : '/api/builds';
      const method = editId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || '저장하지 못했습니다. 잠시 뒤 다시 시도하세요.');
      }
      onCreated();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const nameError = tried && !form.name.trim() ? '빌드 이름을 입력하세요.' : null;
  const mainError = tried && !form.mainWeapon.trim() ? '주무기를 입력하세요.' : null;

  return (
    <div className="lo lo-form lo-enter">
      <div className="lo-topbar">
        <button type="button" className="lo-back" onClick={onBack}>
          <Icons.ChevronLeft /> {editId ? '빌드로 돌아가기' : '빌드 목록'}
        </button>
      </div>
      <h1 className="lo-list-title lo-form-title">{editId ? '빌드 수정' : '빌드 작성'}</h1>

      {/* ═══ 기본 정보 ═══ */}
      <section className="lo-panel" aria-labelledby="bf-basic-title">
        <h2 id="bf-basic-title" className="lo-panel-title">기본 정보</h2>
        <div className="lo-form-basic">
          <div>
            <Field label="빌드 이름" htmlFor="bf-name" required error={nameError}>
              <input
                id="bf-name"
                className="lo-input"
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="예: SKS 탐색자 빌드"
                aria-invalid={!!nameError}
              />
            </Field>
            <OptionGroup label="등급" options={grades} value={form.grade} onChange={(g) => set('grade', g)} gradeKeys={GRADE_KEY} />
            <OptionGroup label="대분류" options={categories} value={form.category} onChange={(c) => set('category', c)} />
            <OptionGroup label="무기 종류" options={weaponTypes} value={form.weaponType} onChange={(w) => set('weaponType', w)} />
            <OptionGroup label="태그" options={tagOptions} value={form.tags} onChange={toggleTag} />
            <Field label="기준 패치" htmlFor="bf-patch">
              <div className="lo-patch-row">
                <input
                  id="bf-patch"
                  className="lo-input"
                  inputMode="decimal"
                  value={form.patch}
                  onChange={(e) => set('patch', e.target.value)}
                  placeholder={currentPatch || '예: 3.2.2'}
                  aria-describedby="bf-patch-help"
                />
                {currentPatch && form.patch.trim() !== currentPatch && (editId || form.patch.trim()) && (
                  <button type="button" className="lo-btn" onClick={() => set('patch', currentPatch)}>
                    {currentPatch}로 바꾸기
                  </button>
                )}
              </div>
              <p id="bf-patch-help" className="lo-field-help">
                {editId
                  ? '이 빌드가 어느 게임 버전 기준인지 적습니다. 내용을 지금 버전에 맞게 고쳤다면 함께 바꿔 주세요.'
                  : currentPatch
                    ? `비워 두면 지금 버전(${currentPatch})으로 저장됩니다.`
                    : '이 빌드가 어느 게임 버전 기준인지 적습니다.'}
              </p>
            </Field>
          </div>

          <div className="lo-field">
            <span className="lo-label">무기 이미지</span>
            {form.image ? (
              <div className="lo-upload-preview">
                <img src={form.image} alt="올린 무기 이미지" />
                <button type="button" className="lo-iconbtn lo-iconbtn--danger" onClick={() => set('image', '')} aria-label="이미지 지우기">
                  <Icons.X />
                </button>
              </div>
            ) : (
              <div
                className={`lo-upload${dragOver ? ' is-over' : ''}`}
                role="button"
                tabIndex={0}
                aria-label="무기 이미지 올리기"
                onDrop={onDrop}
                onPaste={onPaste}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef.current?.click(); } }}
              >
                <input ref={fileInputRef} type="file" accept="image/*" hidden
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImage(f); e.target.value = ''; }} />
                {uploading ? (
                  <span>올리는 중...</span>
                ) : (
                  <>
                    <span>눌러서 고르거나 끌어다 놓으세요</span>
                    <span className="lo-upload-hint">PNG, JPG, WebP, 최대 10MB</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ═══ 장비 ═══ */}
      <section className="lo-panel" aria-labelledby="bf-gear-title">
        <h2 id="bf-gear-title" className="lo-panel-title">장비</h2>

        <div className="lo-block">
          <h3 className="lo-block-title">무기</h3>
          <div className="lo-grid-2">
            <Field label="주무기" htmlFor="bf-main" required error={mainError}>
              <input
                id="bf-main"
                className="lo-input"
                value={form.mainWeapon}
                onChange={(e) => set('mainWeapon', e.target.value)}
                placeholder="예: SKS - 탐색자"
                aria-invalid={!!mainError}
              />
            </Field>
            <Field label="보조무기" htmlFor="bf-sub">
              <input
                id="bf-sub"
                className="lo-input"
                value={form.subWeapon}
                onChange={(e) => set('subWeapon', e.target.value)}
                placeholder="예: 리커브석궁"
              />
            </Field>
          </div>
          <ListField label="튜닝설계도" items={form.tuning} onUpdate={(i, v) => updateArr('tuning', i, v)} onAdd={() => addArr('tuning')} onRemove={(i) => removeArr('tuning', i)} placeholder="예: 안크크" />
        </div>

        <div className="lo-block">
          <h3 className="lo-block-title">방어구</h3>
          <Field label="핵심 방어구" htmlFor="bf-armor">
            <input
              id="bf-armor"
              className="lo-input"
              value={form.armorSet}
              onChange={(e) => set('armorSet', e.target.value)}
              placeholder="예: 화이트크래시 상의"
            />
          </Field>
          <ListField label="세트 조합" items={form.armorOptions} onUpdate={(i, v) => updateArr('armorOptions', i, v)} onAdd={() => addArr('armorOptions')} onRemove={(i) => removeArr('armorOptions', i)} placeholder="예: 세이버3 + 어둠2" />
        </div>

        <div className="lo-block">
          <h3 className="lo-block-title">가죽</h3>
          <div className="lo-frows">
            {LEATHER_PARTS.map((baseName) => {
              const indices = form.leather.reduce((acc, l, i) => (bp(l.part) === baseName ? [...acc, i] : acc), []);
              const count = indices.length;
              return (
                <div key={baseName} className="lo-frow">
                  <span className="lo-frow-label">{baseName}</span>
                  <div className="lo-rows">
                    {indices.map((idx, n) => (
                      <div key={idx} className="lo-row">
                        <input
                          className="lo-input"
                          value={form.leather[idx].name}
                          onChange={(e) => updateObjArr('leather', idx, 'name', e.target.value)}
                          placeholder="가죽 이름"
                          aria-label={`${baseName} 가죽${count > 1 ? ` ${n + 1}` : ''}`}
                        />
                        {count > 1 && (
                          <button type="button" className="lo-iconbtn lo-iconbtn--danger" onClick={() => removeLeatherAt(idx)} aria-label={`${baseName} 가죽 ${n + 1} 삭제`}>
                            <Icons.X />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <button type="button" className="lo-iconbtn" onClick={() => addLeatherFor(baseName)} aria-label={`${baseName} 가죽 추가`}>
                    <Icons.Plus />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ 모듈 ═══ */}
      <section className="lo-panel" aria-labelledby="bf-mods-title">
        <h2 id="bf-mods-title" className="lo-panel-title">모듈</h2>

        <ListField label="접미사 구성" items={form.modules} onUpdate={(i, v) => updateArr('modules', i, v)} onAdd={() => addArr('modules')} onRemove={(i) => removeArr('modules', i)} placeholder="예: 달의 징조" />

        <div className="lo-fboard">
          <div className="lo-fboard-cols" aria-hidden="true">
            <span>부위</span>
            <span>모듈</span>
            <span>접미사 · 키워드</span>
            <span>유형</span>
          </div>
          {SUFFIX_PARTS.map(({ part: baseName }) => {
            const indices = form.suffixes.reduce((acc, x, i) => (bp(x.part) === baseName ? [...acc, i] : acc), []);
            const count = indices.length;
            return (
              <div key={baseName} className="lo-fslot">
                <div className="lo-fslot-head">
                  <span className="lo-fslot-name">{baseName}</span>
                  <button type="button" className="lo-iconbtn lo-fslot-add" onClick={() => addSuffixFor(baseName)} aria-label={`${baseName} 모듈 추가`}>
                    <Icons.Plus />
                  </button>
                </div>
                <div className="lo-fslot-rows">
                  {indices.map((idx, n) => {
                    const mod = form.suffixes[idx];
                    const which = count > 1 ? ` ${n + 1}` : '';
                    const icon = suffixIcon(mod.keyword);
                    return (
                      <div key={idx} className={`lo-fmod lo-mod--${TYPE_KEY[mod.type] || 'classic'}`}>
                        <span className="lo-dia lo-dia--static" aria-hidden="true">
                          <span className="lo-dia-face" />
                          {icon && <img className="lo-dia-icon" src={icon} alt="" width="30" height="30" />}
                          <span className="lo-dia-mark">{!icon && mod.type === '섬광' ? '✦' : null}</span>
                        </span>
                        <input
                          className="lo-input lo-fmod-name"
                          value={mod.suffix}
                          onChange={(e) => updateObjArr('suffixes', idx, 'suffix', e.target.value)}
                          placeholder="모듈 이름"
                          aria-label={`${baseName}${which} 모듈 이름`}
                        />
                        <input
                          className="lo-input lo-fmod-affix"
                          value={mod.keyword}
                          onChange={(e) => updateObjArr('suffixes', idx, 'keyword', e.target.value)}
                          placeholder="접미사 · 키워드"
                          aria-label={`${baseName}${which} 접미사 또는 키워드`}
                        />
                        <select
                          className="lo-input lo-select lo-fmod-type"
                          value={mod.type}
                          onChange={(e) => updateObjArr('suffixes', idx, 'type', e.target.value)}
                          aria-label={`${baseName}${which} 모듈 유형`}
                        >
                          {suffixTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                        {count > 1 ? (
                          <button type="button" className="lo-iconbtn lo-iconbtn--danger lo-fmod-x" onClick={() => removeSuffixAt(idx)} aria-label={`${baseName}${which} 모듈 삭제`}>
                            <Icons.X />
                          </button>
                        ) : <span className="lo-fmod-x" />}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ═══ 감염물과 도핑 ═══ */}
      <section className="lo-panel" aria-labelledby="bf-supply-title">
        <h2 id="bf-supply-title" className="lo-panel-title">감염물과 도핑</h2>
        <div className="lo-grid-2">
          <ListField label="감염물" items={form.infections} onUpdate={(i, v) => updateArr('infections', i, v)} onAdd={() => addArr('infections')} onRemove={(i) => removeArr('infections', i)} placeholder="예: 저주인형" />
          <ListField label="도핑" items={form.doping} onUpdate={(i, v) => updateArr('doping', i, v)} onAdd={() => addArr('doping')} onRemove={(i) => removeArr('doping', i)} placeholder="예: 에드, 아드" />
        </div>
      </section>

      {/* ═══ 메모 ═══ */}
      <section className="lo-panel" aria-labelledby="bf-notes-title">
        <h2 id="bf-notes-title" className="lo-panel-title">메모</h2>
        <textarea
          className="lo-input"
          value={form.notes}
          onChange={(e) => set('notes', e.target.value)}
          placeholder="운용법, 주의할 점, 대체 장비 등을 적어 주세요."
          aria-labelledby="bf-notes-title"
        />
      </section>

      {/* ── 저장 ── */}
      <div className="lo-actions">
        {error && <p className="lo-actions-msg" role="alert">{error}</p>}
        <button type="button" className="lo-btn" onClick={onBack}>취소</button>
        <button type="button" className="lo-btn lo-btn--primary" onClick={handleSubmit} disabled={submitting || uploading}>
          {submitting ? '저장 중...' : '빌드 저장'}
        </button>
      </div>
    </div>
  );
}
