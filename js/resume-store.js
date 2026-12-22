/* Resume store (Resume Studio phase 3B).
   With sql/2026-12-20_resumes.sql applied, an owner's resumes live in public.resumes and
   every write goes through the resume RPCs (create_resume, save_resume, set_public_resume,
   resolve_legacy_resume_edit). Without it, the studio keeps today's single resume in
   resume_documents + profiles.resume_settings.

   Single-resume mode is chosen only when the server says the feature does not exist:
   PostgREST PGRST205 (table) and PGRST202 (function), or PostgreSQL 42P01/42883, for both
   the table and the state RPC. Permission, network, conflict and any other error stop the
   operation instead; the studio never falls back to legacy writes after one. */
const RESUME_STORE_MISSING_CODES = new Set(['PGRST202','PGRST205','42883','42P01']);
const RESUME_STORE_COLUMNS = 'id,title,locale,template,design,content,is_public,revision,origin,updated_at';
const RESUME_DRAFT_V2_PREFIX = 'deviloq:resume-draft:v2:';
const RESUME_STORE_LIMIT = 10;
// mode: 'legacy' (feature unavailable) or 'multi'. active: the resume being edited
// (null = not saved yet). baseRevision: the revision the current edits started from.
let resumeStore = {userId:null,mode:'legacy',resumes:[],legacy:null,active:null,baseRevision:null};
// An open conflict the owner has to decide: {kind:'revision'|'legacy'|'gone'}.
let resumeStoreConflict = null;

function isResumeStoreMissing(error) {
  return Boolean(error) && RESUME_STORE_MISSING_CODES.has(String(error.code || ''));
}
// RESUME_* codes come back as the message of a P0001 error.
function resumeErrorKind(error) {
  const message = String(error?.message || '');
  if (/^RESUME_[A-Z_]+$/.test(message)) return message;
  if (isResumeStoreMissing(error)) return 'MISSING';
  if (message === 'AUTH_REQUIRED' || message === 'PROFILE_NOT_FOUND' || error?.code === '42501' || error?.code === 'PGRST301') return 'AUTH';
  if (!error?.code) return 'NETWORK';
  return 'UNKNOWN';
}
function resumeStoreFailure(error) {
  const failure = new Error(error?.message || 'Resume request failed.');
  failure.kind = resumeErrorKind(error);
  failure.detail = error?.details || '';
  return failure;
}
function resumeStoreMessage(kind) {
  const messages = {
    RESUME_LIMIT_REACHED:[`You already have ${RESUME_STORE_LIMIT} resumes. Delete one before adding another.`,`لديك ${RESUME_STORE_LIMIT} سير ذاتية بالفعل. احذف واحدة قبل إضافة أخرى.`],
    RESUME_LEGACY_EDIT_PENDING:['This resume was changed in an older version of the app. Open Resume Studio to choose which version to keep.','تغيّرت هذه السيرة في إصدار أقدم من التطبيق. افتح استوديو السيرة لتختار النسخة التي تريد الاحتفاظ بها.'],
    RESUME_REVISION_CONFLICT:['This resume was saved on another device.','حُفظت هذه السيرة على جهاز آخر.'],
    RESUME_NOT_FOUND:['This resume no longer exists in your account.','لم تعد هذه السيرة موجودة في حسابك.'],
    MISSING:['Resume saving changed on the server. Close and reopen Resume Studio.','تغيّر حفظ السير على الخادم. أغلق استوديو السيرة وافتحه من جديد.'],
    AUTH:['Sign in again to save this resume.','سجّل الدخول من جديد لحفظ هذه السيرة.'],
    NETWORK:['Could not reach the server. Your changes stay on this device; try again.','تعذّر الوصول إلى الخادم. تبقى تغييراتك على هذا الجهاز؛ حاول مجددًا.']
  };
  const [en,ar] = messages[kind] || ['Could not save this resume right now. Your changes stay on this device.','تعذّر حفظ السيرة الآن. تبقى تغييراتك على هذا الجهاز.'];
  return uiText(en,ar);
}
async function resumeRpc(name,args = {}) {
  const {data,error} = await supabaseClient.rpc(name,args);
  if (error) throw resumeStoreFailure(error);
  return data;
}
// An owner's resumes and legacy state, or mode 'legacy' when the feature is unavailable.
// Returns a new object; the studio decides whether it becomes resumeStore.
async function loadResumeStore(userId) {
  const [list,state] = await Promise.all([
    supabaseClient.from('resumes').select(RESUME_STORE_COLUMNS).eq('user_id',userId).order('updated_at',{ascending:false}),
    supabaseClient.rpc('get_resume_legacy_state')
  ]);
  if (isResumeStoreMissing(list.error) && isResumeStoreMissing(state.error)) {
    return {userId,mode:'legacy',resumes:[],legacy:null,active:null,baseRevision:null};
  }
  if (list.error) throw resumeStoreFailure(list.error);
  if (state.error) throw resumeStoreFailure(state.error);
  if (!Array.isArray(list.data) || !state.data || typeof state.data !== 'object') throw resumeStoreFailure({code:'unexpected',message:'Unexpected resume response.'});
  return {userId,mode:'multi',resumes:list.data,legacy:state.data,active:null,baseRevision:null};
}
async function fetchResumeRow(id) {
  const {data,error} = await supabaseClient.from('resumes').select(RESUME_STORE_COLUMNS).eq('id',id).single();
  if (error) throw resumeStoreFailure(error);
  return data;
}
async function refreshResumeLegacyState() {
  resumeStore.legacy = await resumeRpc('get_resume_legacy_state');
  return resumeStore.legacy;
}
// The resume to edit when the studio opens: the public one, else the most recently saved.
function pickActiveResume(resumes) {
  return resumes.find(row => row.is_public) || resumes[0] || null;
}
function setActiveResume(row) {
  resumeStore.active = row;
  resumeStore.baseRevision = row ? row.revision : null;
  if (!row) return;
  const index = resumeStore.resumes.findIndex(item => item.id === row.id);
  if (index >= 0) resumeStore.resumes[index] = row; else resumeStore.resumes.unshift(row);
  resumeStore.resumes.forEach(item => { if (item.id !== row.id && row.is_public) item.is_public = false; });
}
// Visitors: the owner's public resume as the server cuts it, or null when there is none.
// Returns {missing:true} when the feature does not exist (single-resume mode).
async function fetchPublicResume(userId) {
  const {data,error} = await supabaseClient.rpc('get_public_resume',{p_user_id:userId});
  if (isResumeStoreMissing(error)) return {missing:true,row:null};
  if (error) throw resumeStoreFailure(error);
  if (!Array.isArray(data)) throw resumeStoreFailure({code:'unexpected',message:'Unexpected resume response.'});
  return {missing:false,row:data[0] || null};
}
function resumeRowToOptions(row) {
  const design = row?.design && typeof row.design === 'object' ? row.design : {};
  const content = row?.content && typeof row.content === 'object' ? row.content : {};
  return normalizeResumeSettings({
    public:row?.is_public === true, layout:row?.template, language:row?.locale,
    textSize:design.textSize, spacing:design.spacing, margins:design.margins, paper:design.paper, accent:design.accent, onePage:design.onePage,
    photo:content.contacts?.photo, email:content.contacts?.email, github:content.contacts?.github, linkedin:content.contacts?.linkedin,
    maxProjects:content.limits?.maxProjects, maxCertificates:content.limits?.maxCertificates,
    included:content.sections?.included, order:content.sections?.order, selected:content.sections?.selected,
    targetRole:content.targetRole, summary:content.summary, prioritySkills:content.prioritySkills, experience:content.experience,
    imports:content.imports
  });
}
// RPC arguments for create_resume/save_resume. Imports and the chosen sections are edited
// in the studio (phase 3E) and saved with the rest of the content.
function resumeOptionsToPayload(options,row,locale) {
  const value = normalizeResumeSettings(options);
  return {
    p_locale:value.language || (locale === 'ar' ? 'ar' : 'en'),
    p_template:value.layout,
    p_design:{textSize:value.textSize,spacing:value.spacing,margins:value.margins,paper:value.paper,accent:value.accent,onePage:value.onePage},
    p_content:{v:1,targetRole:value.targetRole,summary:value.summary,prioritySkills:[...value.prioritySkills],experience:value.experience,
      sections:{order:[...value.order],included:[...value.included],selected:[...value.selected]},
      contacts:{email:value.email,github:value.github,linkedin:value.linkedin,photo:value.photo},
      limits:{maxProjects:value.maxProjects,maxCertificates:value.maxCertificates},
      imports:value.imports.map(item => ({...item}))}
  };
}
function defaultResumeTitle(locale) { return locale === 'ar' ? 'سيرتي الذاتية' : 'My resume'; }
function copyResumeTitle(title,locale) {
  const suffix = locale === 'ar' ? ' (نسخة)' : ' (copy)';
  return (String(title || defaultResumeTitle(locale)).slice(0,80 - suffix.length) + suffix).trim();
}

/* Drafts per account and resume: deviloq:resume-draft:v2:<user id>:<resume id | new>,
   each with the revision it started from. Restoring a draft keeps that revision, so a
   draft older than the saved resume reaches the conflict choice instead of overwriting.
   The single-resume key (v1:<user id>) stays for single-resume mode and is offered once
   for the resume copied from it. */
function resumeDraftKeyV2(userId,resumeId) { return `${RESUME_DRAFT_V2_PREFIX}${userId}:${resumeId || 'new'}`; }
function resumeDraftKeysForUser(userId) {
  const keys = [];
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (key === resumeDraftKey(userId) || key?.startsWith(`${RESUME_DRAFT_V2_PREFIX}${userId}:`)) keys.push(key);
    }
  } catch { /* storage unavailable */ }
  return keys;
}
function removeResumeDraftKey(key) {
  try { localStorage.removeItem(key); } catch { /* storage unavailable: nothing to remove */ }
}

/* Settings page: the "Public resume" switch. Returns false in single-resume mode (the
   caller then writes resume_settings as before); throws on any other failure. */
async function applyResumeVisibility(userId,checked) {
  const store = await loadResumeStore(userId);
  if (store.mode !== 'multi') return false;
  const isPublic = Boolean(store.legacy?.public_resume_id) && store.legacy?.legacy_public === true;
  if (checked === isPublic) return true;
  if (!checked) { await resumeRpc('set_public_resume',{p_resume_id:null}); return true; }
  const id = store.legacy?.public_resume_id || store.resumes[0]?.id;
  if (!id) throw Object.assign(new Error('No resume'),{kind:'NO_RESUME'});
  await resumeRpc('set_public_resume',{p_resume_id:id});
  return true;
}
