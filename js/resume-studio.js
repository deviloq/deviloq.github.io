/* Studio edits are local. Portfolio data is refreshed once per open, never per control. */
const RESUME_SECTIONS = {summary:'Summary',experience:'Experience',education:'Education',skills:'Skills / Tech Stack',projects:'Projects',certificates:'Certificates',labs:'Labs',achievements:'Achievements',github:'GitHub',learning:'Learning'};
const RESUME_SECTIONS_AR = {summary:'الملخص',experience:'الخبرة',education:'التعليم',skills:'المهارات والتقنيات',projects:'المشاريع',certificates:'الشهادات',labs:'المختبرات',achievements:'الإنجازات',github:'GitHub',learning:'التعلم'};
function resumeSectionLabel(key) { return uiText(RESUME_SECTIONS[key] || key,RESUME_SECTIONS_AR[key] || key); }
const RESUME_DEFAULT_ORDER = Object.keys(RESUME_SECTIONS);
/* Page design (phase 2B). Stored in profiles.resume_settings next to the older
   keys, which stay in step for older app versions: layout gather ↔ template
   "modern", ledger/compact ↔ "ats"; spacing tight ↔ density "compact". */
const RESUME_LAYOUTS = ['ledger','gather','compact','academic'];
/* Portfolio sections whose items a resume can choose one by one (phase 3E). The resume
   keeps references ({table,id}) plus optional per-resume text; the text itself comes from
   the portfolio row when the page is drawn. "seen" is the row's updated_at when the owner
   last took its text, for the "changed in your portfolio" note; the server keeps it in the
   owner's copy only. */
const RESUME_IMPORT_TABLES = {projects:'projects',certificates:'certificates',labs:'labs',education:'education_items',achievements:'achievement_badges',learning:'learning_posts'};
const RESUME_IMPORT_FIELDS = {projects:['title','description'],labs:['title','description'],certificates:['name','description'],education:['institution','description'],achievements:['title','description'],learning:['','content']};
const RESUME_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RESUME_SEEN = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}(?::?\d{2})?)?$/;
const RESUME_IMPORT_LIMIT = 200;
const RESUME_TEXT_SIZES = [9,9.5,10,10.5,11,11.5,12];
const RESUME_SPACING = {tight:{lead:1.3,gap:.7},normal:{lead:1.45,gap:1},airy:{lead:1.6,gap:1.3}};
const RESUME_MARGINS = {narrow:12,normal:16,wide:20};
const RESUME_PAPER = {A4:{width:210,height:297,css:'A4'},Letter:{width:215.9,height:279.4,css:'letter'}};
const RESUME_ACCENTS = {ultramarine:'#2b36f5',teal:'#185b60',purple:'#68449a',blue:'#225d8a'};
let resumeSnapshot = null;
let resumeOptions = null;
let resumeOwnerMode = false;
let resumeRequest = 0;
let resumeRevision = 0;
let resumePreviewReady = false;
let resumeJobDescription = '';
let resumeLastPageCount = 0;
let resumeContentPersistenceAvailable = false;
// Several resumes, nothing saved yet: what Discard changes goes back to.
let resumeNewDefaults = null;
// Same cut as the server (resume_clean_text): control characters other than tab and
// line breaks removed, trimmed, then cut, so a saved resume compares equal to its edits.
function cleanResumeText(value,maxLength) {
  // eslint-disable-next-line no-control-regex -- the same characters the server strips
  return String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').trim().slice(0,maxLength);
}
// Unique per table and id (the first one wins), known tables, uuid ids, text limits.
function normalizeResumeImports(value) {
  if (!Array.isArray(value)) return [];
  const tables = Object.values(RESUME_IMPORT_TABLES); const keys = new Set(); const result = [];
  for (const item of value) {
    if (result.length >= RESUME_IMPORT_LIMIT) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const table = typeof item.table === 'string' ? item.table : ''; const id = typeof item.id === 'string' ? item.id.toLowerCase() : '';
    if (!tables.includes(table) || !RESUME_UUID.test(id) || keys.has(`${table}:${id}`)) continue;
    keys.add(`${table}:${id}`);
    const entry = {table,id};
    if (item.hidden === true) entry.hidden = true;
    if (typeof item.seen === 'string' && item.seen.length <= 40 && RESUME_SEEN.test(item.seen)) entry.seen = item.seen;
    const overrides = item.overrides && typeof item.overrides === 'object' ? item.overrides : {};
    const title = typeof overrides.title === 'string' ? cleanResumeText(overrides.title,160) : '';
    const description = typeof overrides.description === 'string' ? cleanResumeText(overrides.description,900) : '';
    if (title || description) entry.overrides = {...(title ? {title} : {}),...(description ? {description} : {})};
    result.push(entry);
  }
  return result;
}
function normalizeResumeSelected(value) {
  return Array.isArray(value) ? [...new Set(value.filter(key => typeof key === 'string' && Object.hasOwn(RESUME_IMPORT_TABLES,key)))] : [];
}
function normalizeResumeExperience(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0,6).map((item,index) => ({
    id: cleanResumeText(item?.id,80) || `experience-${Date.now()}-${index}`,
    role: cleanResumeText(item?.role,160),
    organization: cleanResumeText(item?.organization,160),
    location: cleanResumeText(item?.location,120),
    start: /^\d{4}-\d{2}$/.test(String(item?.start || '')) ? item.start : '',
    end: /^\d{4}-\d{2}$/.test(String(item?.end || '')) ? item.end : '',
    current: item?.current === true,
    highlights: cleanResumeText(item?.highlights,900)
  })).filter(item => item.role || item.organization || item.highlights);
}
function normalizeResumeSettings(value) {
  const input = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const storedOrder = Array.isArray(input.order) ? [...new Set(input.order.filter(key => RESUME_DEFAULT_ORDER.includes(key)))] : [];
  const order = storedOrder.length ? [...storedOrder] : RESUME_DEFAULT_ORDER.slice();
  if (!order.includes('experience')) order.splice(Math.max(1,order.indexOf('summary') + 1),0,'experience');
  RESUME_DEFAULT_ORDER.forEach(key => { if (!order.includes(key)) order.push(key); });
  const defaultIncluded = ['summary','experience','education','skills','projects','certificates'];
  const included = Array.isArray(input.included) ? [...new Set(input.included.filter(key => RESUME_DEFAULT_ORDER.includes(key)))] : defaultIncluded;
  const prioritySkills = Array.isArray(input.prioritySkills)
    ? [...new Set(input.prioritySkills.map(item => cleanResumeText(item,60)).filter(Boolean))].slice(0,40)
    : cleanResumeText(input.prioritySkillsText,900).split(',').map(item => cleanResumeText(item,60)).filter(Boolean).slice(0,40);
  const layout = RESUME_LAYOUTS.includes(input.layout) ? input.layout : input.template === 'modern' ? 'gather' : 'ledger';
  const spacing = RESUME_SPACING[input.spacing] && Object.hasOwn(RESUME_SPACING,input.spacing) ? input.spacing : input.density === 'compact' ? 'tight' : 'normal';
  return {
    public: input.public === true, template: layout === 'gather' ? 'modern' : 'ats', layout,
    photo: input.photo === true, email: input.email === true, github: input.github !== false, linkedin: input.linkedin !== false,
    maxProjects: Math.max(1,Math.min(30,Math.floor(Number(input.maxProjects) || 5))),
    maxCertificates: Math.max(1,Math.min(30,Math.floor(Number(input.maxCertificates) || 5))),
    accent: Object.hasOwn(RESUME_ACCENTS,String(input.accent)) ? input.accent : 'ultramarine',
    density: spacing === 'tight' ? 'compact' : 'comfortable', spacing,
    textSize: RESUME_TEXT_SIZES.includes(Number(input.textSize)) ? Number(input.textSize) : 10.5,
    margins: Object.hasOwn(RESUME_MARGINS,String(input.margins)) ? input.margins : 'normal',
    paper: input.paper === 'Letter' ? 'Letter' : 'A4',
    language: input.language === 'ar' || input.language === 'en' ? input.language : '',
    onePage: input.onePage === true,
    targetRole: cleanResumeText(input.targetRole,120),
    summary: cleanResumeText(input.summary,1200),
    prioritySkills,
    experience: normalizeResumeExperience(input.experience),
    readiness: Math.max(0,Math.min(100,Math.round(Number(input.readiness) || 0))),
    included, order,
    imports: normalizeResumeImports(input.imports),
    selected: normalizeResumeSelected(input.selected)
  };
}
function getResumePreferenceRecord(options) {
  return {
    public:options.public,template:options.template,photo:options.photo,email:options.email,github:options.github,linkedin:options.linkedin,
    maxProjects:options.maxProjects,maxCertificates:options.maxCertificates,accent:options.accent,density:options.density,onePage:options.onePage,
    layout:options.layout,spacing:options.spacing,textSize:options.textSize,margins:options.margins,paper:options.paper,language:options.language,
    included:[...options.included],order:[...options.order],readiness:options.readiness
  };
}
function getResumeDocumentRecord(options,userId) {
  return {user_id:userId,target_role:options.targetRole,summary:options.summary,priority_skills:[...options.prioritySkills],experience:normalizeResumeExperience(options.experience),updated_at:new Date().toISOString()};
}
let resumeSavedSignature = '';
let resumeSaving = false;
/* Local drafts: unsaved studio edits are kept per account in localStorage under
   deviloq:resume-draft:v1:<user id>, read back only for that signed-in owner,
   dropped after 30 days, on save, on discard, and when that account signs out
   or is deleted (after a warning). Other accounts' drafts are never touched. */
const RESUME_DRAFT_PREFIX = 'deviloq:resume-draft:v1:';
const RESUME_DRAFT_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
let resumeDraftTimer = 0;
let resumeDraftStorageFailed = false;
let resumePendingDraft = null;
function resumeDraftKey(userId) { return RESUME_DRAFT_PREFIX + userId; }
function getResumeDraftRecord(options) {
  const record = getResumePreferenceRecord(options);
  delete record.readiness;
  return {...record,targetRole:options.targetRole,summary:options.summary,prioritySkills:[...options.prioritySkills],experience:normalizeResumeExperience(options.experience),
    imports:normalizeResumeImports(options.imports),selected:[...options.selected]};
}
// Every draft of this account (single-resume and per-resume keys): sign-out, account deletion.
function removeResumeDraft(userId) {
  if (!userId) return;
  resumeDraftKeysForUser(userId).forEach(removeResumeDraftKey);
}
function isMultiResumeOwner(owner) { return resumeStore.mode === 'multi' && resumeStore.userId === owner; }
// The key the open resume's draft is written to.
function currentResumeDraftKey(owner) {
  return isMultiResumeOwner(owner) ? resumeDraftKeyV2(owner,resumeStore.active?.id) : resumeDraftKey(owner);
}
function readResumeDraft(userId) {
  const key = resumeDraftKey(userId);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    const valid = draft && typeof draft === 'object' && draft.v === 1 && draft.userId === userId && Number.isFinite(draft.savedAt)
      && Date.now() - draft.savedAt < RESUME_DRAFT_MAX_AGE && draft.options && typeof draft.options === 'object' && !Array.isArray(draft.options);
    if (!valid) { removeResumeDraftKey(key); return null; }
    return {key,version:1,savedAt:draft.savedAt,baseUpdatedAt:typeof draft.baseUpdatedAt === 'string' ? draft.baseUpdatedAt : null,baseRevision:null,options:normalizeResumeSettings(draft.options)};
  } catch { removeResumeDraftKey(key); return null; }
}
function readResumeDraftV2(userId,resumeId) {
  const key = resumeDraftKeyV2(userId,resumeId);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    const valid = draft && typeof draft === 'object' && draft.v === 2 && draft.userId === userId && draft.resumeId === (resumeId || null)
      && Number.isFinite(draft.savedAt) && Date.now() - draft.savedAt < RESUME_DRAFT_MAX_AGE
      && (draft.baseRevision === null || Number.isInteger(draft.baseRevision))
      && draft.options && typeof draft.options === 'object' && !Array.isArray(draft.options);
    if (!valid) { removeResumeDraftKey(key); return null; }
    return {key,version:2,savedAt:draft.savedAt,baseUpdatedAt:null,baseRevision:draft.baseRevision,options:normalizeResumeSettings(draft.options)};
  } catch { removeResumeDraftKey(key); return null; }
}
// Writes now (close, page hide) or removes the draft once edits match the saved resume.
function persistResumeDraft() {
  clearTimeout(resumeDraftTimer); resumeDraftTimer = 0;
  if (!resumeOwnerMode || !resumeSnapshot || !resumeOptions || resumePendingDraft) return;
  const owner = resumeSnapshot.profile.user_id;
  if (!owner || currentUser?.id !== owner) return;
  const key = currentResumeDraftKey(owner);
  if (getResumeSignature(resumeOptions) === resumeSavedSignature) { removeResumeDraftKey(key); resumeDraftStorageFailed = false; return; }
  const record = isMultiResumeOwner(owner)
    ? {v:2,userId:owner,resumeId:resumeStore.active?.id || null,baseRevision:resumeStore.baseRevision,savedAt:Date.now(),options:getResumeDraftRecord(resumeOptions)}
    : {v:1,userId:owner,savedAt:Date.now(),baseUpdatedAt:resumeSnapshot.resumeDocument?.updated_at || null,options:getResumeDraftRecord(resumeOptions)};
  try {
    localStorage.setItem(key,JSON.stringify(record));
    resumeDraftStorageFailed = false;
  } catch { resumeDraftStorageFailed = true; }
  updateResumeSaveState();
}
function scheduleResumeDraft() {
  if (!resumeOwnerMode) return;
  clearTimeout(resumeDraftTimer);
  resumeDraftTimer = setTimeout(persistResumeDraft,500);
}
function hasResumeDraft(userId) {
  return Boolean(userId) && resumeDraftKeysForUser(userId).length > 0;
}
// Called before sign-out: true means go ahead (no draft, or the owner accepts losing it).
function confirmResumeDraftSignOut(userId) {
  if (!hasResumeDraft(userId)) return true;
  return window.confirm(uiText('You have unsaved resume changes kept on this device. Signing out discards them. Sign out anyway?','لديك تغييرات غير محفوظة في سيرتك الذاتية محفوظة على هذا الجهاز. تسجيل الخروج سيحذفها. هل تريد تسجيل الخروج؟'));
}
function isResumeStudioDirty() {
  return Boolean(resumeOwnerMode && resumeOptions && getResumeSignature(resumeOptions) !== resumeSavedSignature);
}
function resumeNoticeButton(label,solid,handler) {
  const button = document.createElement('button');
  button.type = 'button'; button.className = solid ? 'rs-btn rs-btn-solid' : 'rs-btn'; button.textContent = label;
  button.addEventListener('click',handler);
  return button;
}
function renderResumeDraftNotice() {
  const notice = document.getElementById('resumeDraftNotice');
  if (!notice) return;
  notice.replaceChildren();
  const conflict = resumeOwnerMode ? resumeStoreConflict : null;
  notice.hidden = !conflict && !resumePendingDraft;
  if (notice.hidden) return;
  if (conflict) { renderResumeConflictNotice(notice,conflict); return; }
  notice.setAttribute('aria-label',uiText('Unsaved draft','مسودة غير محفوظة'));
  const when = new Intl.DateTimeFormat(document.documentElement.lang === 'ar' ? 'ar-u-nu-latn' : 'en',{dateStyle:'medium',timeStyle:'short'}).format(new Date(resumePendingDraft.savedAt));
  const text = document.createElement('p');
  text.textContent = uiText(`Unsaved changes from ${when} were kept on this device.`,`احتُفظ على هذا الجهاز بتغييرات غير محفوظة من ${when}.`);
  const changed = isMultiResumeOwner(resumeSnapshot?.profile.user_id)
    ? resumePendingDraft.baseRevision !== (resumeStore.active?.revision ?? null)
    : resumePendingDraft.baseUpdatedAt !== (resumeSnapshot?.resumeDocument?.updated_at || null);
  if (changed) text.textContent += ' ' + uiText('Your saved resume has changed since then.','تغيّرت سيرتك المحفوظة منذ ذلك الوقت.');
  const actions = document.createElement('div');
  actions.append(resumeNoticeButton(uiText('Restore draft','استعادة المسودة'),true,restoreResumeDraft),
    resumeNoticeButton(uiText('Discard draft','تجاهل المسودة'),false,discardResumeDraft));
  notice.append(text,actions);
}
/* A save the server refused, or an older app's edit found on open. The owner chooses;
   nothing is overwritten without one of these buttons. */
function renderResumeConflictNotice(notice,conflict) {
  const text = document.createElement('p');
  const actions = document.createElement('div');
  if (conflict.kind === 'legacy') {
    notice.setAttribute('aria-label',uiText('Changed in an older app','تغيير من تطبيق أقدم'));
    text.textContent = uiText('This resume was changed in an older version of the app. Keep both to save that version as a private copy, or use this version to replace it.',
      'تغيّرت هذه السيرة في إصدار أقدم من التطبيق. احتفظ بالنسختين لحفظ تلك النسخة كنسخة خاصة، أو استخدم هذه النسخة لتحلّ محلها.');
    actions.append(resumeNoticeButton(uiText('Keep both','الاحتفاظ بالنسختين'),true,() => resolveResumeConflict('import')),
      resumeNoticeButton(uiText('Use this version','استخدام هذه النسخة'),false,() => resolveResumeConflict('discard')));
  } else if (conflict.kind === 'gone') {
    notice.setAttribute('aria-label',uiText('Resume deleted','السيرة محذوفة'));
    text.textContent = uiText('This resume was deleted on another device. Your changes are still here.','حُذفت هذه السيرة على جهاز آخر. ما زالت تغييراتك هنا.');
    actions.append(resumeNoticeButton(uiText('Save as a new resume','الحفظ كسيرة جديدة'),true,() => resolveResumeConflict('new')));
  } else {
    notice.setAttribute('aria-label',uiText('Saved on another device','حُفظت على جهاز آخر'));
    text.textContent = uiText('This resume was saved on another device after you started editing. Choose what to keep.','حُفظت هذه السيرة على جهاز آخر بعد أن بدأت التعديل. اختر ما تريد الاحتفاظ به.');
    actions.append(resumeNoticeButton(uiText('Keep mine as a copy','حفظ نسختي كنسخة منفصلة'),true,() => resolveResumeConflict('copy')),
      resumeNoticeButton(uiText('Load saved version','تحميل النسخة المحفوظة'),false,() => resolveResumeConflict('load')),
      resumeNoticeButton(uiText('Overwrite saved version','استبدال النسخة المحفوظة'),false,() => resolveResumeConflict('overwrite')));
  }
  notice.append(text,actions);
}
let resumeConflictBusy = false;
async function resolveResumeConflict(choice) {
  const conflict = resumeStoreConflict;
  const owner = resumeStore.userId;
  if (!conflict || resumeConflictBusy || !resumeOwnerMode || !isMultiResumeOwner(owner) || currentUser?.id !== owner) return;
  resumeConflictBusy = true;
  document.querySelectorAll('#resumeDraftNotice button').forEach(button => { button.disabled = true; });
  try {
    if (choice === 'import' || choice === 'discard') {
      await resumeRpc('resolve_legacy_resume_edit',{p_action:choice});
      const store = await loadResumeStore(owner);
      if (!isMultiResumeOwner(owner) || store.mode !== 'multi') return;
      resumeStore.resumes = store.resumes; resumeStore.legacy = store.legacy;
      const row = resumeStore.active && store.resumes.find(item => item.id === resumeStore.active.id);
      const dirty = isResumeStudioDirty();
      if (row) { resumeStore.active = row; if (!dirty) applySavedResumeRow(row); else resumeSavedSignature = getResumeSignature(resumeRowToOptions(row)); }
      resumeStoreConflict = null;
      productStatus('resumeStatus',choice === 'import'
        ? uiText('The older version is saved as a private copy.','حُفظت النسخة الأقدم كنسخة خاصة.')
        : uiText('This version replaces the older one.','حلّت هذه النسخة محل النسخة الأقدم.'),true);
      if (conflict.fromSave && dirty) { renderResumeDraftNotice(); await saveResumeMulti(); return; }
    } else if (choice === 'load') {
      const row = await fetchResumeRow(resumeStore.active.id);
      applySavedResumeRow(row);
      removeResumeDraftKey(currentResumeDraftKey(owner));
      resumeStoreConflict = null;
      resetResumeHistory(); // undo must not bring back what was just given up, over the newer save
      productStatus('resumeStatus',uiText('Loaded the saved version.','حُمّلت النسخة المحفوظة.'),true);
    } else if (choice === 'overwrite') {
      setActiveResume(await fetchResumeRow(resumeStore.active.id));
      resumeStoreConflict = null; renderResumeDraftNotice();
      await saveResumeMulti(); return;
    } else if (choice === 'copy' || choice === 'new') {
      resumeStoreConflict = null; renderResumeDraftNotice();
      if (choice === 'new') { removeResumeDraftKey(currentResumeDraftKey(owner)); resumeStore.resumes = resumeStore.resumes.filter(item => item.id !== resumeStore.active?.id); setActiveResume(null); }
      await saveResumeMulti({asCopy:choice === 'copy'}); return;
    }
    renderResumeDraftNotice(); renderResumeControls(); renderResumePreview(); updateResumeSaveState();
  } catch (error) {
    productStatus('resumeStatus',resumeStoreMessage(error.kind || resumeErrorKind(error)));
    renderResumeDraftNotice();
  } finally { resumeConflictBusy = false; }
}
// After a successful save or load: the store points at the saved row, and the edits are
// replaced by it unless the owner kept typing while the request ran (startSignature).
function applySavedResumeRow(row,startSignature) {
  setActiveResume(row);
  const saved = resumeRowToOptions(row);
  if (startSignature === undefined || getResumeSignature(resumeOptions) === startSignature) {
    resumeOptions = normalizeResumeSettings({...saved,readiness:resumeOptions?.readiness || 0});
  }
  resumeSavedSignature = getResumeSignature(saved);
  if (typeof syncResumeHistory === 'function') syncResumeHistory();
}
function restoreResumeDraft() {
  if (!resumePendingDraft || !resumeOwnerMode || currentUser?.id !== resumeSnapshot?.profile.user_id) return;
  const draft = resumePendingDraft;
  resumeOptions = normalizeResumeSettings({...draft.options,readiness:resumeOptions.readiness});
  // Saving goes against the revision the draft started from, so an older draft reaches
  // the conflict choice. The single-resume draft is offered once, then moves to the new key.
  if (isMultiResumeOwner(resumeSnapshot.profile.user_id)) {
    resumeStore.baseRevision = draft.baseRevision;
    if (draft.version === 1) removeResumeDraftKey(draft.key);
  }
  resumePendingDraft = null;
  // Restoring is not an undo step: one Ctrl+Z must not take the whole draft away again.
  if (typeof resetResumeHistory === 'function') resetResumeHistory();
  renderResumeDraftNotice(); renderResumeControls(); renderResumePreview(); persistResumeDraft();
  productStatus('resumeStatus',uiText('Draft restored. Save to keep it in your account.','تمت استعادة المسودة. احفظها لتبقى في حسابك.'),true);
  document.getElementById('rsEdTitle')?.focus();
}
function discardResumeDraft() {
  if (!resumePendingDraft || !resumeSnapshot) return;
  removeResumeDraftKey(resumePendingDraft.key);
  resumePendingDraft = null;
  renderResumeDraftNotice(); scheduleResumeDraft();
  productStatus('resumeStatus',uiText('Draft discarded.','تم تجاهل المسودة.'),true);
  document.getElementById('rsEdTitle')?.focus();
}
// Close button, Escape and Android Back all ask before leaving unsaved edits.
function confirmResumeStudioClose() {
  if (!isResumeStudioDirty()) return true;
  persistResumeDraft();
  const kept = !resumeDraftStorageFailed && !resumePendingDraft;
  return window.confirm(kept
    ? uiText('You have unsaved changes. Close Resume Studio? They stay as a draft on this device until you save, discard them or sign out.','لديك تغييرات غير محفوظة. هل تريد إغلاق استوديو السيرة الذاتية؟ ستبقى مسودة على هذا الجهاز حتى تحفظها أو تتجاهلها أو تسجّل الخروج.')
    : uiText('You have unsaved changes that this device could not keep. Close Resume Studio and lose them?','لديك تغييرات غير محفوظة لم يتمكن هذا الجهاز من الاحتفاظ بها. هل تريد إغلاق الاستوديو وفقدانها؟'));
}
function getResumeSignature(options) {
  const normalized = normalizeResumeSettings(options);
  const preferences = getResumePreferenceRecord(normalized);
  delete preferences.readiness;
  return JSON.stringify([preferences,normalized.targetRole,normalized.summary,normalized.prioritySkills,normalized.experience,normalized.imports,normalized.selected]);
}
function updateResumeSaveState() {
  const state = document.getElementById('resumeSaveState');
  if (!state) return;
  state.hidden = !resumeOwnerMode || !resumeOptions;
  if (state.hidden) return;
  if (resumeSaving) return;
  const reset = document.getElementById('resumeReset');
  if (!resumeContentPersistenceAvailable || !('resume_settings' in resumeSnapshot.profile)) {
    state.textContent = uiText('Saving unavailable','الحفظ غير متاح');
    state.classList.add('is-dirty'); state.dataset.state = 'unavailable';
    if (reset) reset.hidden = true;
    return;
  }
  const dirty = getResumeSignature(resumeOptions) !== resumeSavedSignature;
  state.textContent = !dirty ? uiText('Saved','تم الحفظ')
    : resumeDraftStorageFailed ? uiText('Unsaved · not kept on this device','غير محفوظ · لا توجد مسودة على الجهاز')
    : uiText('Unsaved changes','تغييرات غير محفوظة');
  state.classList.toggle('is-dirty',dirty);
  state.dataset.state = !dirty ? 'saved' : resumeDraftStorageFailed ? 'unkept' : 'dirty';
  if (reset) reset.hidden = !dirty;
  document.querySelectorAll('[data-rs-save]').forEach(button => button.classList.toggle('is-ready',dirty));
}
function syncResumeButton() {
  const button = document.getElementById('downloadCvButton');
  if (!button) return;
  const owner = requireAccount() && activePortfolioUserId === currentUser.id;
  button.hidden = !owner && !(currentProfile?.is_public === true && normalizeResumeSettings(currentProfile?.resume_settings).public);
  button.classList.toggle('resume-studio-trigger', owner);
  button.replaceChildren();
  if (owner) {
    const saved = normalizeResumeSettings(currentProfile?.resume_settings);
    const icon = document.createElement('span'); icon.className = 'resume-trigger-icon'; icon.setAttribute('aria-hidden','true'); icon.textContent = '▤';
    const copy = document.createElement('span'); copy.className = 'resume-trigger-copy';
    const title = document.createElement('strong'); title.textContent = uiText('Resume Studio','استوديو السيرة الذاتية');
    const detail = document.createElement('small'); detail.textContent = saved.readiness ? `${saved.template === 'ats' ? 'ATS' : uiText('Modern','حديث')} · ${saved.readiness}% ${uiText('ready','جاهز')}` : uiText('Build a tailored resume from your portfolio','أنشئ سيرة ذاتية مخصصة من ملفك');
    const progress = document.createElement('span'); progress.className = 'resume-trigger-progress'; progress.setAttribute('aria-hidden','true');
    const progressBar = document.createElement('i'); progressBar.style.width = `${saved.readiness}%`; progress.append(progressBar); copy.append(title,detail,progress);
    const arrow = document.createElement('span'); arrow.className = 'resume-trigger-arrow'; arrow.setAttribute('aria-hidden','true'); arrow.textContent = '→';
    if (!button.dataset.rsWarm) {
      button.dataset.rsWarm = '1';
      const warm = () => loadResumeWorkspace().catch(() => {});
      button.addEventListener('pointerenter',warm,{once:true}); button.addEventListener('focus',warm,{once:true});
    }
    button.append(icon,copy,arrow); button.setAttribute('aria-label',uiText(`Open Resume Studio. ${saved.readiness || 0}% ready.`,`افتح استوديو السيرة الذاتية. الجاهزية ${saved.readiness || 0}%.`));
  } else {
    button.textContent = uiText('↓ Download Resume','↓ تنزيل السيرة الذاتية'); button.setAttribute('aria-label',uiText('Download Resume','تنزيل السيرة الذاتية'));
  }
}
/* The workspace UI (js/resume-workspace.js + js/resume-tools.js + css/resume-studio.css)
   loads on first open. Drafts, close and sign-out guards stay here, so they work before
   it loads. */
let resumeWorkspaceLoad = null;
function loadResumeWorkspace() {
  if (typeof mountResumeWorkspace === 'function' && typeof bindResumeTools === 'function' && document.querySelector('link[data-resume-studio-css]')?.sheet) return Promise.resolve();
  if (!resumeWorkspaceLoad) {
    resumeWorkspaceLoad = new Promise((resolve,reject) => {
      const css = document.querySelector('link[data-resume-studio-css]') || Object.assign(document.createElement('link'),{rel:'stylesheet',href:'css/resume-studio.css'});
      css.dataset.resumeStudioCss = '1';
      const scripts = ['js/resume-workspace.js','js/resume-tools.js'].map(src => Object.assign(document.createElement('script'),{src,async:true}));
      let pending = 1 + scripts.length;
      const done = () => { if (--pending === 0) resolve(); };
      const fail = () => { resumeWorkspaceLoad = null; css.remove(); scripts.forEach(script => script.remove()); reject(new Error('Resume Studio could not load.')); };
      if (css.sheet) pending--; else { css.addEventListener('load',done,{once:true}); css.addEventListener('error',fail,{once:true}); }
      scripts.forEach(script => { script.addEventListener('load',done,{once:true}); script.addEventListener('error',fail,{once:true}); });
      if (!css.isConnected) document.head.append(css);
      document.head.append(...scripts);
    });
  }
  return resumeWorkspaceLoad;
}
/* Browser Back and Android Back close the studio (asking first if edits are
   unsaved). Opening adds one history entry with the same URL; closing removes it. */
let resumeHistoryEntry = false;
function pushResumeHistory() {
  if (history.state?.deviloqResumeStudio) { resumeHistoryEntry = true; return; }
  try { history.pushState({...(history.state || {}),deviloqResumeStudio:true},''); resumeHistoryEntry = true; } catch { resumeHistoryEntry = false; }
}
async function openPortfolioCv() { return openResumeStudio(); }
async function openResumeStudio() {
  if (!currentProfile?.username || !activePortfolioUserId) return;
  const owner = activePortfolioUserId;
  const editing = requireAccount() && currentUser.id === owner;
  if (!editing && !(currentProfile.is_public === true && normalizeResumeSettings(currentProfile.resume_settings).public)) return;
  const request = ++resumeRequest;
  // Offline, the data requests retry for some seconds before failing: say so at once.
  productStatus('portfolioCvStatus', navigator.onLine === false ? uiText('You appear to be offline. Still trying…','يبدو أنك غير متصل. جارٍ المحاولة…') : uiText('Loading resume data…','جارٍ تحميل بيانات السيرة الذاتية…'));
  document.getElementById('downloadCvButton').disabled = true;
  const workspaceReady = loadResumeWorkspace();
  workspaceReady.catch(() => {});
  try {
    const tables = ['projects','labs','education_items','certificates','achievement_badges','learning_posts'];
    // Owners: their resumes (or single-resume mode). Visitors: the server's public cut.
    const storeRequest = editing ? loadResumeStore(owner) : fetchPublicResume(owner);
    const [profileResult,resumeDocumentResult,storeResult,...results] = await Promise.all([
      supabaseClient.from('profiles').select('*').eq('user_id',owner).single(),
      supabaseClient.from('resume_documents').select('target_role,summary,priority_skills,experience,updated_at').eq('user_id',owner).maybeSingle(),
      storeRequest,
      ...tables.map(table => supabaseClient.from(table).select('*').eq('user_id',owner).order('created_at',{ascending:false}))
    ]);
    if (request !== resumeRequest || activePortfolioUserId !== owner || (editing && currentUser?.id !== owner)) return;
    if (profileResult.error || results.some(result => result.error)) throw new Error('Could not load all resume data. Please try again.');
    const profile = profileResult.data;
    if (!editing && !(profile.is_public === true && normalizeResumeSettings(profile.resume_settings).public)) throw new Error('This owner has disabled public resume access.');
    const byDate = (items,field) => [...items].sort((a,b) => String(b[field] || '').localeCompare(String(a[field] || '')));
    // Sign Storage files up front: the resume document is built synchronously.
    await Promise.all([profile.image_path, ...(results[3].data || []).map(item => item.file_path)].map(requestStorageUrl));
    if (request !== resumeRequest || activePortfolioUserId !== owner) return;
    const resumeDocument = resumeDocumentResult.error ? null : resumeDocumentResult.data;
    const legacyOptions = normalizeResumeSettings({...profile.resume_settings,
      targetRole:resumeDocument?.target_role,summary:resumeDocument?.summary,prioritySkills:resumeDocument?.priority_skills,experience:resumeDocument?.experience});
    let store = {userId:editing ? owner : null,mode:'legacy',resumes:[],legacy:null,active:null,baseRevision:null};
    resumeStoreConflict = null;
    if (editing && storeResult.mode === 'multi') {
      store = storeResult;
      // An older app wrote resume data and this account has no resume yet: nothing can be
      // overwritten, so that data becomes the first resume without asking.
      if (!store.resumes.length && store.legacy?.pending) {
        await resumeRpc('resolve_legacy_resume_edit',{p_action:'import'});
        store = await loadResumeStore(owner);
        if (request !== resumeRequest || currentUser?.id !== owner) return;
        if (store.mode !== 'multi') throw new Error('Resume storage changed while opening. Try again.');
      }
    } else if (!editing && !storeResult.missing) {
      if (!storeResult.row) throw new Error('This owner has disabled public resume access.');
    }
    resumeStore = store;
    if (store.mode === 'multi') {
      setActiveResume(pickActiveResume(store.resumes));
      // A first resume starts private, from the defaults.
      resumeNewDefaults = resumeStore.active ? null : {...legacyOptions,public:false};
      resumeOptions = resumeStore.active ? resumeRowToOptions(resumeStore.active) : normalizeResumeSettings(resumeNewDefaults);
      if (store.legacy?.pending) resumeStoreConflict = {kind:'legacy'};
      resumeContentPersistenceAvailable = true;
    } else if (!editing && storeResult.row) {
      resumeOptions = resumeRowToOptions({...storeResult.row,is_public:true});
      resumeContentPersistenceAvailable = false;
    } else {
      resumeOptions = legacyOptions;
      resumeContentPersistenceAvailable = !resumeDocumentResult.error;
    }
    resumeSnapshot = {profile:structuredClone(profile),resumeDocument:structuredClone(resumeDocument),sections:{
      projects: results[0].data || [], labs: results[1].data || [], education:byDate(results[2].data || [],'graduation_date'),
      certificates:byDate(results[3].data || [],'certificate_date'), achievements:byDate(results[4].data || [],'badge_date'), learning:byDate(results[5].data || [],'post_date')
    }};
    resumeSavedSignature = getResumeSignature(resumeOptions);
    resumeOwnerMode = editing;
    resumeDraftStorageFailed = false;
    resumePendingDraft = null;
    if (editing) {
      let draft;
      if (store.mode === 'multi') {
        draft = readResumeDraftV2(owner,resumeStore.active?.id || null);
        // The single-resume draft belongs to the resume copied from the legacy stores.
        if (!draft && (!resumeStore.active || resumeStore.active.origin === 'legacy')) {
          const old = readResumeDraft(owner);
          if (old) draft = {...old,baseRevision:resumeStore.active ? 1 : null};
        }
      } else draft = readResumeDraft(owner);
      if (draft && getResumeSignature(draft.options) !== resumeSavedSignature) resumePendingDraft = draft;
      else if (draft) removeResumeDraftKey(draft.key);
    }
    await workspaceReady;
    if (request !== resumeRequest || activePortfolioUserId !== owner || (editing && currentUser?.id !== owner)) return;
    mountResumeWorkspace();
    resumeJobDescription = '';
    resumeLastPageCount = 0;
    prepareResumeWorkspace(editing);
    renderResumeDraftNotice();
    productStatus('resumeStatus','');
    renderResumeControls();
    openProductDialog('portfolioCvDialog');
    pushResumeHistory();
    renderResumePreview(true);
    productStatus('portfolioCvStatus','');
  } catch (error) {
    if (request === resumeRequest && typeof mountResumeWorkspace !== 'function') { resumeSnapshot = null; resumeOptions = null; }
    // Resume-store failures (permission, network, server) get a plain message, never the
    // raw server text, and never a fallback to the single-resume data.
    productStatus('portfolioCvStatus', navigator.onLine === false ? uiText(`You are offline. Connect to the internet and try again.${editing ? ' Unsaved drafts stay on this device.' : ''}`,`أنت غير متصل. اتصل بالإنترنت ثم حاول مجددًا.${editing ? ' تبقى المسودات غير المحفوظة على هذا الجهاز.' : ''}`)
      : document.documentElement.lang === 'ar' ? 'تعذّر إعداد السيرة الذاتية. تحقق من الاتصال وحاول مرة أخرى.'
      : error.kind ? 'Could not load your resumes. Check your connection and try again.' : (error.message || 'Could not prepare your resume. Try again.'));
  }
  finally { if (request === resumeRequest) { document.getElementById('downloadCvButton').disabled = false; syncResumeButton(); } }
}
function availableResumeSections() {
  if (!resumeSnapshot) return [];
  const {profile,sections} = resumeSnapshot;
  return RESUME_DEFAULT_ORDER.filter(key => key === 'summary'
    ? Boolean(resumeOptions?.summary || profile.bio?.trim() || profile.description?.trim())
    : key === 'experience' ? Boolean(resumeOptions?.experience?.some(item => item.role || item.organization || item.highlights))
    : key === 'skills' ? Boolean(resumeOptions?.prioritySkills?.length || profile.tech_stack?.length)
    : key === 'github' ? Boolean(getGitHubUsernameForProfile(profile))
    : Boolean(sections[key]?.length));
}
function getResumeReadiness(available) {
  const profile = resumeSnapshot.profile;
  const links = getProfileSocialLinks(profile);
  const checks = [
    [Boolean(profile.display_name?.trim()),10,'Identity','Add your display name'],
    [Boolean(resumeOptions.targetRole),10,'Target role','Add the role you are targeting'],
    [available.includes('summary') && (resumeOptions.summary || profile.bio || '').trim().length >= 40,15,'Summary','Write a focused summary of at least 40 characters'],
    [available.includes('skills') && new Set([...resumeOptions.prioritySkills,...(profile.tech_stack || [])].map(item => String(item).toLocaleLowerCase())).size >= 3,15,'Skills','Add at least three relevant skills'],
    [available.includes('projects'),15,'Projects','Add at least one project'],
    [available.includes('experience') || available.includes('education'),15,'Background','Add education or real experience'],
    [Boolean(links.email || links.github || links.linkedin),10,'Contact','Add a public contact link'],
    [resumeOptions.included.filter(key => available.includes(key)).length >= 3,10,'Structure','Select at least three useful sections']
  ];
  return {score:checks.reduce((sum,[ready,points])=>sum+(ready?points:0),0),missing:checks.filter(([ready])=>!ready).map(([, , ,message])=>message),checks};
}
const RESUME_READINESS_AR = {
  'Identity':'الهوية','Target role':'الدور المستهدف','Summary':'الملخص','Skills':'المهارات','Projects':'المشاريع','Background':'الخلفية','Contact':'التواصل','Structure':'البنية',
  'Add your display name':'أضف اسم العرض','Add the role you are targeting':'أضف الدور الذي تستهدفه','Write a focused summary of at least 40 characters':'اكتب ملخصًا واضحًا من 40 حرفًا على الأقل',
  'Add at least three relevant skills':'أضف ثلاث مهارات ذات صلة على الأقل','Add at least one project':'أضف مشروعًا واحدًا على الأقل','Add education or real experience':'أضف تعليمك أو خبرة عملية حقيقية',
  'Add a public contact link':'أضف وسيلة تواصل عامة','Select at least three useful sections':'اختر ثلاثة أقسام مفيدة على الأقل'
};
function resumeReadinessText(value) { return uiText(value,RESUME_READINESS_AR[value] || value); }
/* Local keyword check, a rough guide only: it cannot predict any ATS.
   - Tokens keep tech punctuation: C#, C++, .NET, Node.js, CI/CD.
   - Arabic is normalised (diacritics, tatweel, alef/ya/ta marbuta/hamza forms,
     Arabic-Indic digits) and a leading ال / وال / لل is dropped on both sides.
   - Terms compare as whole tokens, never as substrings (Java ≠ JavaScript).
   - Terms under three letters count only as written acronyms (UI, QA, AI),
     symbol terms (C#, F#) or Go / R / C; skills and tags are trusted as typed. */
const RESUME_TOKEN_PATTERN = /\.?[\p{L}\p{N}]+(?:[.\-/'’][\p{L}\p{N}]+)*[+#]*/gu;
const RESUME_SHORT_TERMS = new Set(['Go','R','C']);
/* Common spellings of one technology count as the same term (phase 4). Matching stays
   whole-term: "Java" still never matches "JavaScript". */
const RESUME_SYNONYMS = new Map(Object.entries({js:'javascript',ecmascript:'javascript',ts:'typescript',nodejs:'node.js',node:'node.js',k8s:'kubernetes',
  postgres:'postgresql',golang:'go',reactjs:'react','react.js':'react',vuejs:'vue','vue.js':'vue',nextjs:'next.js',py:'python',dotnet:'.net',
  'c-sharp':'c#',csharp:'c#',cpp:'c++',infosec:'cybersecurity',cybersec:'cybersecurity','cyber-security':'cybersecurity',devsecops:'devsecops'}));
// Two-word phrases with a one-word equivalent, in their normalised form (Arabic without ال).
const RESUME_PHRASE_SYNONYMS = new Map([['cyber security','cybersecurity'],['امن سيبراني','cybersecurity'],['امن معلومات','information security'],
  ['information security','information security'],['machine learning','machine learning'],['تعلم اله','machine learning'],['incident response','incident response'],
  ['استجابه حوادث','incident response'],['penetration testing','penetration testing'],['اختبار اختراق','penetration testing'],['data analysis','data analysis'],
  ['تحليل بيانات','data analysis'],['project management','project management'],['اداره مشاريع','project management'],['amazon aws','aws'],['google cloud','gcp']]);
function normalizeResumeTerm(value) {
  return String(value || '').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,'').toLocaleLowerCase()
    .replace(/[إأآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
    .replace(/[\u0660-\u0669]/g,digit => String(digit.charCodeAt(0) - 0x0660)).replace(/[\u06f0-\u06f9]/g,digit => String(digit.charCodeAt(0) - 0x06f0));
}
function canonicalResumeTerm(raw,trusted = false) {
  if (/^[\p{N}.+#]+$/u.test(raw)) return '';
  let term = normalizeResumeTerm(raw);
  if (/^[\u0600-\u06ff]/.test(term)) {
    if (term.length > 5 && /^(وال|بال|كال|فال)/.test(term)) term = term.slice(3);
    else if (term.length > 4 && /^(ال|لل)/.test(term)) term = term.slice(2);
  }
  const core = term.replace(/[^\p{L}\p{N}]/gu,'');
  if (!core) return '';
  const same = value => RESUME_SYNONYMS.get(value) || value;
  if (trusted || core.length >= 3) return same(term);
  if (/[+#]/.test(raw) && /\p{L}/u.test(raw)) return same(term);
  if (/^[A-Z][A-Z0-9]$|^[0-9][A-Z]$/.test(raw) || RESUME_SHORT_TERMS.has(raw)) return same(term);
  return '';
}
function resumeTerms(value,{parts = false,trusted = false} = {}) {
  // "وSplunk": Arabic text often joins a conjunction to a Latin term; split scripts first.
  const text = String(value || '').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,'')
    .replace(/([\u0600-\u06ff])(?=[A-Za-z0-9.])/g,'$1 ').replace(/([A-Za-z0-9+#])(?=[\u0600-\u06ff])/g,'$1 ');
  const terms = [];
  const add = raw => { const term = canonicalResumeTerm(raw,trusted); if (term) terms.push({term,label:raw}); };
  for (const [token] of text.matchAll(RESUME_TOKEN_PATTERN)) {
    add(token);
    if (parts && /[-/]/.test(token)) token.split(/[-/]/).filter(Boolean).forEach(add);
  }
  return terms;
}
function resumeWords(value) { return resumeTerms(value).map(item => item.term); }
const RESUME_STOP_WORDS = new Set(['with','this','that','from','your','will','have','into','using','work','team','role','about','their','they','them','what','when','where','which','also','must','plus','years','year','and','the','for','you','our','are',
  'all','can','has','not','who','etc','such','well','able','ability','strong','skills','experience','knowledge','including','within','across','required','preferred','requirements','responsibilities','candidate','position','job','company','other','more','based','looking','join','help','both','each','any','new',
  'على','إلى','الى','التي','الذي','الذين','هذه','هذا','ذلك','تلك','ضمن','مع','عن','من','في','أو','كما','لدى','حيث','بين','عند','كل','بعض','غير','قبل','بعد','خلال','حول','أكثر','أيضا','يجب','يكون','تكون','وظيفة','الوظيفة','خبرة','الخبرة','سنوات','سنة','العمل','فريق','الفريق','المرشح','القدرة','مهارات','المهارات','معرفة','جيدة','قوية']
  .map(word => canonicalResumeTerm(word,true)));
function getResumeCorpus() {
  if (!resumeSnapshot || !resumeOptions) return '';
  const {profile,sections} = resumeSnapshot;
  return [profile.display_name,resumeOptions.targetRole,resumeOptions.summary || profile.bio,resumeOptions.prioritySkills.join(' '),...(profile.tech_stack || []),
    ...resumeOptions.experience.flatMap(item => [item.role,item.organization,item.highlights]),
    ...sections.projects.flatMap(item => [item.title,item.description,(item.tags || []).join(' ')]),
    ...sections.education.flatMap(item => [item.degree,item.field_of_study,item.institution])].join(' ');
}
// Consecutive term pairs (no stop word in them), as "a b", with a phrase's one-word
// equivalent when there is one.
function resumePhrases(terms) {
  const phrases = [];
  for (let index = 0; index + 1 < terms.length; index++) {
    const [a,b] = [terms[index],terms[index + 1]];
    if (RESUME_STOP_WORDS.has(a.term) || RESUME_STOP_WORDS.has(b.term)) continue;
    const pair = `${a.term} ${b.term}`;
    phrases.push({term:RESUME_PHRASE_SYNONYMS.get(pair) || pair,label:`${a.label} ${b.label}`});
  }
  return phrases;
}
// Skills and tags are explicit entries, so "ui" or "go" typed there still counts.
function getResumeTermSet() {
  const {profile,sections} = resumeSnapshot;
  const trusted = [...resumeOptions.prioritySkills,...(profile.tech_stack || []),...sections.projects.flatMap(item => item.tags || [])].filter(item => typeof item === 'string');
  const corpus = resumeTerms(getResumeCorpus(),{parts:true});
  return new Set([...corpus,...trusted.flatMap(item => resumeTerms(item,{parts:true,trusted:true})),
    ...resumePhrases(corpus),...trusted.flatMap(item => resumePhrases(resumeTerms(item,{trusted:true})))].map(item => item.term));
}
// Top 24 job-description terms (by frequency), split into found / not found.
function compareResumeKeywords(description) {
  const counts = new Map(); const labels = new Map();
  resumeTerms(description).forEach(({term,label}) => {
    if (RESUME_STOP_WORDS.has(term)) return;
    counts.set(term,(counts.get(term) || 0) + 1);
    if (!labels.has(term)) labels.set(term,label);
  });
  const keywords = [...counts].sort((a,b) => b[1] - a[1] || b[0].length - a[0].length).slice(0,24).map(([term]) => term);
  const corpus = getResumeTermSet();
  // An attached "و" (and) is tried both ways, only against terms that really occur.
  const found = term => corpus.has(term) || (/^و[\u0600-\u06ff]{3,}$/.test(term) && corpus.has(term.slice(1))) || corpus.has('و' + term);
  const matched = keywords.filter(found).map(term => labels.get(term));
  const missing = keywords.filter(term => !found(term)).map(term => labels.get(term));
  // Phrases: written at least twice, or a known phrase ("incident response", الأمن السيبراني).
  const phraseCounts = new Map(); const phraseLabels = new Map();
  resumePhrases(resumeTerms(description)).forEach(({term,label}) => {
    phraseCounts.set(term,(phraseCounts.get(term) || 0) + 1);
    if (!phraseLabels.has(term)) phraseLabels.set(term,label);
  });
  const known = new Set(RESUME_PHRASE_SYNONYMS.values());
  const phrases = [...phraseCounts].filter(([term,count]) => count >= 2 || known.has(term)).sort((a,b) => b[1] - a[1]).slice(0,8).map(([term]) => term);
  const phraseResult = {matched:phrases.filter(term => corpus.has(term)).map(term => phraseLabels.get(term)),missing:phrases.filter(term => !corpus.has(term)).map(term => phraseLabels.get(term))};
  const total = keywords.length + phrases.length;
  return {matched,missing,phrases:phraseResult,percent:total ? Math.round((matched.length + phraseResult.matched.length) / total * 100) : 0};
}
// Projects whose own title, description or tags use the job's terms, most relevant first.
function resumeProjectRelevance(description) {
  const wanted = new Set(resumeTerms(description).map(item => item.term).filter(term => !RESUME_STOP_WORDS.has(term)));
  const picked = resumeChosenItems(resumeSnapshot,resumeOptions).projects; // undefined: newest show automatically
  const chosen = picked && new Set(picked.map(item => item.id));
  const on = resumeOptions.included.includes('projects');
  return (resumeSnapshot.sections.projects || []).map((item,index) => {
    const own = new Set([...resumeTerms([item.title,item.description].join(' '),{parts:true}),...(item.tags || []).flatMap(tag => resumeTerms(tag,{parts:true,trusted:true}))].map(entry => entry.term));
    return {title:item.title,shown:on && (chosen ? chosen.has(item.id) : index < resumeOptions.maxProjects),score:[...own].filter(term => wanted.has(term)).length};
  }).filter(item => item.score && item.title).sort((a,b) => b.score - a.score).slice(0,5);
}
function analyzeResumeForJob() {
  if (!resumeOwnerMode || !resumeOptions) return;
  const input = document.getElementById('resumeJobDescription');
  const host = document.getElementById('resumeKeywordResults');
  resumeJobDescription = cleanResumeText(input.value,8000);
  host.replaceChildren();
  if (resumeJobDescription.length < 80) { const note = document.createElement('p'); note.textContent = uiText('Paste a fuller job description to get a useful comparison.','الصق وصفًا وظيفيًا أطول للحصول على مقارنة مفيدة.'); host.append(note); return; }
  const {matched,missing,phrases,percent} = compareResumeKeywords(resumeJobDescription);
  const heading = document.createElement('div'); heading.className = 'resume-keyword-score'; const strong = document.createElement('strong'); strong.textContent = `${percent}%`; const copy = document.createElement('span'); copy.textContent = uiText('keyword match','تطابق الكلمات المفتاحية'); heading.append(strong,copy); host.append(heading);
  const addGroup = (title,words,className) => { const group = document.createElement('div'); group.className = `resume-keyword-group ${className}`; const h4 = document.createElement('h4'); h4.textContent = title; const chips = document.createElement('div'); words.slice(0,12).forEach(word => { const chip = document.createElement('span'); chip.textContent = word; chips.append(chip); }); if (!words.length) { const empty = document.createElement('p'); empty.textContent = uiText('None','لا يوجد'); chips.append(empty); } group.append(h4,chips); host.append(group); };
  addGroup(uiText('Matched','متطابقة'),matched,'matched'); addGroup(uiText('Review for relevance','راجع مدى الصلة'),missing,'missing');
  if (phrases.matched.length || phrases.missing.length) {
    addGroup(uiText('Phrases on your resume','عبارات في سيرتك'),phrases.matched,'matched');
    addGroup(uiText('Phrases to review','عبارات للمراجعة'),phrases.missing,'missing');
  }
  const projects = resumeProjectRelevance(resumeJobDescription);
  if (projects.length) addGroup(uiText('Your projects that mention these terms','مشاريعك التي تذكر هذه الكلمات'),
    projects.map(item => item.shown ? item.title : uiText(`${item.title} (not on the resume)`,`${item.title} (ليس في السيرة)`)),'matched');
  const note = document.createElement('p'); note.textContent = uiText('Use missing terms only when they truthfully describe your skills or experience. This local check does not guarantee ATS ranking.','استخدم الكلمات الناقصة فقط إذا كانت تصف مهاراتك أو خبراتك بصدق. هذا الفحص المحلي لا يضمن ترتيبًا محددًا.'); host.append(note);
}
function resetResumePreferences() {
  if (!resumeOwnerMode || !resumeSnapshot) return;
  const document = resumeSnapshot.resumeDocument;
  // Several resumes: back to the open resume as saved (or a new resume's defaults), never
  // to the older single-resume copy, which may hold a different resume.
  if (isMultiResumeOwner(resumeSnapshot.profile.user_id)) resumeOptions = resumeStore.active ? resumeRowToOptions(resumeStore.active) : normalizeResumeSettings(resumeNewDefaults || {});
  else resumeOptions = normalizeResumeSettings({...resumeSnapshot.profile.resume_settings,
    targetRole:document?.target_role,summary:document?.summary,prioritySkills:document?.priority_skills,experience:document?.experience});
  renderResumeControls(); renderResumePreview(); updateResumeSaveState();
  productStatus('resumeStatus',uiText('Changes discarded. This is your saved resume.','تم تجاهل التغييرات. هذه سيرتك المحفوظة.'),true);
}
const RESUME_DOC_LABELS = {
  en:{experience:'Experience',learning:'Learning',github:'GitHub',present:'Present',resume:'Resume'},
  ar:{experience:'الخبرة',learning:'التعلم',github:'GitHub',present:'حتى الآن',resume:'السيرة الذاتية'}
};
/* IBM Plex Sans Arabic (SIL OFL, vendored in assets/fonts) has Arabic and Latin
   subsets, so both scripts print with one local family on every platform. */
const RESUME_FONT_RANGES = {
  arabic:'U+0600-06FF,U+0750-077F,U+0870-08FF,U+200C-200E,U+2010-2011,U+FB50-FDFF,U+FE70-FEFC',
  latin:'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
};
const RESUME_FONT_FACES = [400,700].flatMap(weight => ['arabic','latin'].map(subset => ({weight,subset})));
function resumeFontURL(face) {
  return new URL(`assets/fonts/ibm-plex-sans-arabic-${face.subset}-${face.weight}-normal.woff2`,document.baseURI).href;
}
function resumeFontFaceCSS() {
  return RESUME_FONT_FACES.map(face => `@font-face{font-family:"Deviloq Resume";font-style:normal;font-weight:${face.weight};font-display:block;src:url("${resumeFontURL(face)}") format("woff2");unicode-range:${RESUME_FONT_RANGES[face.subset]}}`).join('');
}
/* The resume language follows its content, not the interface: Arabic letters
   outnumbering Latin ones in the role, summary and experience make it Arabic. */
function getResumeLocale(snapshot,options) {
  const sample = [options.targetRole,options.summary || snapshot.profile.bio || snapshot.profile.description,
    ...options.experience.flatMap(item => [item.role,item.highlights])].join(' ');
  const arabic = (sample.match(/[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/g) || []).length;
  const latin = (sample.match(/[a-z]/gi) || []).length;
  if (arabic !== latin) return arabic > latin ? 'ar' : 'en';
  return document.documentElement.lang === 'ar' ? 'ar' : 'en';
}
function formatResumeDate(value,locale,withDay = false) {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(value || ''));
  if (!match) return '';
  const date = new Date(Date.UTC(Number(match[1]),Number(match[2]) - 1,Number(match[3] || 1)));
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(cvDateLocale(locale),{...(withDay ? {day:'numeric'} : {}),month:'short',year:'numeric',timeZone:'UTC'}).format(date);
}
// Block elements follow the page direction; the text inside is an isolated
// dir="auto" run, so English inside an Arabic resume (and the reverse) keeps its order.
function resumeTextElement(doc,tag,value,className = '') {
  const element = doc.createElement(tag);
  if (className) element.className = className;
  const run = doc.createElement('span'); run.dir = 'auto'; run.textContent = value; element.append(run);
  return element;
}
// The resume language is the owner's explicit choice; older settings without one
// fall back to the content-based guess above.
function getResumeDocumentLocale(snapshot,options) { return options.language || getResumeLocale(snapshot,options); }
// For each section in "choose items" mode: its visible imports, in the resume's order, as
// portfolio rows with this resume's text applied. Imports whose row is not in this
// portfolio (deleted, or never the owner's) are skipped, so they can never print.
function resumeChosenItems(snapshot,options) {
  const result = {};
  normalizeResumeSelected(options.selected).forEach(key => {
    const table = RESUME_IMPORT_TABLES[key]; const [titleField,textField] = RESUME_IMPORT_FIELDS[key];
    const rows = new Map((snapshot.sections[key] || []).map(row => [String(row.id).toLowerCase(),row]));
    result[key] = normalizeResumeImports(options.imports).filter(item => item.table === table && !item.hidden).map(item => {
      const row = rows.get(item.id);
      if (!row) return null;
      const copy = {...row};
      if (titleField && item.overrides?.title) copy[titleField] = item.overrides.title;
      if (textField && item.overrides?.description) copy[textField] = item.overrides.description;
      return copy;
    }).filter(Boolean);
  });
  return result;
}
// The portfolio items this resume prints, per section, after its choices and limits.
// Also used by the plain-text and JSON exports, so they match the page.
function resumeDocumentSections(snapshot,options) {
  const onePageLimit = (value,max) => options.onePage ? cleanResumeText(value,max) : value;
  const copyEntry = (item,max) => ({...item,description:onePageLimit(item.description,max)});
  // Chosen items (phase 3E) replace "newest first" for their section; counts then follow
  // the owner's choice, except the one-page caps.
  const chosen = resumeChosenItems(snapshot,options);
  const pick = (key,count) => chosen[key] ? chosen[key].slice(0,options.onePage ? Math.min(count,chosen[key].length) : chosen[key].length) : null;
  return {...snapshot.sections,
    projects:(pick('projects',3) || snapshot.sections.projects.slice(0,options.onePage ? Math.min(3,options.maxProjects) : options.maxProjects)).map(item => copyEntry(item,260)),
    certificates:(pick('certificates',3) || snapshot.sections.certificates.slice(0,options.onePage ? Math.min(3,options.maxCertificates) : options.maxCertificates)).map(item => copyEntry(item,180)),
    labs:(pick('labs',2) || snapshot.sections.labs.slice(0,options.onePage ? 2 : snapshot.sections.labs.length)).map(item => copyEntry(item,220)),
    learning:pick('learning',2) || snapshot.sections.learning.slice(0,options.onePage ? 2 : snapshot.sections.learning.length),
    education:pick('education',99) || snapshot.sections.education,
    achievements:pick('achievements',99) || snapshot.sections.achievements
  };
}
function buildResumeStudioDocument(snapshot, options) {
  // Reuse the original CV data mapping, escaping, dates, public-contact helpers.
  const locale = getResumeDocumentLocale(snapshot,options);
  const labels = RESUME_DOC_LABELS[locale];
  const profile = structuredClone(snapshot.profile);
  profile.social_links = {...profile.social_links};
  const resumeSummary = options.onePage ? cleanResumeText(options.summary || profile.bio || profile.description,600) : options.summary;
  if (resumeSummary) { profile.bio = resumeSummary; profile.description = resumeSummary; }
  const portfolioSkills = Array.isArray(profile.tech_stack) ? profile.tech_stack.filter(item => typeof item === 'string' && item.trim()) : [];
  const priorityLookup = new Set(options.prioritySkills.map(item => item.toLocaleLowerCase()));
  profile.tech_stack = [...options.prioritySkills,...portfolioSkills.filter(item => !priorityLookup.has(item.toLocaleLowerCase()))];
  if (!options.email) { profile.public_email = null; delete profile.social_links.email; }
  if (!options.github) { profile.github_url = null; delete profile.social_links.github; }
  if (!options.linkedin) { profile.linkedin_url = null; delete profile.social_links.linkedin; }
  const onePageLimit = (value,max) => options.onePage ? cleanResumeText(value,max) : value;
  const sections = resumeDocumentSections(snapshot,options);
  const doc = new DOMParser().parseFromString(buildPortfolioCvDocument(profile,sections,{locale}),'text/html');
  doc.title = (profile.display_name || profile.username) + ' — ' + labels.resume;
  const main = doc.querySelector('main');
  const mapped = new Map([...main.children].map(section => [section.dataset.section,section]));
  function extraSection(key,rows) {
    if (!rows.length) return;
    const section = doc.createElement('section'); section.dataset.section = key;
    const h2 = doc.createElement('h2'); h2.textContent = labels[key]; section.append(h2,...rows); mapped.set(key,section);
  }
  extraSection('learning',sections.learning.map(item => {
    const article = doc.createElement('article');
    article.append(resumeTextElement(doc,'h3',formatResumeDate(item.post_date,locale,true)),resumeTextElement(doc,'p',item.content || ''));
    return article;
  }));
  extraSection('experience',options.experience.map((item,index) => ({item,index})).filter(({item}) => item.role || item.organization || item.highlights).slice(0,options.onePage ? 3 : 6).map(({item,index}) => {
    const article = doc.createElement('article'); article.dataset.rsEntry = String(index);
    article.append(resumeTextElement(doc,'h3',[item.role,item.organization].filter(Boolean).join(' — ') || labels.experience));
    const period = [formatResumeDate(item.start,locale),item.current ? labels.present : formatResumeDate(item.end,locale)].filter(Boolean).join(' – ');
    const metaText = [item.location,period].filter(Boolean).join(' · ');
    if (metaText) article.append(resumeTextElement(doc,'p',metaText,'meta'));
    // data-rs-line ties a printed line to its editor line, for the studio's check marks.
    const highlights = onePageLimit(item.highlights,520).split(/\r?\n/).map((line,lineIndex) => ({text:line.replace(/^[•\-*]\s*/, '').trim(),lineIndex})).filter(line => line.text);
    if (highlights.length) {
      const ul = doc.createElement('ul');
      highlights.forEach(line => { const li = resumeTextElement(doc,'li',line.text); li.dataset.rsLine = `${index}:${line.lineIndex}`; ul.append(li); });
      article.append(ul);
    }
    return article;
  }));
  const github = getGitHubUsernameForProfile(snapshot.profile);
  if (github) {
    const p = doc.createElement('p'); const a = doc.createElement('a'); a.dir = 'auto'; a.href = 'https://github.com/' + encodeURIComponent(github); a.textContent = a.href; p.append(a);
    extraSection('github',[p]);
  }
  main.replaceChildren(...options.order.filter(key => options.included.includes(key) && mapped.has(key)).map(key => mapped.get(key)));
  // Data attributes only (never printed): which studio section each block belongs to.
  doc.querySelector('header')?.setAttribute('data-rs-key','header');
  main.querySelectorAll(':scope > section').forEach(section => [...section.children].forEach(child => { child.dataset.rsKey = section.dataset.section; }));
  if (options.targetRole) {
    let specialty = doc.querySelector('header .specialty');
    if (!specialty) { specialty = doc.createElement('p'); specialty.className = 'specialty'; doc.querySelector('header h1')?.after(specialty); }
    const run = doc.createElement('span'); run.dir = 'auto'; run.textContent = options.targetRole; specialty.replaceChildren(run);
  }
  if (options.photo && profile.image_path) {
    const image = doc.createElement('img'); image.src = getProfileImageURL(profile.image_path); image.alt = ''; image.className = 'resume-photo'; doc.querySelector('header').prepend(image);
  }
  doc.documentElement.dataset.layout = options.layout;
  // The studio's styles replace the plain CV styles of buildPortfolioCvDocument.
  doc.querySelectorAll('head style').forEach(element => element.remove());
  const style = doc.createElement('style');
  style.textContent = resumeDocumentCSS(options);
  doc.head.append(style);
  return '<!DOCTYPE html>' + doc.documentElement.outerHTML;
}
/* Printed page styles. One base, four templates (all single column, real text):
   Ledger black rules for portals, Gather an accent and a saffron dot, Compact a
   dense header with dates beside titles, Academic a centred header, headings between
   two hairlines and details set against the margin. Fit to one page tightens the owner's
   choices within readable limits (9 pt, tight spacing, 10 mm margins). */
function resumeDocumentCSS(options) {
  const paper = RESUME_PAPER[options.paper] || RESUME_PAPER.A4;
  const one = options.onePage;
  const size = one ? Math.min(options.textSize,9) : options.textSize;
  const spacing = RESUME_SPACING[one ? 'tight' : options.spacing] || RESUME_SPACING.normal;
  const margin = one ? 10 : RESUME_MARGINS[options.margins] || RESUME_MARGINS.normal;
  const layout = RESUME_LAYOUTS.includes(options.layout) ? options.layout : 'ledger';
  const accent = layout === 'gather' ? RESUME_ACCENTS[options.accent] || RESUME_ACCENTS.ultramarine : '#111111';
  const font = '"Deviloq Resume",Arial,Tahoma,sans-serif';
  const base = `${resumeFontFaceCSS()}@page{size:${paper.css};margin:0}`
    + `:root{--size:${size}pt;--lead:${spacing.lead};--gap:${spacing.gap};--margin:${margin}mm;--accent:${accent};--ink:#15182b;--muted:#4c5368;--rule:#d0d4e0}`
    + `*{box-sizing:border-box}html{background:transparent}body{margin:0;padding:0;width:${paper.width}mm;max-width:none;font:400 var(--size)/var(--lead) ${font};color:var(--ink);background:transparent;overflow-wrap:anywhere}`
    + 'h1,h2,h3,p,ul{margin:0}a{color:var(--accent);text-decoration:none}'
    + 'header{margin:0 0 calc(2.5mm*var(--gap));padding:0 0 calc(4mm*var(--gap));border-bottom:1px solid var(--rule)}'
    + 'h1{font-size:2.3em;line-height:1.12;font-weight:700;color:var(--ink)}.specialty{margin-top:.25em;font-size:1.15em;color:var(--muted)}'
    + '.contacts{display:flex;flex-wrap:wrap;gap:.3em 1.3em;margin-top:.8em;font-size:.88em}.contacts>*{max-width:100%}'
    + 'h2{margin:calc(4.5mm*var(--gap)) 0 calc(2mm*var(--gap));font-size:1em;font-weight:700;color:var(--accent);letter-spacing:.01em;text-transform:none;break-after:avoid}header{break-inside:avoid}article>h3+p{break-before:avoid}'
    + 'h3{font-size:1em;font-weight:700;color:var(--ink)}.meta{margin-top:.1em;font-size:.9em;color:var(--muted)}'
    + 'article{margin-bottom:calc(3mm*var(--gap))}article p,article ul{margin-top:.25em}.item-link{font-size:.9em}'
    + 'p{white-space:pre-line;orphans:3;widows:3}ul{padding-inline-start:1.2em}li{margin-bottom:.15em}li.resume-continued{list-style:none}'
    + '.skills{line-height:calc(var(--lead) + .2)}footer{margin-top:calc(5mm*var(--gap));padding-top:2mm;border-top:1px solid var(--rule);font-size:.8em;color:var(--muted)}'
    + 'html[lang=ar] :is(h1,h2,h3){letter-spacing:0}'
    + `.resume-page{width:${paper.width}mm;height:${paper.height}mm;padding:var(--margin);background:#fff;margin:0 0 20px;box-shadow:0 1px 2px rgb(10 14 40/14%),0 18px 44px -22px rgb(10 14 40/55%);break-after:page;page-break-after:always;overflow:visible}`
    + '.resume-page:last-child{break-after:auto;page-break-after:auto;margin-bottom:0}.resume-page h2{break-after:avoid}.resume-page article{break-inside:avoid}'
    + '.resume-photo{width:22mm;height:22mm;object-fit:cover;float:right;margin:0 0 3mm 5mm;border-radius:2px}html[dir=rtl] .resume-photo{float:left;margin:0 5mm 3mm 0}';
  const templates = {
    ledger:'header{border-bottom:2px solid #111}h2{padding-bottom:.25em;border-bottom:1px solid var(--rule);font-size:.92em;text-transform:uppercase;letter-spacing:.06em}a{color:#111}',
    gather:'header{margin:calc(-1*var(--margin)) calc(-1*var(--margin)) calc(1mm*var(--gap));padding:var(--margin) var(--margin) calc(5mm*var(--gap));border-bottom:0;background:#f2f3fe;background:color-mix(in srgb,var(--accent) 7%,#fff)}'
      + 'h1{font-size:2.55em}.specialty{color:var(--accent);font-weight:700}h1::after{content:"";display:inline-block;width:.2em;height:.2em;margin-inline-start:.1em;border-radius:50%;background:#ffb21e}'
      + 'h2{display:flex;align-items:center;gap:.6em}h2::after{content:"";flex:1;height:1px;background:var(--rule)}',
    compact:'header{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:1em;padding-bottom:calc(3mm*var(--gap))}h1{font-size:1.85em}.specialty{flex:1;margin:0}'
      + '.contacts{flex-basis:100%;margin-top:.45em}.resume-photo{order:-1;float:none;width:15mm;height:15mm;margin:0;align-self:center}html[dir=rtl] .resume-photo{float:none;margin:0}'
      + 'h2{margin:calc(3.4mm*var(--gap)) 0 calc(1.4mm*var(--gap));font-size:.95em}article{margin-bottom:calc(2mm*var(--gap))}'
      + 'article>h3{display:inline}article>h3+.meta{display:inline;margin-inline-start:.7em}',
    academic:'header{text-align:center;border-bottom:0;padding-bottom:calc(2mm*var(--gap))}h1{font-size:2.05em;letter-spacing:.015em}.specialty{margin-top:.15em}'
      + '.contacts{justify-content:center}.resume-photo,html[dir=rtl] .resume-photo{float:none;display:block;width:20mm;height:20mm;margin:0 auto 3mm}a{color:#15182b}'
      + 'h2{display:flex;align-items:center;gap:.8em;color:#15182b;font-size:.9em;text-transform:uppercase;letter-spacing:.14em}h2::before,h2::after{content:"";flex:1;height:.6pt;background:#15182b}'
      + 'article{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:1.2em}article>*{grid-column:1/-1}'
      + 'article>h3{grid-column:1}article:not([data-rs-key="education"])>h3+.meta{grid-column:2;grid-row:1;max-width:19em;margin:0;text-align:end;text-wrap:balance;font-style:italic}'
      + 'html[lang=ar] h2{text-transform:none}html[lang=ar] article:not([data-rs-key="education"])>h3+.meta{font-style:normal}'
  };
  return base + templates[layout]
    + '@media print{html,body{background:#fff;width:auto}.resume-page{box-shadow:none;margin:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}}';
}
/* The Android print WebView has no access to app assets, so printed HTML carries
   the resume fonts as data: URIs. Failed reads fall back to the device font. */
const resumeFontData = new Map();
function resumeFontDataURL(url) {
  if (!resumeFontData.has(url)) {
    resumeFontData.set(url,fetch(url).then(response => {
      if (!response.ok) throw new Error('Font unavailable');
      return response.arrayBuffer();
    }).then(buffer => {
      const bytes = new Uint8Array(buffer); let binary = '';
      for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index,index + 0x8000));
      return 'data:font/woff2;base64,' + btoa(binary);
    }).catch(error => { resumeFontData.delete(url); throw error; }));
  }
  return resumeFontData.get(url);
}
async function inlineResumeFonts(html) {
  let output = html;
  for (const url of RESUME_FONT_FACES.map(resumeFontURL)) {
    if (!output.includes(url)) continue;
    try { output = output.split(url).join(await resumeFontDataURL(url)); } catch { /* printed with the device font */ }
  }
  return output;
}
/* Lays the resume out on fixed A4 pages. Blocks that fit move whole; larger
   ones split: containers (article, header, list) continue in a shallow copy on
   the next page, and text blocks split at word or line boundaries with Range
   clones, so links, <br> and inline markup survive on both sides. */
const RESUME_SPLIT_CONTAINERS = new Set(['ARTICLE','HEADER','FOOTER','UL','OL','DIV','SECTION']);
function paginateResume(doc) {
  const source = [doc.querySelector('header')];
  doc.querySelectorAll('main>section').forEach(section => source.push(...section.children));
  source.push(doc.querySelector('footer'));
  doc.body.replaceChildren();
  const view = doc.defaultView;
  let page = null;
  let ancestors = []; // originals whose shallow copies wrap the current placement
  let shells = []; // their copies on the current page, outermost first
  const host = () => shells[shells.length - 1] || page;
  const contentBottom = () => page.getBoundingClientRect().bottom - parseFloat(view.getComputedStyle(page).paddingBottom);
  const fits = element => element.getBoundingClientRect().bottom <= contentBottom() + .5;
  const pageCapacity = () => {
    const style = view.getComputedStyle(page);
    return page.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  };
  const hasContent = element => Boolean(element.textContent.trim() || element.querySelector('img'));
  const pruneEmptyShells = () => {
    for (let index = shells.length - 1; index >= 0; index--) if (!shells[index].childNodes.length) shells[index].remove();
  };
  function openPage() {
    page = doc.createElement('div'); page.className = 'resume-page'; doc.body.append(page);
    let parent = page;
    shells = ancestors.map(original => {
      const shell = original.cloneNode(false); shell.classList.add('resume-continued'); parent.append(shell); parent = shell; return shell;
    });
  }
  function newPage() {
    const oldPage = page; const oldShells = shells;
    pruneEmptyShells();
    // Headings, and an entry's date line, left at the foot of a page move with what they introduce.
    const orphans = []; // nearest the foot first
    let last = oldPage.lastElementChild;
    while (last && oldShells.includes(last)) last = last.lastElementChild;
    while (last && (/^H[1-3]$/.test(last.tagName) || (last.classList.contains('meta') && last.previousElementSibling?.tagName === 'H3' && oldShells.includes(last.parentNode)))) {
      orphans.push({node:last,parent:last.parentNode,depth:oldShells.indexOf(last.parentNode)});
      let before = last;
      while (before !== oldPage && !before.previousElementSibling) before = before.parentNode;
      last = before === oldPage ? null : before.previousElementSibling;
    }
    orphans.forEach(orphan => orphan.node.remove());
    // Moving them would leave an empty page behind: keep them where they are.
    if (orphans.length && !hasContent(oldPage)) {
      orphans.slice().reverse().forEach(orphan => orphan.parent.append(orphan.node));
      orphans.length = 0;
    } else oldShells.slice().reverse().forEach(shell => { if (!shell.childNodes.length) shell.remove(); });
    openPage();
    orphans.forEach(({node,depth}) => {
      (depth >= 0 ? shells[depth] : page).prepend(node);
      if (depth >= 0) shells[depth].classList.remove('resume-continued'); // the entry starts here
    });
  }
  function place(node) {
    if (node.nodeType === 3) { if (node.textContent.trim()) host().append(node); return; }
    if (node.nodeType !== 1) return;
    host().append(node);
    if (fits(node)) return;
    const {height,top} = node.getBoundingClientRect();
    // An entry with several lines starts here when moving it whole would leave over a
    // quarter of the page empty.
    const breakInside = /^(ARTICLE|UL|OL)$/.test(node.tagName) && node.querySelectorAll('li').length >= 4 && contentBottom() - top > pageCapacity() * .25;
    node.remove();
    if (hasContent(page) && height <= pageCapacity() && !breakInside) {
      newPage(); host().append(node);
      if (fits(node)) return;
      node.remove();
    }
    split(node);
  }
  function split(node) {
    if (RESUME_SPLIT_CONTAINERS.has(node.tagName) && node.children.length) {
      const shell = node.cloneNode(false); host().append(shell);
      ancestors.push(node); shells.push(shell);
      [...node.childNodes].forEach(place);
      ancestors.pop();
      const current = shells.pop();
      if (!current.childNodes.length) current.remove();
      return;
    }
    splitText(node);
  }
  // Break points: after each run of spaces and after each <br>, in document order.
  function breakPoints(node) {
    const points = [];
    const walker = doc.createTreeWalker(node,view.NodeFilter.SHOW_TEXT | view.NodeFilter.SHOW_ELEMENT);
    for (let current = walker.nextNode(); current; current = walker.nextNode()) {
      if (current.nodeType === 1) {
        if (current.tagName === 'BR') points.push({node:current.parentNode,offset:[...current.parentNode.childNodes].indexOf(current) + 1});
        continue;
      }
      for (const match of current.data.matchAll(/\s+/g)) {
        const offset = match.index + match[0].length;
        if (offset < current.data.length) points.push({node:current,offset});
      }
    }
    points.push({node,offset:node.childNodes.length});
    return points;
  }
  function splitText(node) {
    const points = breakPoints(node);
    let start = {node,offset:0};
    let first = true;
    let next = 0; // index of the first break point after start
    const fragmentTo = end => {
      const range = doc.createRange(); range.setStart(start.node,start.offset); range.setEnd(end.node,end.offset);
      const fragment = node.cloneNode(false);
      if (!first) fragment.classList.add('resume-continued');
      fragment.append(range.cloneContents());
      return fragment;
    };
    while (next < points.length) {
      let low = next, high = points.length - 1, best = -1, bestFragment = null;
      while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        const fragment = fragmentTo(points[middle]); host().append(fragment);
        const ok = fits(fragment); fragment.remove();
        if (ok) { best = middle; bestFragment = fragment; low = middle + 1; } else high = middle - 1;
      }
      if (best < 0) {
        if (hasContent(page)) { newPage(); continue; }
        // Not even one word fits an empty page: place it anyway, never drop text.
        best = next; bestFragment = fragmentTo(points[best]);
      }
      host().append(bestFragment);
      first = false; start = points[best]; next = best + 1;
      if (next < points.length) newPage();
    }
  }
  openPage();
  const footer = source.pop();
  source.forEach(block => { if (block) place(block); });
  // The footer repeats the portfolio link that the header already carries. It goes on
  // the last page only when it fits there; it never opens a page of its own.
  if (footer) { host().append(footer); if (!fits(footer)) footer.remove(); }
  pruneEmptyShells();
  return doc.querySelectorAll('.resume-page').length;
}
// Layout must measure the final font: load both weights for both scripts first.
async function loadResumeFonts(doc) {
  const loads = Promise.all([400,700].map(weight => doc.fonts.load(`${weight} 16px "Deviloq Resume"`,'Ab \u0627\u0628'))).catch(() => {});
  await Promise.race([loads,new Promise(resolve => setTimeout(resolve,4000))]);
  await doc.fonts.ready;
}
// The workspace sizes the stage (zoom, page width) and draws its proof marks.
function fitResumePreview() { if (typeof layoutResumeStage === 'function') layoutResumeStage(); }
/* Typing re-lays out the A4 preview at most every 250 ms. Export waits for any
   pending layout (flushResumePreview), so it always prints the latest edits. */
const RESUME_PREVIEW_DELAY = 250;
let resumePreviewTimer = 0;
let resumePreviewWaiters = [];
function settleResumePreview(ready) {
  const waiters = resumePreviewWaiters; resumePreviewWaiters = [];
  waiters.forEach(resolve => resolve(ready));
}
function renderResumePreview(immediate = false) {
  if (!resumeSnapshot) return;
  productStatus('resumeStatus','');
  if (typeof recordResumeHistory === 'function') recordResumeHistory();
  updateResumeSaveState();
  scheduleResumeDraft();
  resumePreviewReady = false;
  ++resumeRevision; // a layout already running is now stale
  clearTimeout(resumePreviewTimer);
  // Export stays available after the first layout; it flushes a pending one.
  document.getElementById('printPortfolioCvButton').disabled = !resumeLastPageCount;
  if (immediate === true) layoutResumePreview();
  else resumePreviewTimer = setTimeout(layoutResumePreview,RESUME_PREVIEW_DELAY);
}
function flushResumePreview() {
  if (resumePreviewReady) return Promise.resolve(true);
  if (!resumeSnapshot) return Promise.resolve(false);
  const done = new Promise(resolve => resumePreviewWaiters.push(resolve));
  if (resumePreviewTimer) layoutResumePreview();
  return done;
}
function layoutResumePreview() {
  clearTimeout(resumePreviewTimer); resumePreviewTimer = 0;
  if (!resumeSnapshot) return;
  const revision = ++resumeRevision;
  const frame = document.getElementById('portfolioCvFrame'); const print = document.getElementById('printPortfolioCvButton');
  frame.onload = async () => {
    if (revision !== resumeRevision || !frame.contentDocument?.body) return;
    try {
      await loadResumeFonts(frame.contentDocument);
      if (revision !== resumeRevision) return;
      const count = paginateResume(frame.contentDocument);
      resumeLastPageCount = count; resumePreviewReady = true; print.disabled = false;
      fitResumePreview();
      if (typeof onResumeLayout === 'function') onResumeLayout(count);
      settleResumePreview(true);
      if (resumeOptions.onePage && count > 1) productStatus('resumeStatus',uiText('One-page mode is active, but the selected content still needs more space. Hide a section or shorten long entries.','وضع الصفحة الواحدة مفعل، لكن المحتوى يحتاج مساحة إضافية. أخفِ قسمًا أو اختصر النصوص الطويلة.'));
    } catch {
      productStatus('resumeStatus',uiText('Could not lay out this resume. Reduce the selected content and retry.','تعذّر تنسيق السيرة الذاتية. قلّل المحتوى المحدد وحاول مرة أخرى.'));
      if (revision === resumeRevision) settleResumePreview(false);
    }
  };
  frame.srcdoc = buildResumeStudioDocument(resumeSnapshot,resumeOptions);
}
// Reads the profile back after a resume RPC changed its legacy copy (public flag, layout).
async function refreshResumeProfile(owner) {
  const {data,error} = await supabaseClient.from('profiles').select('*').eq('user_id',owner).single();
  if (error || !data || currentUser?.id !== owner) return;
  if (signedInProfile?.user_id === owner) signedInProfile = data;
  if (activePortfolioUserId === owner && currentProfile) currentProfile.resume_settings = data.resume_settings;
  if (resumeSnapshot?.profile.user_id === owner) resumeSnapshot.profile.resume_settings = data.resume_settings;
  syncResumeButton();
}
/* Multi-resume save: create_resume or save_resume with the revision the edits started
   from, then set_public_resume when the Public switch changed. A refusal leaves the edits
   and their draft in place and asks the owner what to do; there is no legacy write. */
async function saveResumeMulti({asCopy = false} = {}) {
  const owner = resumeStore.userId;
  if (!resumeOwnerMode || !resumeSnapshot || !isMultiResumeOwner(owner) || currentUser?.id !== owner || resumeSaving) return;
  const button = document.getElementById('resumeSave'); if (button) button.disabled = true;
  const state = document.getElementById('resumeSaveState');
  resumeSaving = true;
  if (state) { state.textContent = uiText('Saving…','جارٍ الحفظ…'); state.dataset.state = 'saving'; }
  resumeOptions.readiness = getResumeReadiness(availableResumeSections()).score;
  const options = normalizeResumeSettings(resumeOptions);
  const startSignature = getResumeSignature(resumeOptions);
  const payload = resumeOptionsToPayload(options,resumeStore.active,getResumeDocumentLocale(resumeSnapshot,options));
  let draftKey = currentResumeDraftKey(owner);
  try {
    const source = resumeStore.active;
    let id;
    if (!source || asCopy) {
      const title = asCopy ? copyResumeTitle(source?.title,payload.p_locale) : defaultResumeTitle(payload.p_locale);
      id = (await resumeRpc('create_resume',{p_title:title,...payload}))?.id;
    } else {
      await resumeRpc('save_resume',{p_id:source.id,p_expected_revision:resumeStore.baseRevision,...payload});
      id = source.id;
    }
    let row = await fetchResumeRow(id);
    if (!isMultiResumeOwner(owner) || currentUser?.id !== owner) return;
    // The content is saved: from here a retry starts from this revision.
    setActiveResume(row);
    removeResumeDraftKey(draftKey);
    draftKey = currentResumeDraftKey(owner);
    if (options.public !== row.is_public) {
      await resumeRpc('set_public_resume',{p_resume_id:options.public ? row.id : null});
      row = await fetchResumeRow(id);
      if (!isMultiResumeOwner(owner) || currentUser?.id !== owner) return;
    }
    applySavedResumeRow(row,startSignature);
    resumeStoreConflict = null;
    resumeSaving = false;
    persistResumeDraft();
    renderResumeDraftNotice(); renderResumeControls(); renderResumePreview();
    productStatus('resumeStatus',asCopy
      ? uiText('Saved as a new resume. The other version is unchanged.','حُفظت كسيرة جديدة. النسخة الأخرى لم تتغير.')
      : uiText('Resume saved. Your portfolio is unchanged.','تم حفظ السيرة الذاتية. ملفك الشخصي لم يتغير.'),true);
    refreshResumeProfile(owner).catch(() => {});
  } catch (error) {
    const kind = error.kind || resumeErrorKind(error);
    if (kind === 'RESUME_REVISION_CONFLICT') resumeStoreConflict = {kind:'revision'};
    else if (kind === 'RESUME_LEGACY_EDIT_PENDING') resumeStoreConflict = {kind:'legacy',fromSave:true};
    else if (kind === 'RESUME_NOT_FOUND') resumeStoreConflict = {kind:'gone'};
    resumeSaving = false;
    persistResumeDraft();
    renderResumeDraftNotice();
    productStatus('resumeStatus',resumeStoreMessage(kind));
  } finally { resumeSaving = false; if (button) button.disabled = false; updateResumeSaveState(); }
}
async function saveResumePreferences() {
  if (resumeOwnerMode && isMultiResumeOwner(currentUser?.id)) return saveResumeMulti();
  if (!resumeOwnerMode || !resumeSnapshot || !resumeContentPersistenceAvailable || !requireAccount() || currentUser.id !== resumeSnapshot.profile.user_id) return;
  const owner = currentUser.id; const button = document.getElementById('resumeSave'); button.disabled = true;
  const state = document.getElementById('resumeSaveState');
  resumeSaving = true;
  if (state) { state.textContent = uiText('Saving…','جارٍ الحفظ…'); state.dataset.state = 'saving'; }
  resumeOptions.readiness = getResumeReadiness(availableResumeSections()).score;
  const options = normalizeResumeSettings(resumeOptions);
  const preferences = getResumePreferenceRecord(options);
  const resumeDocument = getResumeDocumentRecord(options,owner);
  try {
    const documentResult = await supabaseClient.from('resume_documents').upsert(resumeDocument,{onConflict:'user_id'}).select('target_role,summary,priority_skills,experience,updated_at').single();
    if (documentResult.error) throw documentResult.error;
    const profileResult = await supabaseClient.from('profiles').update({resume_settings:preferences}).eq('user_id',owner).select('*').single();
    if (profileResult.error) throw profileResult.error;
    resumeSaving = false;
    if (currentUser?.id !== owner) return;
    signedInProfile = profileResult.data;
    if (activePortfolioUserId === owner) currentProfile.resume_settings = preferences;
    if (resumeSnapshot?.profile.user_id === owner) { resumeSnapshot.profile.resume_settings = preferences; resumeSnapshot.resumeDocument = structuredClone(documentResult.data); }
    resumeSavedSignature = getResumeSignature(options);
    if (getResumeSignature(resumeOptions) === resumeSavedSignature) { clearTimeout(resumeDraftTimer); removeResumeDraftKey(resumeDraftKey(owner)); }
    resumeDraftStorageFailed = false;
    updateResumeSaveState();
    syncResumeButton(); productStatus('resumeStatus',uiText('Resume saved. Your portfolio is unchanged.','تم حفظ السيرة الذاتية. ملفك الشخصي لم يتغير.'),true);
  } catch { resumeSaving = false; updateResumeSaveState(); productStatus('resumeStatus',uiText('Could not save this resume right now. Please try again later.','تعذّر حفظ السيرة الذاتية الآن. حاول مجددًا لاحقًا.')); }
  finally { resumeSaving = false; button.disabled = false; }
}
async function printPortfolioCv() {
  if (!resumeSnapshot) return;
  if (!resumePreviewReady) {
    productStatus('resumeStatus',uiText('Updating the preview before export…','جارٍ تحديث المعاينة قبل التصدير…'));
    if (!(await flushResumePreview()) || !resumeSnapshot) return;
  }
  const frame = document.getElementById('portfolioCvFrame');
  const fileName = [resumeSnapshot.profile.display_name || resumeSnapshot.profile.username,resumeOptions.targetRole || 'Resume'].map(value => cleanResumeText(value,80).replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')).filter(Boolean).join('-');
  if (frame.contentDocument) frame.contentDocument.title = fileName || 'Deviloq-Resume';
  const paper = resumeOptions?.paper === 'Letter' ? 'Letter' : 'A4';
  productStatus('resumeStatus',uiText(`In the print dialog, choose Save as PDF. ${paper} pages are already prepared; keep margins at None and scale at 100%.`,`في نافذة الطباعة اختر الحفظ بصيغة PDF. صفحات ${paper} جاهزة؛ اترك الهوامش بلا والمقياس 100%.`));
  // The Android WebView has no window.print(); the app prints a copy natively.
  const nativePrinter = getNativePlugin('DeviloqNative');
  if (nativePrinter) {
    inlineResumeFonts('<!DOCTYPE html>' + frame.contentDocument.documentElement.outerHTML)
      .then(html => nativePrinter.printHtml({html, jobName:fileName || 'Deviloq-Resume', paper}))
      .catch(() => productStatus('resumeStatus',uiText('Could not open printing on this device.','تعذّر فتح الطباعة على هذا الجهاز.')));
    return;
  }
  frame.contentWindow.focus(); frame.contentWindow.print();
}
function clearResumePreview() {
  persistResumeDraft(); resumePendingDraft = null; resumeDraftStorageFailed = false;
  clearTimeout(resumePreviewTimer); resumePreviewTimer = 0; settleResumePreview(false);
  ++resumeRequest; ++resumeRevision; resumePreviewReady = false; resumeSnapshot = null; resumeOptions = null; resumeSavedSignature = ''; resumeJobDescription = ''; resumeLastPageCount = 0; resumeContentPersistenceAvailable = false; resumeSaving = false;
  resumeStore = {userId:null,mode:'legacy',resumes:[],legacy:null,active:null,baseRevision:null}; resumeStoreConflict = null;
  const frame = document.getElementById('portfolioCvFrame'); if (frame) { frame.onload = null; frame.srcdoc = ''; }
  if (typeof resetResumeWorkspace === 'function') resetResumeWorkspace();
  if (resumeHistoryEntry) { resumeHistoryEntry = false; if (history.state?.deviloqResumeStudio) history.back(); }
}
function closePortfolioCv() { closeProductDialog('portfolioCvDialog'); }
(function initializeResumeDraftGuards() {
  const dialog = document.getElementById('portfolioCvDialog');
  // Escape is handled here because a browser lets `cancel` be refused only a limited number
  // of times: after a few popovers it closed the whole studio, unsaved changes and all.
  document.addEventListener('keydown',event => {
    if (!dialog?.open || !(event.target === document.body || dialog.contains(event.target))) return;
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
    if (event.target.matches('input[type="search"]') && event.target.value) return; // clears the search
    event.preventDefault();
    if (event.repeat || (typeof closeResumeWorkspacePanel === 'function' && closeResumeWorkspacePanel())) return;
    if (confirmResumeStudioClose()) dialog.close();
  });
  // Close requests that do not come from a key press.
  dialog?.addEventListener('cancel',event => {
    // Escape closes an open sheet, drawer or popover first, then the studio.
    if (typeof closeResumeWorkspacePanel === 'function' && closeResumeWorkspacePanel()) { event.preventDefault(); return; }
    if (!confirmResumeStudioClose()) event.preventDefault();
  });
  window.addEventListener('popstate',() => {
    if (!dialog?.open || history.state?.deviloqResumeStudio) return;
    resumeHistoryEntry = false; // Back already removed the studio's entry
    if (typeof closeResumeWorkspacePanel === 'function' && closeResumeWorkspacePanel()) { pushResumeHistory(); return; }
    if (!confirmResumeStudioClose()) { pushResumeHistory(); return; }
    dialog.close();
  });
  // Android may stop a backgrounded app without warning: keep the draft current.
  document.addEventListener('visibilitychange',() => { if (document.visibilityState === 'hidden') persistResumeDraft(); });
  window.addEventListener('pagehide',persistResumeDraft);
  window.addEventListener('beforeunload',event => {
    if (!dialog?.open || !isResumeStudioDirty()) return;
    persistResumeDraft();
    event.preventDefault(); event.returnValue = '';
  });
})();
