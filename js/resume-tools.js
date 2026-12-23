/* Resume Studio tools (phases 3D, 3E and 4), loaded with the workspace:
   - the resume switcher in the top bar: open, create, rename, duplicate, choose the
     public resume, delete. Only with several resumes (public.resumes and its RPCs);
     every write goes through those RPCs and their revision checks.
   - the portfolio item picker for one section: choose items one by one, order them,
     per-resume text, "changed in your portfolio" and "no longer in your portfolio".
   - export as plain text, a JSON backup or JSON Resume, and import from either JSON
     format with a preview. Importing never replaces a saved resume by itself.
   User text only ever goes through textContent / value. */

const RS_IMPORT_MAX_BYTES = 256 * 1024;
const RS_BACKUP_FORMAT = 'deviloq-resume';
const rsTools = {listState:'idle', busy:false, renaming:'', expanded:'', creating:false, query:{}, filter:{}, exportView:'menu', candidate:null, importError:''};

function resumeStoreActive() {
  return Boolean(resumeOwnerMode && resumeSnapshot && isMultiResumeOwner(resumeSnapshot.profile.user_id) && currentUser?.id === resumeStore.userId);
}
function resumeImportsAvailable() { return resumeStoreActive(); }
function rsTemplateName(key) { return RS_TEXT[key] ? rsT(key) : key; }
function rsLanguageName(locale) { return locale === 'ar' ? 'العربية' : 'English'; }
function rsShortDate(value) {
  const time = Date.parse(value || '');
  if (!Number.isFinite(time)) return '';
  return new Intl.DateTimeFormat(document.documentElement.lang === 'ar' ? 'ar-u-nu-latn' : 'en',{dateStyle:'medium'}).format(new Date(time));
}

function bindResumeTools() {
  const dialog = rs$('portfolioCvDialog');
  rs$('rsResumeBtn').addEventListener('click',() => setResumeToolPanel(rs$('rsResumesPop').hidden ? 'resumes' : ''));
  rs$('rsMoreBtn').addEventListener('click',() => setResumeToolPanel(rs$('rsExportPop').hidden ? 'export' : ''));
  // A click outside an open tool panel closes it (desktop; phones use the scrim). The path
  // is read as dispatched: a button inside the panel may already have been re-rendered away.
  dialog.addEventListener('click',event => {
    if (rsPhone.matches) return;
    const path = event.composedPath();
    ['rsResumesPop','rsExportPop'].forEach(id => {
      const pop = rs$(id);
      if (!pop.hidden && !path.includes(pop.parentElement)) setResumeToolPanel('');
    });
  });
}

/* ---------- tool panels (switcher, export) ---------- */
function setResumeToolPanel(name) {
  const panels = {resumes:['rsResumesPop','rsResumeBtn'],export:['rsExportPop','rsMoreBtn']};
  let closedFocus = null;
  Object.entries(panels).forEach(([key,[popId,buttonId]]) => {
    const pop = rs$(popId); const open = key === name; const wasOpen = !pop.hidden;
    pop.hidden = !open; rs$(buttonId).setAttribute('aria-expanded',String(open));
    if (wasOpen && !open && (pop.contains(document.activeElement) || document.activeElement === document.body)) closedFocus = rs$(buttonId);
  });
  rs$('portfolioCvDialog').classList.toggle('tool-open',Boolean(name));
  if (name) {
    if (!rs$('rsPagePop').hidden) setResumePopover(false);
    if (rsPhone.matches) { setResumePanel(''); rs$('rsScrim').hidden = false; }
    if (name === 'resumes') { rsTools.renaming = ''; rsTools.expanded = ''; rsTools.creating = false; renderResumeList(); refreshResumeList(); rs$('rsResumesTitle').focus({preventScroll:true}); }
    else { rsTools.exportView = 'menu'; rsTools.candidate = null; rsTools.importError = ''; renderResumeExport(); rs$('rsExportTitle').focus({preventScroll:true}); }
  } else {
    rs$('rsScrim').hidden = !rsUI.panel;
    closedFocus?.focus({preventScroll:true});
  }
}
// Escape, Android Back and browser Back close these first.
function closeResumeToolPanels() {
  if (!rsUI.mounted) return false;
  if (rs$('rsResumesPop').hidden && rs$('rsExportPop').hidden) return false;
  setResumeToolPanel('');
  return true;
}

/* ---------- resume switcher ---------- */
function renderResumeSwitcher() {
  const button = rs$('rsResumeBtn'); if (!button) return;
  const on = resumeStoreActive();
  button.hidden = !on;
  rs$('portfolioCvDialog').classList.toggle('has-resumes',on);
  if (!on) { if (!rs$('rsResumesPop').hidden) setResumeToolPanel(''); return; }
  const title = resumeStore.active?.title || uiText('New resume, not saved yet','سيرة جديدة لم تُحفظ بعد');
  rs$('rsResumeName').textContent = title;
  rs$('rsResumeBadge').hidden = !resumeStore.active?.is_public;
  if (!rs$('rsResumesPop').hidden) renderResumeList();
}
async function refreshResumeList() {
  const owner = resumeStore.userId;
  if (!resumeStoreActive()) return;
  rsTools.listState = 'loading'; renderResumeList();
  try {
    const store = await loadResumeStore(owner);
    if (!resumeStoreActive() || resumeStore.userId !== owner) return;
    if (store.mode !== 'multi') throw Object.assign(new Error('Resume storage changed.'),{kind:'MISSING'});
    resumeStore.resumes = store.resumes; resumeStore.legacy = store.legacy;
    rsTools.listState = 'ready';
  } catch (error) {
    const kind = error.kind || resumeErrorKind(error);
    rsTools.listState = 'error';
    rsTools.listError = kind === 'AUTH' || kind === 'MISSING' ? resumeStoreMessage(kind) : uiText('Could not load your resumes. Check your connection and try again.','تعذّر تحميل سيرك. تحقق من الاتصال وحاول مجددًا.');
  }
  renderResumeList();
}
function rsResumeRowMeta(row) {
  return [rsLanguageName(row.locale),rsTemplateName(row.template),rsShortDate(row.updated_at)].filter(Boolean).join(' · ');
}
function renderResumeList() {
  const host = rs$('rsResumesBody'); if (!host || rs$('rsResumesPop').hidden) return;
  const focusKey = document.activeElement?.closest?.('#rsResumesBody') ? document.activeElement.dataset.rsFocus : '';
  const rows = resumeStore.resumes;
  rs$('rsResumesCount').textContent = uiText(`${rows.length} of ${RESUME_STORE_LIMIT}`,`${rows.length} من ${RESUME_STORE_LIMIT}`);
  host.replaceChildren();
  host.setAttribute('aria-busy',String(rsTools.busy || rsTools.listState === 'loading'));
  if (rsTools.listState === 'error') {
    host.append(rsEl('div',{class:'rs-r-error',role:'alert'},rsEl('p',{text:rsTools.listError || uiText('Could not load your resumes.','تعذّر تحميل سيرك.')}),
      rsEl('button',{type:'button',class:'rs-btn',dataset:{rsFocus:'retry'},onclick:refreshResumeList,text:uiText('Try again','حاول مجددًا')})));
  } else if (rsTools.listState === 'loading' && !rows.length) {
    host.append(rsEl('p',{class:'rs-r-note',text:uiText('Loading your resumes…','جارٍ تحميل سيرك…')}));
  }
  if (!rows.length && rsTools.listState !== 'loading' && rsTools.listState !== 'error') {
    host.append(rsEl('p',{class:'rs-r-note',text:uiText('No saved resumes yet. Save this one to start your list.','لا توجد سير محفوظة بعد. احفظ هذه السيرة لتبدأ قائمتك.')}));
  }
  const list = rsEl('ul',{class:'rs-rlist'});
  rows.forEach(row => list.append(renderResumeRow(row)));
  if (!resumeStore.active && rows.length) {
    list.prepend(rsEl('li',{class:'rs-r is-active'},rsEl('div',{class:'rs-r-open is-static'},rsEl('strong',{text:uiText('New resume, not saved yet','سيرة جديدة لم تُحفظ بعد')}),rsEl('small',{text:uiText('Save to add it to this list.','احفظها لإضافتها إلى هذه القائمة.')}))));
  }
  host.append(list,renderNewResumeBlock(rows.length));
  if (focusKey) (host.querySelector(`[data-rs-focus="${CSS.escape(focusKey)}"]`) || rs$('rsResumesTitle')).focus({preventScroll:true});
}
function renderResumeRow(row) {
  const active = row.id === resumeStore.active?.id;
  const li = rsEl('li',{class:'rs-r' + (active ? ' is-active' : '')});
  if (rsTools.renaming === row.id) {
    const input = rsEl('input',{type:'text',dir:'auto',maxLength:80,value:row.title,'aria-label':uiText('Resume name','اسم السيرة'),dataset:{rsFocus:`rename-input:${row.id}`}});
    const form = rsEl('form',{class:'rs-r-rename'},input,
      rsEl('button',{type:'submit',class:'rs-btn rs-btn-solid',text:uiText('Rename','إعادة التسمية')}),
      rsEl('button',{type:'button',class:'rs-btn',text:uiText('Cancel','إلغاء'),dataset:{rsFocus:`rename-cancel:${row.id}`},onclick:() => { rsTools.renaming = ''; renderResumeList(); rs$('rsResumesBody').querySelector(`[data-rs-focus="more:${row.id}"]`)?.focus(); }}));
    form.addEventListener('submit',event => { event.preventDefault(); renameResume(row,input.value); });
    li.append(form);
    requestAnimationFrame(() => { if (input.isConnected) { input.focus(); input.select(); } });
    return li;
  }
  const expanded = rsTools.expanded === row.id;
  li.append(rsEl('button',{type:'button',class:'rs-r-open','aria-current':active ? 'true' : 'false',disabled:rsTools.busy,dataset:{rsFocus:`open:${row.id}`},onclick:() => openResumeById(row.id)},
    rsEl('strong',{},rsEl('bdi',{text:row.title})),
    rsEl('small',{text:rsResumeRowMeta(row)}),
    row.is_public ? rsEl('span',{class:'rs-badge',text:uiText('Public','عامة')}) : null),
  rsEl('button',{type:'button',class:'rs-icon-btn rs-r-more','aria-expanded':String(expanded),dataset:{rsFocus:`more:${row.id}`},
    'aria-label':uiText(`Actions for ${row.title}`,`إجراءات ${row.title}`),onclick:() => { rsTools.expanded = expanded ? '' : row.id; renderResumeList(); }},rsIcon('dots')));
  if (expanded) {
    const full = resumeStore.resumes.length >= RESUME_STORE_LIMIT;
    li.append(rsEl('div',{class:'rs-r-actions',role:'group','aria-label':uiText(`Actions for ${row.title}`,`إجراءات ${row.title}`)},
      rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet',disabled:rsTools.busy,dataset:{rsFocus:`rename:${row.id}`},onclick:() => { rsTools.renaming = row.id; rsTools.expanded = ''; renderResumeList(); }},rsIcon('pen'),rsEl('span',{text:uiText('Rename','إعادة التسمية')})),
      rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet',disabled:rsTools.busy || full,title:full ? uiText(`At most ${RESUME_STORE_LIMIT} resumes`,`${RESUME_STORE_LIMIT} سير بحد أقصى`) : null,dataset:{rsFocus:`duplicate:${row.id}`},onclick:() => duplicateResume(row)},rsIcon('copy'),rsEl('span',{text:uiText('Duplicate','نسخ')})),
      rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet',disabled:rsTools.busy,dataset:{rsFocus:`public:${row.id}`},onclick:() => setResumePublic(row,!row.is_public)},rsIcon(row.is_public ? 'hide' : 'globe'),
        rsEl('span',{text:row.is_public ? uiText('Stop sharing','إيقاف المشاركة') : uiText('Make this the public resume','اجعلها السيرة العامة')})),
      rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet rs-danger',disabled:rsTools.busy,dataset:{rsFocus:`delete:${row.id}`},onclick:() => deleteResume(row)},rsIcon('trash'),rsEl('span',{text:uiText('Delete','حذف')}))));
  }
  return li;
}
function renderNewResumeBlock(count) {
  const full = count >= RESUME_STORE_LIMIT;
  if (!rsTools.creating) {
    return rsEl('div',{class:'rs-r-new'},
      rsEl('button',{type:'button',class:'rs-btn rs-add',disabled:full || rsTools.busy,dataset:{rsFocus:'new'},onclick:() => { rsTools.creating = true; renderResumeList(); }},rsIcon('plus'),rsEl('span',{text:uiText('New resume','سيرة جديدة')})),
      full ? rsEl('p',{class:'rs-r-note',text:uiText(`You have ${RESUME_STORE_LIMIT} resumes, the most an account can keep. Delete one to add another.`,`لديك ${RESUME_STORE_LIMIT} سير، وهو الحد الأقصى للحساب. احذف واحدة لإضافة أخرى.`)}) : null);
  }
  const locale = getResumeDocumentLocale(resumeSnapshot,resumeOptions);
  const name = rsEl('input',{type:'text',dir:'auto',maxLength:80,required:true,value:uiText(`Resume ${count + 1}`,`سيرة ${count + 1}`),dataset:{rsFocus:'new-name'}});
  const language = rsEl('select',{dataset:{rsFocus:'new-lang'}},rsEl('option',{value:'en',lang:'en',text:'English'}),rsEl('option',{value:'ar',lang:'ar',text:'العربية'}));
  language.value = locale;
  const form = rsEl('form',{class:'rs-r-form','aria-label':uiText('New resume','سيرة جديدة')},
    rsEl('label',{class:'rs-fld'},rsEl('span',{text:uiText('Name, only you see it','الاسم، لا يراه غيرك')}),name),
    rsEl('label',{class:'rs-fld'},rsEl('span',{text:uiText('Resume language','لغة السيرة')}),language),
    rsEl('p',{class:'rs-r-note',text:uiText('Starts private, from your portfolio. Your other resumes do not change.','تبدأ خاصة ومن ملفك. لا تتغير سيرك الأخرى.')}),
    rsEl('div',{class:'rs-r-form-actions'},rsEl('button',{type:'submit',class:'rs-btn rs-btn-solid',disabled:rsTools.busy,text:uiText('Create','إنشاء')}),
      rsEl('button',{type:'button',class:'rs-btn',dataset:{rsFocus:'new-cancel'},onclick:() => { rsTools.creating = false; renderResumeList(); rs$('rsResumesBody').querySelector('[data-rs-focus="new"]')?.focus(); },text:uiText('Cancel','إلغاء')})));
  form.addEventListener('submit',event => { event.preventDefault(); createResume(name.value,language.value); });
  requestAnimationFrame(() => { if (name.isConnected && !rs$('rsResumesBody').contains(document.activeElement)) name.focus(); });
  return form;
}

// Loads a saved row (or a new, unsaved resume) into the editor. Unsaved edits of the
// resume being left were written to its own draft first.
function loadResumeIntoStudio(row) {
  const owner = resumeStore.userId;
  resumeStoreConflict = resumeStore.legacy?.pending ? {kind:'legacy'} : null;
  if (!row && !resumeNewDefaults) resumeNewDefaults = {public:false};
  setActiveResume(row);
  resumeOptions = row ? resumeRowToOptions(row) : normalizeResumeSettings(resumeNewDefaults);
  resumeSavedSignature = getResumeSignature(resumeOptions);
  resumeDraftStorageFailed = false; resumePendingDraft = null;
  const draft = readResumeDraftV2(owner,row?.id || null);
  if (draft && getResumeSignature(draft.options) !== resumeSavedSignature) resumePendingDraft = draft;
  else if (draft) removeResumeDraftKey(draft.key);
  rsUI.selected = 'header'; rsUI.openEntry = 0; rsUI.focusIssue = ''; rsUI.markedIds = new Set(); rsUI.issues = [];
  resumeLastPageCount = 0;
  resetResumeHistory();
  renderResumeDraftNotice(); renderResumeControls(); renderResumePreview(true);
}
// Before leaving the open resume: its edits go to its draft. If this device cannot keep
// drafts, the owner confirms losing them.
function leaveOpenResume() {
  persistResumeDraft();
  if (isResumeStudioDirty() && resumeDraftStorageFailed) {
    return window.confirm(uiText('This device could not keep your unsaved changes. Leave this resume and lose them?','لم يتمكن هذا الجهاز من الاحتفاظ بتغييراتك غير المحفوظة. هل تترك هذه السيرة وتفقدها؟'));
  }
  return true;
}
async function runResumeTool(task,{refresh = true} = {}) {
  if (rsTools.busy || !resumeStoreActive()) return;
  const owner = resumeStore.userId;
  rsTools.busy = true; renderResumeList();
  try {
    await task(owner);
  } catch (error) {
    const kind = error.kind || resumeErrorKind(error);
    if (kind === 'RESUME_LEGACY_EDIT_PENDING') { resumeStoreConflict = {kind:'legacy'}; renderResumeDraftNotice(); }
    productStatus('resumeStatus',kind === 'RESUME_REVISION_CONFLICT'
      ? uiText('This resume changed on another device. The list is up to date now; try again.','تغيّرت هذه السيرة على جهاز آخر. القائمة محدّثة الآن؛ حاول مجددًا.')
      : resumeStoreMessage(kind));
  } finally {
    rsTools.busy = false;
    if (resumeStoreActive() && resumeStore.userId === owner) {
      if (refresh && !rs$('rsResumesPop').hidden) await refreshResumeList();
      renderResumeSwitcher(); renderResumeList();
    }
  }
}
function openResumeById(id) {
  if (id === resumeStore.active?.id) { setResumeToolPanel(''); return; }
  if (!leaveOpenResume()) return;
  return runResumeTool(async owner => {
    const row = await fetchResumeRow(id);
    if (!resumeStoreActive() || resumeStore.userId !== owner) return;
    loadResumeIntoStudio(row);
    setResumeToolPanel('');
    productStatus('resumeStatus',uiText(`Opened “${row.title}”.`,`فُتحت «${row.title}».`),true);
  },{refresh:false});
}
function createResume(title,locale) {
  const name = cleanResumeText(title,80);
  if (!name) { productStatus('resumeStatus',uiText('Give the new resume a name.','أعطِ السيرة الجديدة اسمًا.')); return; }
  if (resumeStore.resumes.length >= RESUME_STORE_LIMIT) { productStatus('resumeStatus',resumeStoreMessage('RESUME_LIMIT_REACHED')); return; }
  if (!leaveOpenResume()) return;
  return runResumeTool(async owner => {
    const language = locale === 'ar' ? 'ar' : 'en';
    const options = normalizeResumeSettings({language});
    const created = await resumeRpc('create_resume',{p_title:name,...resumeOptionsToPayload(options,null,language)});
    const row = await fetchResumeRow(created.id);
    if (!resumeStoreActive() || resumeStore.userId !== owner) return;
    rsTools.creating = false;
    loadResumeIntoStudio(row);
    setResumeToolPanel('');
    productStatus('resumeStatus',uiText(`Created “${row.title}”. It is private.`,`أُنشئت «${row.title}». هي خاصة.`),true);
  },{refresh:false});
}
function renameResume(row,title) {
  const name = cleanResumeText(title,80);
  if (!name) { productStatus('resumeStatus',uiText('A resume needs a name.','تحتاج السيرة إلى اسم.')); return; }
  if (name === row.title) { rsTools.renaming = ''; renderResumeList(); return; }
  return runResumeTool(async owner => {
    // Only the title changes; the revision check still stops a rename over another
    // device's save.
    const result = await resumeRpc('save_resume',{p_id:row.id,p_expected_revision:row.revision,p_title:name});
    const fresh = await fetchResumeRow(row.id);
    if (!resumeStoreActive() || resumeStore.userId !== owner) return;
    if (resumeStore.active?.id === row.id) {
      // Unsaved edits that started from the renamed revision continue from the new one.
      if (resumeStore.baseRevision === row.revision) resumeStore.baseRevision = result?.revision ?? fresh.revision;
      resumeStore.active = fresh;
      persistResumeDraft();
    }
    resumeStore.resumes = resumeStore.resumes.map(item => item.id === fresh.id ? fresh : item);
    rsTools.renaming = '';
    productStatus('resumeStatus',uiText(`Renamed to “${fresh.title}”.`,`أُعيدت تسميتها إلى «${fresh.title}».`),true);
  });
}
function duplicateResume(row) {
  if (resumeStore.resumes.length >= RESUME_STORE_LIMIT) { productStatus('resumeStatus',resumeStoreMessage('RESUME_LIMIT_REACHED')); return; }
  if (row.id === resumeStore.active?.id && isResumeStudioDirty()
    && !window.confirm(uiText('The copy is made from the saved version. Your unsaved changes stay with this resume as a draft. Make the copy?','تُنشأ النسخة من النسخة المحفوظة. تبقى تغييراتك غير المحفوظة مع هذه السيرة كمسودة. هل تنشئ النسخة؟'))) return;
  if (!leaveOpenResume()) return;
  return runResumeTool(async owner => {
    const created = await resumeRpc('duplicate_resume',{p_id:row.id,p_title:copyResumeTitle(row.title,row.locale)});
    const copy = await fetchResumeRow(created.id);
    if (!resumeStoreActive() || resumeStore.userId !== owner) return;
    loadResumeIntoStudio(copy);
    setResumeToolPanel('');
    productStatus('resumeStatus',uiText(`Opened the copy “${copy.title}”. It is private; the original is unchanged.`,`فُتحت النسخة «${copy.title}». هي خاصة، والأصل لم يتغير.`),true);
  },{refresh:false});
}
function setResumePublic(row,makePublic) {
  return runResumeTool(async owner => {
    await resumeRpc('set_public_resume',{p_resume_id:makePublic ? row.id : null});
    const store = await loadResumeStore(owner);
    if (!resumeStoreActive() || resumeStore.userId !== owner) return;
    if (store.mode !== 'multi') throw Object.assign(new Error('Resume storage changed.'),{kind:'MISSING'});
    resumeStore.resumes = store.resumes; resumeStore.legacy = store.legacy;
    // The open resume's Public switch follows the server; other unsaved edits stay.
    const active = resumeStore.active && store.resumes.find(item => item.id === resumeStore.active.id);
    if (active) {
      resumeStore.active = {...resumeStore.active,is_public:active.is_public};
      const saved = JSON.parse(resumeSavedSignature || 'null');
      if (Array.isArray(saved) && saved[0]) { saved[0].public = active.is_public; resumeSavedSignature = JSON.stringify(saved); }
      resumeOptions.public = active.is_public;
      renderResumeControls(); updateResumeSaveState(); persistResumeDraft();
    }
    refreshResumeProfile(owner).catch(() => {});
    productStatus('resumeStatus',makePublic
      ? uiText(`“${row.title}” is your public resume. Visitors see its saved version while your portfolio is public.`,`«${row.title}» هي سيرتك العامة. يرى الزوار نسختها المحفوظة ما دام ملفك عامًا.`)
      : uiText('No resume is public now. Visitors no longer see Download Resume.','لا توجد سيرة عامة الآن. لن يرى الزوار زر تنزيل السيرة.'),true);
  },{refresh:false});
}
function deleteResume(row) {
  const active = row.id === resumeStore.active?.id;
  const warning = uiText(`Delete “${row.title}”? This cannot be undone.`,`هل تحذف «${row.title}»؟ لا يمكن التراجع عن ذلك.`)
    + (row.is_public ? ' ' + uiText('It is your public resume, so visitors will no longer see a resume.','إنها سيرتك العامة، فلن يرى الزوار أي سيرة بعد الآن.') : '')
    + (active && isResumeStudioDirty() ? ' ' + uiText('Your unsaved changes to it are deleted too.','وستُحذف تغييراتك غير المحفوظة عليها أيضًا.') : '');
  if (!window.confirm(warning)) return;
  return runResumeTool(async owner => {
    await resumeRpc('delete_resume',{p_id:row.id,p_expected_revision:row.revision});
    removeResumeDraftKey(resumeDraftKeyV2(owner,row.id));
    const store = await loadResumeStore(owner);
    if (!resumeStoreActive() || resumeStore.userId !== owner) return;
    if (store.mode !== 'multi') throw Object.assign(new Error('Resume storage changed.'),{kind:'MISSING'});
    resumeStore.resumes = store.resumes; resumeStore.legacy = store.legacy;
    rsTools.expanded = '';
    if (active) {
      const next = pickActiveResume(store.resumes);
      resumeNewDefaults = next ? null : {public:false,language:row.locale};
      loadResumeIntoStudio(next ? await fetchResumeRow(next.id) : null);
    }
    if (row.is_public) refreshResumeProfile(owner).catch(() => {});
    productStatus('resumeStatus',uiText(`Deleted “${row.title}”.`,`حُذفت «${row.title}».`),true);
  },{refresh:false});
}

/* ---------- portfolio items for one section (phase 3E) ---------- */
function rsItemText(key,row) {
  const locale = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  const describe = {
    projects:item => [item.title,(item.tags || []).join(' · ')], labs:item => [item.title,(item.tags || []).join(' · ')],
    education:item => [item.institution,[item.degree,item.field_of_study].filter(Boolean).join(' · ')],
    certificates:item => [item.name,[item.organization,formatResumeDate(item.certificate_date,locale)].filter(Boolean).join(' · ')],
    achievements:item => [item.title,formatResumeDate(item.badge_date,locale)],
    learning:item => [formatResumeDate(item.post_date,locale,true),cleanResumeText(item.content,90)]
  };
  return describe[key](row);
}
function rsRowSeen(row) { return typeof row.updated_at === 'string' ? row.updated_at : typeof row.created_at === 'string' ? row.created_at : undefined; }
function rsSourceChanged(item,row) {
  const seen = Date.parse(item.seen || ''); const updated = Date.parse(rsRowSeen(row) || '');
  return Number.isFinite(seen) && Number.isFinite(updated) && updated - seen > 1000;
}
function rsImportsOf(key) {
  const table = RESUME_IMPORT_TABLES[key];
  return resumeOptions.imports.filter(item => item.table === table);
}
function rsChangeImports(change) {
  change(resumeOptions.imports);
  resumeOptions.imports = normalizeResumeImports(resumeOptions.imports);
  resumeEdited(); renderResumeSidebar();
}
function setResumeSectionChosen(key,on) {
  const table = RESUME_IMPORT_TABLES[key];
  if (on) {
    // Start from what the page shows now, so turning this on changes nothing visible.
    if (!rsImportsOf(key).some(item => !item.hidden)) {
      const shown = resumeDocumentSections(resumeSnapshot,{...resumeOptions,selected:resumeOptions.selected.filter(item => item !== key),onePage:false})[key] || [];
      shown.forEach(row => {
        const id = String(row.id).toLowerCase();
        const existing = resumeOptions.imports.find(item => item.table === table && item.id === id);
        if (existing) delete existing.hidden; else resumeOptions.imports.push({table,id,seen:rsRowSeen(row)});
      });
    }
    resumeOptions.selected = [...new Set([...resumeOptions.selected,key])];
  } else resumeOptions.selected = resumeOptions.selected.filter(item => item !== key);
  resumeOptions.imports = normalizeResumeImports(resumeOptions.imports);
  renderResumeEditor(false); renderResumeSidebar(); resumeEdited();
  productStatus('resumeStatus',on ? uiText('Choose the items this resume shows.','اختر العناصر التي تعرضها هذه السيرة.') : uiText('This section shows your newest items again.','يعرض هذا القسم أحدث عناصرك من جديد.'),true);
}
function resumeImportEditor(host,key) {
  const chosen = resumeOptions.selected.includes(key);
  host.append(rsEl('p',{class:'rs-help',text:uiText('These come from your portfolio. Choose what this resume shows and, if you like, shorter text for this resume only. Your portfolio does not change.','هذه من ملفك. اختر ما تعرضه هذه السيرة، ونصًا أقصر لها وحدها إن شئت. ملفك لا يتغير.')}));
  host.append(rsToggle(uiText('Choose items for this resume','اختر العناصر لهذه السيرة'),chosen,checked => setResumeSectionChosen(key,checked),
    {hint:chosen ? uiText('Only the checked items print, in this order.','تُطبع العناصر المحددة فقط وبهذا الترتيب.') : uiText('Off: your newest items print automatically.','عند الإيقاف: تُطبع أحدث عناصرك تلقائيًا.')}));
  if (!chosen) { resumePortfolioList(host,key,{note:false}); return; }
  const rows = resumeSnapshot.sections[key] || [];
  const search = rsEl('input',{type:'search',dir:'auto',class:'rs-pick-search',value:rsTools.query[key] || '',placeholder:uiText('Search these items','ابحث في هذه العناصر'),'aria-label':uiText('Search items','ابحث في العناصر')});
  const filter = rsEl('div',{class:'rs-seg rs-pick-filter',role:'group','aria-label':uiText('Show','عرض')});
  [['all',uiText('All','الكل')],['on',uiText('On this resume','في هذه السيرة')],['off',uiText('Not on it','ليست فيها')]].forEach(([value,label]) => {
    filter.append(rsEl('button',{type:'button','aria-pressed':String((rsTools.filter[key] || 'all') === value),dataset:{rsFilter:value},text:label,onclick:() => { rsTools.filter[key] = value; filter.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.rsFilter === value))); renderList(); }}));
  });
  const list = rsEl('ol',{class:'rs-pick-list','aria-live':'polite'});
  const empty = rsEl('p',{class:'rs-empty',hidden:true});
  search.addEventListener('input',() => { rsTools.query[key] = search.value; renderList(); });
  host.append(rsEl('div',{class:'rs-pick-tools'},search,filter),list,empty);
  function renderList(focus) {
    const query = normalizeResumeTerm(rsTools.query[key] || '').trim();
    const mode = rsTools.filter[key] || 'all';
    const byId = new Map(rows.map(row => [String(row.id).toLowerCase(),row]));
    const imports = rsImportsOf(key);
    const on = imports.filter(item => !item.hidden && byId.has(item.id));
    const missing = imports.filter(item => !byId.has(item.id));
    const onIds = new Set(on.map(item => item.id));
    const off = rows.filter(row => !onIds.has(String(row.id).toLowerCase()));
    const matches = row => !query || normalizeResumeTerm(rsItemText(key,row).join(' ')).includes(query);
    list.replaceChildren();
    if (mode !== 'off') on.forEach((item,index) => { const row = byId.get(item.id); if (matches(row)) list.append(renderPick(row,item,{index,count:on.length})); });
    if (mode !== 'on') off.forEach(row => { if (matches(row)) list.append(renderPick(row,imports.find(item => item.id === String(row.id).toLowerCase()) || null)); });
    if (mode !== 'off' && !query) missing.forEach(item => list.append(renderMissing(item)));
    empty.hidden = Boolean(list.childElementCount);
    empty.textContent = rows.length ? uiText('Nothing matches.','لا توجد نتائج مطابقة.') : uiText('Nothing in this part of your portfolio yet.','لا يوجد شيء في هذا الجزء من ملفك بعد.');
    if (!on.length && rows.length) list.prepend(rsEl('li',{class:'rs-pick-note'},uiText('No item is checked, so this section stays off the page.','لم يُحدد أي عنصر، لذا لا يظهر هذا القسم في الصفحة.')));
    if (focus) list.querySelector(`[data-rs-pick="${CSS.escape(focus)}"]`)?.focus();
  }
  function renderPick(row,item,{index = -1,count = 0} = {}) {
    const id = String(row.id).toLowerCase(); const [title,meta] = rsItemText(key,row); const [titleField,textField] = RESUME_IMPORT_FIELDS[key];
    const isOn = Boolean(item && !item.hidden);
    const preview = textField && key !== 'learning' ? cleanResumeText(item?.overrides?.description || row[textField] || '',140) : '';
    // Every change normalizes the list into new objects: look the entry up each time.
    const current = () => rsImportsOf(key).find(entry => entry.id === id);
    const checkbox = rsEl('input',{type:'checkbox',checked:isOn,dataset:{rsPick:`check:${id}`}});
    checkbox.addEventListener('change',() => {
      rsChangeImports(imports => {
        const existing = imports.find(entry => entry.table === RESUME_IMPORT_TABLES[key] && entry.id === id);
        if (checkbox.checked) { if (existing) delete existing.hidden; else imports.push({table:RESUME_IMPORT_TABLES[key],id,seen:rsRowSeen(row)}); }
        else if (existing?.overrides) existing.hidden = true; // keeps this resume's text for later
        else if (existing) imports.splice(imports.indexOf(existing),1);
      });
      renderList(`check:${id}`);
    });
    const li = rsEl('li',{class:'rs-pick' + (isOn ? ' is-on' : '')});
    li.append(rsEl('label',{class:'rs-pick-main'},checkbox,rsEl('span',{},rsEl('strong',{dir:'auto',text:item?.overrides?.title || title || '—'}),meta ? rsEl('small',{dir:'auto',text:meta}) : null,preview ? rsEl('small',{class:'rs-pick-preview',dir:'auto',text:preview}) : null)));
    const badges = rsEl('div',{class:'rs-pick-badges'});
    if (item?.overrides) badges.append(rsEl('span',{class:'rs-badge is-quiet',text:uiText('Edited for this resume','معدّلة لهذه السيرة')}));
    const changed = item && rsSourceChanged(item,row);
    if (changed) badges.append(rsEl('span',{class:'rs-badge is-warn',text:uiText('Changed in your portfolio','تغيّرت في ملفك')}));
    if (badges.childElementCount) li.append(badges);
    const tools = rsEl('div',{class:'rs-pick-tools-row'});
    if (isOn) {
      const move = step => rsChangeImports(imports => {
        const visible = imports.filter(entry => entry.table === RESUME_IMPORT_TABLES[key] && !entry.hidden && rows.some(row => String(row.id).toLowerCase() === entry.id));
        const self = visible.find(entry => entry.id === id); const other = visible[visible.indexOf(self) + step]; if (!self || !other) return;
        const a = imports.indexOf(self); const b = imports.indexOf(other);
        [imports[a],imports[b]] = [imports[b],imports[a]];
      });
      tools.append(rsEl('button',{type:'button',class:'rs-icon-btn',dataset:{rsPick:`up:${id}`},disabled:index <= 0,'aria-label':uiText(`Move up: ${title}`,`نقل لأعلى: ${title}`),onclick:() => { move(-1); renderList(`up:${id}`); }},rsIcon('up')),
        rsEl('button',{type:'button',class:'rs-icon-btn',dataset:{rsPick:`down:${id}`},disabled:index >= count - 1,'aria-label':uiText(`Move down: ${title}`,`نقل لأسفل: ${title}`),onclick:() => { move(1); renderList(`down:${id}`); }},rsIcon('down')));
      const editOpen = rsTools.editing === `${key}:${id}`;
      tools.append(rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet',dataset:{rsPick:`edit:${id}`},'aria-expanded':String(editOpen),onclick:() => { rsTools.editing = editOpen ? '' : `${key}:${id}`; renderList(`edit:${id}`); }},rsIcon('pen'),rsEl('span',{text:uiText('Text for this resume','نص هذه السيرة')})));
      if (changed) {
        tools.append(rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet',dataset:{rsPick:`seen:${id}`},onclick:() => { rsChangeImports(() => { const entry = current(); if (entry) entry.seen = rsRowSeen(row); }); renderList(`check:${id}`); }},rsIcon('check'),rsEl('span',{text:uiText('Mark as reviewed','تمت المراجعة')})));
        if (item.overrides) tools.append(rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet',dataset:{rsPick:`refresh:${id}`},onclick:() => { rsChangeImports(() => { const entry = current(); if (entry) { delete entry.overrides; entry.seen = rsRowSeen(row); } }); renderList(`check:${id}`); }},rsIcon('upload'),rsEl('span',{text:uiText('Use the new portfolio text','استخدم النص الجديد من الملف')})));
      }
      li.append(tools);
      if (editOpen) {
        const fields = rsEl('div',{class:'rs-pick-edit'});
        const setOverride = (field,value,max) => rsChangeImports(() => {
          const entry = current(); if (!entry) return;
          const text = cleanResumeText(value,max);
          entry.overrides = {...(entry.overrides || {})};
          if (text) entry.overrides[field] = text; else delete entry.overrides[field];
          if (!Object.keys(entry.overrides).length) delete entry.overrides;
        });
        if (titleField) fields.append(rsField(uiText('Title on this resume','العنوان في هذه السيرة'),item.overrides?.title || '',value => setOverride('title',value,160),{maxLength:160,wide:true,placeholder:row[titleField] || ''}));
        fields.append(rsField(uiText('Description on this resume','الوصف في هذه السيرة'),item.overrides?.description || '',value => setOverride('description',value,900),{area:true,rows:4,maxLength:900,wide:true,placeholder:cleanResumeText(row[textField],300)}));
        fields.append(rsEl('p',{class:'rs-hint',text:uiText('Leave a field empty to use your portfolio text.','اترك الحقل فارغًا لاستخدام نص ملفك.')}));
        if (item.overrides) fields.append(rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet',dataset:{rsPick:`reset:${id}`},onclick:() => { rsChangeImports(() => { const entry = current(); if (entry) { delete entry.overrides; entry.seen = rsRowSeen(row); } }); rsTools.editing = ''; renderList(`edit:${id}`); }},rsIcon('x'),rsEl('span',{text:uiText('Use portfolio text','استخدم نص الملف')})));
        li.append(fields);
      }
    }
    return li;
  }
  function renderMissing(item) {
    return rsEl('li',{class:'rs-pick is-missing'},rsEl('div',{class:'rs-pick-main'},rsIcon('alert'),rsEl('span',{},rsEl('strong',{dir:'auto',text:item.overrides?.title || uiText('Removed item','عنصر محذوف')}),
      rsEl('small',{text:uiText('No longer in your portfolio, so it is left out of this resume.','لم يعد في ملفك، لذا لا يظهر في هذه السيرة.')}))),
    rsEl('div',{class:'rs-pick-tools-row'},rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet rs-danger',onclick:() => { rsChangeImports(imports => imports.splice(imports.indexOf(item),1)); renderList(); }},rsIcon('trash'),rsEl('span',{text:uiText('Remove from this resume','إزالة من هذه السيرة')}))));
  }
  renderList();
}

/* ---------- export ---------- */
function resumeExportBaseName() {
  return [resumeSnapshot.profile.display_name || resumeSnapshot.profile.username,resumeOptions.targetRole || 'Resume']
    .map(value => cleanResumeText(value,80).replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')).filter(Boolean).join('-') || 'Deviloq-Resume';
}
// The printed page as plain text: same sections, order and items, links written out.
function resumePlainText() {
  const options = normalizeResumeSettings(resumeOptions);
  const doc = new DOMParser().parseFromString(buildResumeStudioDocument(resumeSnapshot,options),'text/html');
  const locale = doc.documentElement.lang === 'ar' ? 'ar' : 'en';
  doc.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  const clean = value => String(value || '').replace(/[\u2066-\u2069]/g,'').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').trim();
  const text = element => clean(element?.textContent);
  const linkText = anchor => {
    const label = text(anchor); const href = anchor.getAttribute('href') || '';
    return href && !label.includes(href.replace(/^https?:\/\//,'').replace(/\/$/,'')) ? `${label} ${href}`.trim() : label;
  };
  const lines = [];
  const header = doc.querySelector('header');
  if (header) {
    lines.push(text(header.querySelector('h1')));
    const specialty = text(header.querySelector('.specialty')); if (specialty) lines.push(specialty);
    const contacts = [...header.querySelectorAll('.contacts > *')].map(element => element.tagName === 'A' ? linkText(element) : text(element)).filter(Boolean);
    if (contacts.length) lines.push(...contacts);
    lines.push('');
  }
  doc.querySelectorAll('main > section').forEach(section => {
    const heading = section.querySelector(':scope > h2');
    lines.push(text(heading).toLocaleUpperCase(locale));
    [...section.children].filter(child => child !== heading).forEach(child => {
      if (child.tagName === 'ARTICLE') {
        [...child.children].forEach(part => {
          if (part.tagName === 'UL') part.querySelectorAll('li').forEach(li => lines.push('• ' + text(li)));
          else if (part.classList.contains('item-link')) { const anchor = part.querySelector('a'); if (anchor) lines.push(anchor.getAttribute('href')); }
          else if (text(part)) lines.push(text(part));
        });
        lines.push('');
      } else {
        const anchor = child.querySelector('a');
        lines.push(anchor && child.children.length === 1 ? linkText(anchor) : text(child));
      }
    });
    lines.push('');
  });
  const footer = doc.querySelector('footer a');
  if (footer) lines.push(linkText(footer));
  return lines.join('\n').replace(/\n{3,}/g,'\n\n').trim() + '\n';
}
// A complete copy of this resume (owner data, private settings included): the same
// shape the server stores, so it imports back without loss.
function resumeBackupJSON() {
  const options = normalizeResumeSettings(resumeOptions);
  const locale = getResumeDocumentLocale(resumeSnapshot,options);
  const payload = resumeOptionsToPayload(options,resumeStore.active,locale);
  return {format:RS_BACKUP_FORMAT,version:1,exportedAt:new Date().toISOString(),
    resume:{title:resumeStore.active?.title || defaultResumeTitle(locale),locale:payload.p_locale,template:payload.p_template,design:payload.p_design,content:payload.p_content}};
}
// JSON Resume (jsonresume.org, schema v1.0.0): what this resume shows, nothing hidden.
function resumeJSONResume() {
  const options = normalizeResumeSettings(resumeOptions);
  const {profile} = resumeSnapshot;
  const on = key => options.included.includes(key);
  const sections = resumeDocumentSections(resumeSnapshot,options);
  const links = getProfileSocialLinks(profile);
  const day = value => /^\d{4}-\d{2}-\d{2}/.test(String(value || '')) ? String(value).slice(0,10) : undefined;
  const url = value => safeHttpUrl(value || '') || undefined;
  const lines = value => String(value || '').split(/\r?\n/).map(line => line.replace(/^[•\-*]\s*/,'').trim()).filter(Boolean);
  const github = getGitHubUsernameForProfile(profile);
  const skills = [...options.prioritySkills,...(Array.isArray(profile.tech_stack) ? profile.tech_stack : [])].filter(item => typeof item === 'string' && item.trim());
  const uniqueSkills = [...new Map(skills.map(item => [item.toLocaleLowerCase(),item.trim()])).values()];
  return {
    $schema:'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
    basics:{name:profile.display_name || profile.username,label:options.targetRole || undefined,url:buildPublicPortfolioURL(profile.username),
      email:options.email && links.email ? links.email : undefined,
      summary:on('summary') ? (options.summary || profile.bio || profile.description || undefined) : undefined,
      profiles:[options.github && links.github ? {network:'GitHub',username:github || undefined,url:links.github} : null,
        options.linkedin && links.linkedin ? {network:'LinkedIn',url:links.linkedin} : null].filter(Boolean)},
    work:on('experience') ? options.experience.map(item => ({name:item.organization || undefined,position:item.role || undefined,location:item.location || undefined,
      startDate:item.start || undefined,endDate:item.current ? undefined : item.end || undefined,highlights:lines(item.highlights)})) : [],
    education:on('education') ? sections.education.map(item => ({institution:item.institution || undefined,area:item.field_of_study || undefined,studyType:item.degree || undefined,
      startDate:day(item.start_date),endDate:day(item.graduation_date),score:item.gpa ? String(item.gpa) : undefined})) : [],
    skills:on('skills') ? uniqueSkills.map(name => ({name})) : [],
    projects:on('projects') ? sections.projects.map(item => ({name:item.title || undefined,description:item.description || undefined,url:url(item.link),keywords:Array.isArray(item.tags) ? item.tags : undefined})) : [],
    certificates:on('certificates') ? sections.certificates.map(item => ({name:item.name || undefined,issuer:item.organization || undefined,date:day(item.certificate_date)})) : [],
    awards:on('achievements') ? sections.achievements.map(item => ({title:item.title || undefined,date:day(item.badge_date),summary:item.description || undefined})) : [],
    meta:{version:'v1.0.0',lastModified:new Date().toISOString()}
  };
}
async function copyResumeText(value,what) {
  try {
    await navigator.clipboard.writeText(value);
    productStatus('resumeStatus',uiText(`${what} copied. Paste it where you need it.`,`نُسخ ${what}. الصقه حيث تحتاج.`),true);
    return true;
  } catch {
    productStatus('resumeStatus',uiText('Could not copy on this device.','تعذّر النسخ على هذا الجهاز.'));
    return false;
  }
}
// The Android app's WebView ignores downloads: the app saves through the system
// "Save to" picker (DeviloqNative.saveTextFile). An app build without that method
// falls back to the clipboard.
async function saveResumeFileNative(plugin,text,fileName,type,what) {
  if (typeof plugin.saveTextFile !== 'function') return copyResumeText(text,what);
  try {
    const result = await plugin.saveTextFile({text,fileName,mimeType:type.startsWith('application/json') ? 'application/json' : 'text/plain'});
    if (result?.saved) productStatus('resumeStatus',uiText(`Saved ${fileName}.`,`حُفظ ${fileName}.`),true);
    else productStatus('resumeStatus',uiText('Not saved.','لم يُحفظ.'),true);
    return Boolean(result?.saved);
  } catch (error) {
    if (error?.code === 'UNIMPLEMENTED') return copyResumeText(text,what);
    productStatus('resumeStatus',uiText('Could not save the file on this device.','تعذّر حفظ الملف على هذا الجهاز.'));
    return false;
  }
}
function downloadResumeFile(text,fileName,type,what) {
  const native = getNativePlugin('DeviloqNative');
  if (native) return saveResumeFileNative(native,text,fileName,type,what);
  const url = URL.createObjectURL(new Blob([text],{type}));
  const anchor = rsEl('a',{href:url,download:fileName,hidden:true});
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url),1000);
  productStatus('resumeStatus',uiText(`Downloaded ${fileName}.`,`نُزّل ${fileName}.`),true);
  return true;
}
async function runResumeExport(kind) {
  if (!resumeSnapshot || !resumeOptions) return;
  const base = resumeExportBaseName();
  if (kind === 'txt') downloadResumeFile(resumePlainText(),`${base}.txt`,'text/plain;charset=utf-8',uiText('The plain text','النص العادي'));
  else if (kind === 'copy') await copyResumeText(resumePlainText(),uiText('The plain text','النص العادي'));
  else if (kind === 'backup') downloadResumeFile(JSON.stringify(resumeBackupJSON(),null,2),`${base}.deviloq.json`,'application/json',uiText('The backup','النسخة الاحتياطية'));
  else if (kind === 'jsonresume') downloadResumeFile(JSON.stringify(resumeJSONResume(),null,2),`${base}.resume.json`,'application/json',uiText('The JSON Resume file','ملف JSON Resume'));
}
function renderResumeExport() {
  const host = rs$('rsExportBody'); if (!host) return;
  host.replaceChildren();
  if (rsTools.exportView === 'import') { renderResumeImport(host); return; }
  const item = (kind,icon,label,detail) => rsEl('button',{type:'button',class:'rs-menu-item',dataset:{rsExport:kind},onclick:() => { if (kind === 'import') { rsTools.exportView = 'import'; renderResumeExport(); host.querySelector('input[type=file]')?.focus(); } else runResumeExport(kind); }},
    rsIcon(icon),rsEl('span',{},rsEl('strong',{text:label}),rsEl('small',{text:detail})));
  const native = Boolean(getNativePlugin('DeviloqNative'));
  host.append(rsEl('div',{class:'rs-menu'},
    item('txt','file',uiText('Plain text (.txt)','نص عادي (.txt)'),uiText('For job forms that ask you to paste your resume.','لنماذج التوظيف التي تطلب لصق السيرة.')),
    item('copy','copy',uiText('Copy plain text','انسخ النص العادي'),uiText('The same text, straight to the clipboard.','النص نفسه، مباشرة إلى الحافظة.')),
    item('backup','save',uiText('Backup (JSON)','نسخة احتياطية (JSON)'),uiText('Everything in this resume, to import later.','كل ما في هذه السيرة، لاستيرادها لاحقًا.')),
    item('jsonresume','code','JSON Resume',uiText('The open jsonresume.org format, with what this resume shows.','صيغة jsonresume.org المفتوحة، بما تعرضه هذه السيرة.')),
    item('import','upload',uiText('Import from JSON…','استيراد من JSON…'),uiText('A Deviloq backup or a JSON Resume file. You see a preview first.','نسخة Deviloq احتياطية أو ملف JSON Resume. ترى معاينة أولًا.'))));
  if (native) host.append(rsEl('p',{class:'rs-pop-note',text:uiText('In the app, you choose where each file is saved.','في التطبيق تختار مكان حفظ كل ملف.')}));
}

/* ---------- import ---------- */
const RS_JSONRESUME_KEYS = ['$schema','basics','work','volunteer','education','awards','certificates','publications','skills','languages','interests','references','projects','meta'];
function shortenedImportNote(summary,results) {
  const long = (value,max) => typeof value === 'string' && value.trim().length > max;
  return long(summary,1200) || results.some(value => long(value,900))
    ? uiText('Some text is longer than a resume field holds (1200 characters for the summary, 900 per experience) and will be shortened.','بعض النصوص أطول مما يتسع له الحقل (1200 حرف للملخص و900 لكل خبرة) وسيُختصر.') : '';
}
// Reads a JSON text into a candidate resume, or throws an Error with a message for the owner.
function parseResumeImport(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error(uiText('Choose a file or paste JSON first.','اختر ملفًا أو الصق JSON أولًا.'));
  if (new Blob([text]).size > RS_IMPORT_MAX_BYTES) throw new Error(uiText('This file is larger than 256 KB, too large for a resume.','هذا الملف أكبر من 256 كيلوبايت، وهو كبير جدًا على سيرة.'));
  let data;
  try { data = JSON.parse(text); } catch { throw new Error(uiText('This is not valid JSON.','هذا ليس JSON صالحًا.')); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(uiText('This JSON is not a resume.','هذا الـJSON ليس سيرة ذاتية.'));
  const notes = [];
  const own = (object,key) => Object.hasOwn(object,key) ? object[key] : undefined;
  const ownedIds = new Set(Object.values(resumeSnapshot.sections).flat().map(row => String(row?.id || '').toLowerCase()));
  if (own(data,'format') === RS_BACKUP_FORMAT) {
    if (own(data,'version') !== 1) throw new Error(uiText('This backup was made by a newer version of Deviloq. Update the app, then try again.','صُنعت هذه النسخة بإصدار أحدث من Deviloq. حدّث التطبيق ثم حاول مجددًا.'));
    const resume = own(data,'resume');
    if (!resume || typeof resume !== 'object' || Array.isArray(resume)) throw new Error(uiText('This backup has no resume in it.','لا تحتوي هذه النسخة على سيرة.'));
    const unknown = Object.keys(data).filter(key => !['format','version','exportedAt','resume'].includes(key)).length
      + Object.keys(resume).filter(key => !['title','locale','template','design','content'].includes(key)).length;
    if (unknown) notes.push(uiText(`${unknown} unknown field${unknown === 1 ? '' : 's'} ignored.`,`تُجوهل ${unknown} من الحقول غير المعروفة.`));
    const content = own(resume,'content') && typeof resume.content === 'object' && !Array.isArray(resume.content) ? resume.content : {};
    const options = resumeRowToOptions({locale:own(resume,'locale'),template:own(resume,'template'),design:own(resume,'design'),content,is_public:false});
    const before = options.imports.length;
    // Items of someone else's portfolio (or deleted ones) are not this owner's to show.
    options.imports = options.imports.filter(item => ownedIds.has(item.id));
    if (options.imports.length < before) notes.push(uiText(`${before - options.imports.length} portfolio item${before - options.imports.length === 1 ? '' : 's'} not in your portfolio left out.`,`تُرك ${before - options.imports.length} من عناصر ليست في ملفك.`));
    const longText = shortenedImportNote(content.summary,Array.isArray(content.experience) ? content.experience.map(item => item?.highlights) : []);
    if (longText) notes.push(longText);
    if (Array.isArray(content.experience) && content.experience.length > 6) notes.push(uiText('Only the first 6 experience entries are kept.','تُحفظ أول 6 خبرات فقط.'));
    return {kind:'backup',title:cleanResumeText(typeof resume.title === 'string' ? resume.title : '',80),options,notes};
  }
  const looksLikeJSONResume = ['basics','work','skills'].some(key => own(data,key) !== undefined);
  if (!looksLikeJSONResume) throw new Error(uiText('This is neither a Deviloq backup nor a JSON Resume file.','هذا ليس نسخة Deviloq احتياطية ولا ملف JSON Resume.'));
  const basics = own(data,'basics') && typeof data.basics === 'object' && !Array.isArray(data.basics) ? data.basics : {};
  const str = value => typeof value === 'string' ? value : '';
  const month = value => { const match = /^(\d{4})-(\d{2})/.exec(str(value)); return match ? `${match[1]}-${match[2]}` : ''; };
  const work = Array.isArray(own(data,'work')) ? data.work.filter(item => item && typeof item === 'object' && !Array.isArray(item)) : [];
  const skills = (Array.isArray(own(data,'skills')) ? data.skills : []).flatMap(item => item && typeof item === 'object' ? [str(item.name),...(Array.isArray(item.keywords) ? item.keywords.map(str) : [])] : [str(item)]).filter(Boolean);
  const experience = work.map(item => ({role:str(item.position),organization:str(item.name) || str(item.company),location:str(item.location),start:month(item.startDate),
    end:month(item.endDate),current:Boolean(month(item.startDate)) && !month(item.endDate),
    highlights:(Array.isArray(item.highlights) ? item.highlights.map(str).filter(Boolean) : []).join('\n') || str(item.summary)}));
  const summary = str(basics.summary);
  const arabic = (s => (s.match(/[\u0600-\u06ff]/g) || []).length > (s.match(/[a-z]/gi) || []).length)([str(basics.label),summary,...experience.map(item => item.role + ' ' + item.highlights)].join(' '));
  const options = normalizeResumeSettings({language:arabic ? 'ar' : 'en',targetRole:str(basics.label),summary,prioritySkills:skills,experience:experience.map((item,index) => ({id:`experience-import-${index}`,...item}))});
  const longText = shortenedImportNote(summary,experience.map(item => item.highlights));
  if (longText) notes.push(longText);
  if (work.length > 6) notes.push(uiText('Only the first 6 work entries are kept.','تُحفظ أول 6 أعمال فقط.'));
  if (skills.length > 40) notes.push(uiText('Only the first 40 skills are kept.','تُحفظ أول 40 مهارة فقط.'));
  const portfolioOnly = ['education','projects','certificates','awards','publications','volunteer','languages','interests','references'].filter(key => Array.isArray(own(data,key)) && data[key].length);
  if (portfolioOnly.length) notes.push(uiText(`Not imported: ${portfolioOnly.join(', ')}. These parts come from your portfolio; add them there.`,`لم تُستورد: ${portfolioOnly.join('، ')}. هذه الأجزاء تأتي من ملفك؛ أضفها هناك.`));
  const unknown = Object.keys(data).filter(key => !RS_JSONRESUME_KEYS.includes(key)).length;
  if (unknown) notes.push(uiText(`${unknown} unknown field${unknown === 1 ? '' : 's'} ignored.`,`تُجوهل ${unknown} من الحقول غير المعروفة.`));
  notes.push(uiText('Contact details and links stay as in your portfolio.','تبقى بيانات التواصل والروابط كما في ملفك.'));
  return {kind:'jsonresume',title:cleanResumeText(str(basics.label) || str(basics.name),80),options,notes};
}
function renderResumeImport(host) {
  const back = rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet',onclick:() => { rsTools.exportView = 'menu'; rsTools.candidate = null; rsTools.importError = ''; renderResumeExport(); rs$('rsExportBody').querySelector('[data-rs-export="import"]')?.focus(); }},rsIcon('back','rs-flip'),rsEl('span',{text:uiText('Back','رجوع')}));
  host.append(back);
  if (!rsTools.candidate) {
    const file = rsEl('input',{type:'file',accept:'.json,application/json'});
    const paste = rsEl('textarea',{rows:5,dir:'ltr',spellcheck:'false',maxLength:RS_IMPORT_MAX_BYTES});
    const preview = async () => {
      try {
        let text = paste.value;
        if (file.files?.[0]) {
          if (file.files[0].size > RS_IMPORT_MAX_BYTES) throw new Error(uiText('This file is larger than 256 KB, too large for a resume.','هذا الملف أكبر من 256 كيلوبايت، وهو كبير جدًا على سيرة.'));
          text = await file.files[0].text();
        }
        rsTools.candidate = parseResumeImport(text); rsTools.importError = '';
      } catch (error) { rsTools.candidate = null; rsTools.importError = error.message; }
      renderResumeExport();
      (rs$('rsExportBody').querySelector('[data-rs-import-focus]') || rs$('rsExportBody').querySelector('[role=alert]'))?.focus();
    };
    // Element.append() writes null as the text "null", so the optional error is spread in.
    host.append(rsEl('label',{class:'rs-fld'},rsEl('span',{text:uiText('JSON file','ملف JSON')}),file),
      rsEl('label',{class:'rs-fld'},rsEl('span',{text:uiText('Or paste JSON','أو الصق JSON')}),paste),
      ...(rsTools.importError ? [rsEl('p',{class:'rs-note rs-import-error',role:'alert',tabindex:'-1',text:rsTools.importError})] : []),
      rsEl('button',{type:'button',class:'rs-btn rs-btn-solid',onclick:preview,text:uiText('Preview','معاينة')}));
    return;
  }
  const {options,notes,title,kind} = rsTools.candidate;
  const rows = [
    [uiText('Format','الصيغة'),kind === 'backup' ? uiText('Deviloq backup','نسخة Deviloq احتياطية') : 'JSON Resume'],
    [uiText('Name','الاسم'),title || '—'],[uiText('Language','اللغة'),rsLanguageName(options.language || 'en')],[uiText('Template','القالب'),rsTemplateName(options.layout)],
    [uiText('Target role','الدور المستهدف'),options.targetRole || '—'],[uiText('Summary','الملخص'),options.summary ? cleanResumeText(options.summary,160) + (options.summary.length > 160 ? '…' : '') : '—'],
    [uiText('Skills','المهارات'),String(options.prioritySkills.length)],
    [uiText('Experience','الخبرة'),options.experience.map(item => [item.role,item.organization].filter(Boolean).join(' — ')).join('\n') || '—']
  ];
  if (kind === 'backup') rows.push([uiText('Portfolio items chosen','عناصر الملف المختارة'),String(options.imports.filter(item => !item.hidden).length)]);
  const dl = rsEl('dl',{class:'rs-import-preview'});
  rows.forEach(([term,value]) => dl.append(rsEl('dt',{text:term}),rsEl('dd',{dir:'auto',text:value})));
  host.append(rsEl('h5',{class:'rs-import-title',tabindex:'-1',dataset:{rsImportFocus:''},text:uiText('Preview','المعاينة')}),dl);
  if (notes.length) host.append(rsEl('ul',{class:'rs-import-notes'},...notes.map(note => rsEl('li',{text:note}))));
  const multi = resumeStoreActive();
  const full = resumeStore.resumes.length >= RESUME_STORE_LIMIT;
  const actions = rsEl('div',{class:'rs-r-form-actions'});
  if (multi) actions.append(rsEl('button',{type:'button',class:'rs-btn rs-btn-solid',disabled:full || rsTools.busy,onclick:importResumeAsNew,text:uiText('Import as a new resume','استيراد كسيرة جديدة')}));
  actions.append(rsEl('button',{type:'button',class:multi ? 'rs-btn' : 'rs-btn rs-btn-solid',onclick:replaceResumeFromImport,text:uiText('Replace this resume’s content','استبدال محتوى هذه السيرة')}));
  host.append(actions,rsEl('p',{class:'rs-pop-note',text:multi
    ? uiText('A new resume starts private. Replacing changes only the editor; your saved resume stays as it is until you save.','السيرة الجديدة تبدأ خاصة. الاستبدال يغيّر المحرر فقط؛ وتبقى سيرتك المحفوظة كما هي حتى تحفظ.')
    : uiText('Replacing changes only the editor; your saved resume stays as it is until you save, and Discard changes brings it back.','الاستبدال يغيّر المحرر فقط؛ تبقى سيرتك المحفوظة كما هي حتى تحفظ، و«تجاهل التغييرات» يعيدها.')}));
  if (full && multi) host.append(rsEl('p',{class:'rs-pop-note',text:resumeStoreMessage('RESUME_LIMIT_REACHED')}));
}
// Visibility is never imported: the open resume keeps its own Public setting.
function replaceResumeFromImport() {
  const candidate = rsTools.candidate; if (!candidate || !resumeOwnerMode) return;
  if (!window.confirm(uiText('Replace the content in the editor with the imported resume? Your saved resume does not change until you save.','هل تستبدل محتوى المحرر بالسيرة المستوردة؟ لا تتغير سيرتك المحفوظة حتى تحفظ.'))) return;
  const imported = candidate.options;
  // Single-resume mode cannot store chosen portfolio items.
  resumeOptions = normalizeResumeSettings({...imported,public:resumeOptions.public,readiness:resumeOptions.readiness,
    ...(resumeImportsAvailable() ? {} : {imports:[],selected:[]})});
  rsTools.candidate = null; setResumeToolPanel('');
  rsUI.selected = 'header'; renderResumeControls(); renderResumePreview();
  productStatus('resumeStatus',uiText('Imported into the editor. Review it, then save. Discard changes brings back your saved resume.','استُوردت إلى المحرر. راجعها ثم احفظ. «تجاهل التغييرات» يعيد سيرتك المحفوظة.'),true);
}
function importResumeAsNew() {
  const candidate = rsTools.candidate; if (!candidate) return;
  if (resumeStore.resumes.length >= RESUME_STORE_LIMIT) { productStatus('resumeStatus',resumeStoreMessage('RESUME_LIMIT_REACHED')); return; }
  if (!leaveOpenResume()) return;
  return runResumeTool(async owner => {
    const options = normalizeResumeSettings({...candidate.options,public:false});
    const locale = options.language || 'en';
    const title = candidate.title || uiText('Imported resume','سيرة مستوردة');
    const created = await resumeRpc('create_resume',{p_title:title,...resumeOptionsToPayload(options,null,locale)});
    const row = await fetchResumeRow(created.id);
    if (!resumeStoreActive() || resumeStore.userId !== owner) return;
    rsTools.candidate = null;
    loadResumeIntoStudio(row);
    setResumeToolPanel('');
    productStatus('resumeStatus',uiText(`Imported as “${row.title}”, a new private resume.`,`استُوردت باسم «${row.title}»، سيرة جديدة خاصة.`),true);
  },{refresh:false});
}
