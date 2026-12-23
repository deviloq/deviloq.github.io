/* Resume Studio workspace, direction "Proof" (approved 2026-12-20).
   Loaded on first open by loadResumeWorkspace() in resume-studio.js, which keeps
   the data, drafts, guards, document builder, paginator, save and export.
   This file draws the workspace around them:
   - sections sidebar (order, add, hide; collapses to a rail; a drawer on phones)
   - one-section editor, writing straight into resumeOptions
   - the page stage: the laid-out iframe plus an overlay with the proof marks
     (selection bracket, numbered check notes, wavy underlines, ghost slots).
     The overlay sits outside the iframe, so nothing of it can print.
   - checks panel, page settings, templates, resume language and zoom.
   User text only ever goes through textContent / value. */

const RS_TEXT = {
  close:['Close Resume Studio','إغلاق استوديو السيرة الذاتية'], studio:['Resume Studio','استوديو السيرة الذاتية'], download:['Download Resume','تنزيل السيرة الذاتية'],
  resumeLanguage:['Resume language','لغة السيرة'], checks:['Checks','الفحص'], save:['Save','حفظ'], export:['Export PDF','تصدير PDF'], undo:['Undo','تراجع'], redo:['Redo','إعادة'], history:['Undo and redo','التراجع والإعادة'],
  discardChanges:['Discard changes','تجاهل التغييرات'], sections:['Sections','الأقسام'], collapse:['Collapse sections','طي الأقسام'], expand:['Expand sections','توسيع الأقسام'],
  closePanel:['Close','إغلاق'], notOnResume:['In your portfolio, not on this resume','في ملفك وليست في هذه السيرة'], pageArea:['Resume page','صفحة السيرة'],
  template:['Template','القالب'], pageSettings:['Page settings','إعدادات الصفحة'], textSize:['Text size','حجم الخط'], smaller:['Smaller text','خط أصغر'], larger:['Larger text','خط أكبر'],
  lineSpacing:['Line spacing','تباعد الأسطر'], tight:['Tight','ضيق'], normal:['Normal','عادي'], airy:['Airy','واسع'], margins:['Margins','الهوامش'],
  narrow:['Narrow','ضيقة'], normalM:['Normal','عادية'], wide:['Wide','واسعة'], paper:['Paper','الورق'], accent:['Accent','اللون'], onePage:['Fit to one page','ملاءمة صفحة واحدة'],
  onePageNote:['Uses 9 pt, tight spacing and narrow margins, and keeps your first entries.','يستخدم 9 نقاط وتباعدًا ضيقًا وهوامش ضيقة، ويبقي أول العناصر.'],
  zoom:['Zoom','التكبير'], fitPage:['Fit the whole page','ملاءمة الصفحة كاملة'], pagerLabel:['Pages','الصفحات'], prevPage:['Previous page','الصفحة السابقة'], nextPage:['Next page','الصفحة التالية'], zoomOut:['Zoom out','تصغير'], zoomIn:['Zoom in','تكبير'], fit:['Fit to width','ملاءمة العرض'],
  resumeChecks:['Resume checks','فحص السيرة'], compareJob:['Compare with a job description','قارن بوصف وظيفي'], jobDescription:['Job description','الوصف الوظيفي'],
  jobPlaceholder:['Paste the job description. It stays in this session and is not saved.','الصق الوصف الوظيفي. يبقى في هذه الجلسة ولا يُحفظ.'], analyze:['Analyze keyword match','حلّل تطابق الكلمات'],
  checksFine:['A local check on this device. It cannot promise how any applicant tracking system will rank you.','فحص محلي على هذا الجهاز. لا يضمن ترتيبك في أي نظام لفرز المتقدمين.'],
  page:['Page','الصفحة'], studioNav:['Resume Studio','استوديو السيرة الذاتية'], previewFrame:['Resume preview','معاينة السيرة الذاتية'],
  ledger:['Ledger','دفتر'], gather:['Gather','Gather'], compact:['Compact','مضغوط'], academic:['Academic','أكاديمي'],
  yourResumes:['Your resumes','سيرك الذاتية'], switchResumes:[', switch or manage resumes','، التبديل بين السير أو إدارتها'], public:['Public','عامة'], moreExport:['More export and import options','خيارات تصدير واستيراد أخرى'],
  exportImport:['Export and import','التصدير والاستيراد'],
  ultramarine:['Ultramarine','أزرق داكن'], teal:['Teal','أخضر مزرق'], purple:['Purple','بنفسجي'], blue:['Blue','أزرق']
};
const RS_SECTION_ICON = {header:'id',summary:'lines',experience:'case',education:'cap',skills:'star',projects:'code',certificates:'badge',labs:'flask',achievements:'flag',github:'branch',learning:'book'};
const RS_KIND = {projects:'--g-k-project',labs:'--g-k-lab',learning:'--g-k-note',certificates:'--g-k-cert',achievements:'--g-k-goal'};
const RS_ICONS = {
  back:'<path d="M15 18l-6-6 6-6"/>', down:'<path d="M6 9l6 6 6-6"/>', up:'<path d="M18 15l-6-6-6 6"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>',
  pdf:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', save:'<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>', fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  panel:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>', page:'<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>', shield:'<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-4.5"/>',
  eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', hide:'<path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.1 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 004.4-1.1"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', alert:'<path d="M12 8v5M12 16.5h.01"/><circle cx="12" cy="12" r="9"/>',
  id:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.7-1.6 1.8-2.4 3.2-2.4s2.5.8 3.2 2.4M14.5 10h3.5M14.5 13.5h3.5"/>',
  lines:'<path d="M5 6h14M5 10h14M5 14h10M5 18h7"/>', case:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12h18"/>',
  cap:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>', star:'<path d="M12 3l2.4 5.6L20 9l-4.3 3.9L17 19l-5-3-5 3 1.3-6.1L4 9l5.6-.4z"/>',
  code:'<path d="M9 8l-4 4 4 4M15 8l4 4-4 4"/>', badge:'<circle cx="12" cy="9" r="5"/><path d="M9 13.5L8 21l4-2 4 2-1-7.5"/>',
  flask:'<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/><path d="M7.5 15h9"/>', flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  branch:'<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 8v8M18 10c0 4-6 3-10 6"/>',
  book:'<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/>',
  undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>', redo:'<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
  dots:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
  pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
  upload:'<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>', file:'<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>'
};
const RS_SPACING_KEYS = ['tight','normal','airy'];
const RS_MARGIN_KEYS = ['narrow','normal','wide'];
const RS_MM = 96 / 25.4;
const rsUI = {mounted:false, editing:false, selected:'experience', openEntry:0, zoom:null, collapsed:false, panel:'', checksOpen:false,
  issues:[], markedIds:new Set(), segments:new Map(), focusIssue:'', observer:null, toastTimer:0, resumeRtl:false};
const rsPhone = window.matchMedia('(max-width: 760px)');
const rsReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const rsT = key => uiText(RS_TEXT[key][0],RS_TEXT[key][1]);
const rs$ = id => document.getElementById(id);

function rsIcon(name,className = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class',('rs-i ' + className).trim()); svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
  const use = document.createElementNS('http://www.w3.org/2000/svg','use'); use.setAttribute('href','#rs-i-' + name); svg.append(use);
  return svg;
}
function rsEl(tag,props = {},...children) {
  const element = document.createElement(tag);
  for (const [key,value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') element.className = value;
    else if (key === 'text') element.textContent = value;
    else if (key === 'dataset') Object.assign(element.dataset,value);
    else if (key.startsWith('on')) element.addEventListener(key.slice(2),value);
    else if (key in element && typeof value !== 'string') element[key] = value;
    else element.setAttribute(key,value === true ? '' : value);
  }
  element.append(...children.filter(child => child !== null && child !== undefined && child !== false));
  return element;
}

/* ---------- markup (static; text is filled by applyResumeWorkspaceText) ---------- */
const RS_MARKUP = `
<svg class="rs-sprite" aria-hidden="true" width="0" height="0">${Object.entries(RS_ICONS).map(([name,path]) => `<symbol id="rs-i-${name}" viewBox="0 0 24 24">${path}</symbol>`).join('')}</svg>
<div class="rs-app" id="rsApp">
  <header class="rs-top">
    <button type="button" class="rs-icon-btn" id="rsBack" data-rs-label="close"><svg class="rs-i rs-flip" aria-hidden="true"><use href="#rs-i-back"/></svg></button>
    <img class="rs-mark" src="/assets/brand/deviloq-mark.svg" alt="" width="28" height="28">
    <div class="rs-doc">
      <h2 id="portfolioCvHeading" class="rs-title"></h2>
      <div class="rs-pop-wrap rs-resumes-wrap" data-rs-edit>
        <button type="button" class="rs-resume-btn" id="rsResumeBtn" aria-expanded="false" aria-controls="rsResumesPop" hidden><span class="rs-resume-name" id="rsResumeName" dir="auto"></span><span class="rs-badge" id="rsResumeBadge" data-rs-t="public" hidden></span><span class="rs-vh" data-rs-t="switchResumes"></span><svg class="rs-i rs-chev" aria-hidden="true"><use href="#rs-i-down"/></svg></button>
        <div class="rs-pop rs-pop-start rs-pop-wide" id="rsResumesPop" role="group" aria-labelledby="rsResumesTitle" hidden>
          <div class="rs-pop-head"><h4 id="rsResumesTitle" data-rs-t="yourResumes" tabindex="-1"></h4><span class="rs-pop-count" id="rsResumesCount" dir="auto"></span><button type="button" class="rs-icon-btn" data-rs-close-panel data-rs-label="closePanel"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-x"/></svg></button></div>
          <div class="rs-resumes-body" id="rsResumesBody"></div>
        </div>
      </div>
      <span id="resumeSaveState" class="rs-status" role="status" aria-live="polite"></span>
      <button type="button" class="rs-link" id="resumeReset" data-rs-t="discardChanges" hidden></button>
    </div>
    <div class="rs-top-actions">
      <div class="rs-lang" data-rs-edit><span id="rsLangLabel" data-rs-t="resumeLanguage"></span><div class="rs-seg" role="group" aria-labelledby="rsLangLabel"><button type="button" data-rs-lang="en" lang="en">English</button><button type="button" data-rs-lang="ar" lang="ar">العربية</button></div></div>
      <div class="rs-history" role="group" data-rs-label="history" data-rs-edit><button type="button" class="rs-icon-btn" data-rs-history="-1" data-rs-label="undo" disabled><svg class="rs-i rs-flip" aria-hidden="true"><use href="#rs-i-undo"/></svg></button><button type="button" class="rs-icon-btn" data-rs-history="1" data-rs-label="redo" disabled><svg class="rs-i rs-flip" aria-hidden="true"><use href="#rs-i-redo"/></svg></button></div>
      <button type="button" class="rs-btn rs-checks-toggle" id="rsChecksToggle" aria-expanded="false" aria-controls="rsChecks" data-rs-edit><svg class="rs-i" aria-hidden="true"><use href="#rs-i-shield"/></svg><span class="rs-btn-text" data-rs-t="checks"></span> <b class="rs-count" data-rs-count hidden></b><span class="rs-vh" data-rs-count-text></span></button>
      <button type="button" class="rs-btn" id="resumeSave" data-rs-save data-rs-edit><svg class="rs-i" aria-hidden="true"><use href="#rs-i-save"/></svg><span class="rs-btn-text" data-rs-t="save"></span></button>
      <button type="button" class="rs-btn rs-btn-solid" id="printPortfolioCvButton" disabled><svg class="rs-i" aria-hidden="true"><use href="#rs-i-pdf"/></svg><span class="rs-export-label" data-rs-t="export"></span></button>
      <div class="rs-pop-wrap" data-rs-edit>
        <button type="button" class="rs-icon-btn rs-more-btn" id="rsMoreBtn" aria-expanded="false" aria-controls="rsExportPop" data-rs-label="moreExport"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-dots"/></svg></button>
        <div class="rs-pop rs-pop-wide" id="rsExportPop" role="group" aria-labelledby="rsExportTitle" hidden>
          <div class="rs-pop-head"><h4 id="rsExportTitle" data-rs-t="exportImport" tabindex="-1"></h4><button type="button" class="rs-icon-btn" data-rs-close-panel data-rs-label="closePanel"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-x"/></svg></button></div>
          <div class="rs-export-body" id="rsExportBody"></div>
        </div>
      </div>
    </div>
  </header>
  <nav class="rs-sections" id="rsSections" data-rs-label="sections" data-rs-edit>
    <div class="rs-sections-head"><h3 data-rs-t="sections"></h3>
      <button type="button" class="rs-icon-btn rs-collapse" id="rsCollapse" aria-expanded="true" aria-controls="rsSecList"><svg class="rs-i rs-flip" aria-hidden="true"><use href="#rs-i-panel"/></svg></button>
      <button type="button" class="rs-icon-btn rs-panel-close" data-rs-close-panel data-rs-label="closePanel"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-x"/></svg></button></div>
    <ol class="rs-sec-list" id="rsSecList"></ol>
    <div class="rs-loose" id="rsLoose"><h4 data-rs-t="notOnResume"></h4><div class="rs-loose-list" id="rsLooseList"></div></div>
  </nav>
  <main class="rs-desk" id="rsDesk" data-rs-label="pageArea">
    <div class="rs-desk-bar">
      <div class="rs-tpls" role="group" data-rs-label="template" data-rs-edit>
        <button type="button" data-rs-template="ledger"><span class="rs-mini ledger" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><small data-rs-t="ledger"></small></button>
        <button type="button" data-rs-template="gather"><span class="rs-mini gather" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><small data-rs-t="gather"></small></button>
        <button type="button" data-rs-template="compact"><span class="rs-mini compact" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><small data-rs-t="compact"></small></button>
        <button type="button" data-rs-template="academic"><span class="rs-mini academic" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><small data-rs-t="academic"></small></button>
        <span class="rs-tpl-name" id="rsTplName"></span>
      </div>
      <div class="rs-desk-tools">
        <div class="rs-pop-wrap" data-rs-edit>
          <button type="button" class="rs-tool" id="rsPageBtn" aria-expanded="false" aria-controls="rsPagePop"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-page"/></svg><span id="rsPageSummary" dir="ltr"></span><svg class="rs-i rs-chev" aria-hidden="true"><use href="#rs-i-down"/></svg></button>
          <div class="rs-pop" id="rsPagePop" role="group" aria-labelledby="rsPopTitle" hidden>
            <div class="rs-pop-head"><h4 id="rsPopTitle" data-rs-t="pageSettings" tabindex="-1"></h4><button type="button" class="rs-icon-btn" data-rs-close-panel data-rs-label="closePanel"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-x"/></svg></button></div>
            <div class="rs-pop-row rs-pop-lang"><span id="rsLangLabel2" data-rs-t="resumeLanguage"></span><div class="rs-seg" role="group" aria-labelledby="rsLangLabel2"><button type="button" data-rs-lang="en" lang="en">English</button><button type="button" data-rs-lang="ar" lang="ar">العربية</button></div></div>
            <div class="rs-pop-row"><span id="rsSizeLabel" data-rs-t="textSize"></span><div class="rs-stepper" role="group" aria-labelledby="rsSizeLabel"><button type="button" data-rs-size="-1" data-rs-label="smaller"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-minus"/></svg></button><output id="rsSizeOut" dir="ltr" aria-live="polite"></output><button type="button" data-rs-size="1" data-rs-label="larger"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-plus"/></svg></button></div></div>
            <div class="rs-pop-row"><span id="rsLeadLabel" data-rs-t="lineSpacing"></span><div class="rs-seg" role="group" aria-labelledby="rsLeadLabel"><button type="button" data-rs-spacing="tight" data-rs-t="tight"></button><button type="button" data-rs-spacing="normal" data-rs-t="normal"></button><button type="button" data-rs-spacing="airy" data-rs-t="airy"></button></div></div>
            <div class="rs-pop-row"><span id="rsMarginLabel" data-rs-t="margins"></span><div class="rs-seg" role="group" aria-labelledby="rsMarginLabel"><button type="button" data-rs-margins="narrow" data-rs-t="narrow"></button><button type="button" data-rs-margins="normal" data-rs-t="normalM"></button><button type="button" data-rs-margins="wide" data-rs-t="wide"></button></div></div>
            <div class="rs-pop-row"><span id="rsPaperLabel" data-rs-t="paper"></span><div class="rs-seg" role="group" aria-labelledby="rsPaperLabel"><button type="button" data-rs-paper="A4">A4</button><button type="button" data-rs-paper="Letter">Letter</button></div></div>
            <div class="rs-pop-row" id="rsAccentRow"><span id="rsAccentLabel" data-rs-t="accent"></span><div class="rs-swatches" role="group" aria-labelledby="rsAccentLabel">${Object.keys(RESUME_ACCENTS).map(key => `<button type="button" data-rs-accent="${key}" data-rs-label="${key}" style="--sw:${RESUME_ACCENTS[key]}"></button>`).join('')}</div></div>
            <label class="rs-switch"><input type="checkbox" id="rsOnePage"><span data-rs-t="onePage"></span></label>
            <p class="rs-pop-note" data-rs-t="onePageNote"></p>
          </div>
        </div>
        <div class="rs-zoom" role="group" data-rs-label="zoom">
          <button type="button" class="rs-icon-btn" data-rs-zoom="-1" data-rs-label="zoomOut"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-minus"/></svg></button>
          <output id="rsZoomOut" dir="ltr" aria-live="polite"></output>
          <button type="button" class="rs-icon-btn" data-rs-zoom="1" data-rs-label="zoomIn"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-plus"/></svg></button>
          <button type="button" class="rs-icon-btn" data-rs-zoom="fit" data-rs-label="fit"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-fit"/></svg></button>
        </div>
      </div>
    </div>
    <div class="rs-desk-scroll" id="rsDeskScroll">
      <div id="resumeDraftNotice" class="rs-draft" role="region" hidden></div>
      <div class="rs-stage" id="resumePaper">
        <div class="rs-stage-inner" id="rsStageInner">
          <iframe id="portfolioCvFrame" data-rs-title="previewFrame" tabindex="-1" sandbox="allow-same-origin allow-modals allow-popups allow-popups-to-escape-sandbox"></iframe>
          <div class="rs-overlay" id="rsOverlay"><div class="rs-ov-marks" id="rsOvMarks"></div></div>
        </div>
      </div>
      <p class="rs-page-foot" id="resumePages" aria-live="polite"></p>
    </div>
    <div class="rs-pager" id="rsPager" role="group" data-rs-label="pagerLabel" hidden><button type="button" class="rs-icon-btn" data-rs-page-step="-1" data-rs-label="prevPage"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-up"/></svg></button><output id="rsPagerOut" dir="ltr" aria-live="polite"></output><button type="button" class="rs-icon-btn" data-rs-page-step="1" data-rs-label="nextPage"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-down"/></svg></button></div>
    <p id="resumeStatus" class="rs-toast" role="status" aria-live="polite"></p>
  </main>
  <aside class="rs-side" id="rsSide" data-rs-edit>
    <section class="rs-editor" id="rsEditor" aria-labelledby="rsEdTitle">
      <div class="rs-grabber" aria-hidden="true"></div>
      <header class="rs-ed-head">
        <span class="rs-ed-icon" aria-hidden="true"><svg class="rs-i"><use id="rsEdIcon" href="#rs-i-case"/></svg></span>
        <h3 id="rsEdTitle" tabindex="-1"></h3>
        <button type="button" class="rs-btn rs-btn-quiet" id="rsEdToggle"></button>
        <div class="rs-ed-history" role="group" data-rs-label="history"><button type="button" class="rs-icon-btn" data-rs-history="-1" data-rs-label="undo" disabled><svg class="rs-i rs-flip" aria-hidden="true"><use href="#rs-i-undo"/></svg></button><button type="button" class="rs-icon-btn" data-rs-history="1" data-rs-label="redo" disabled><svg class="rs-i rs-flip" aria-hidden="true"><use href="#rs-i-redo"/></svg></button></div>
        <button type="button" class="rs-icon-btn rs-panel-close" data-rs-close-panel data-rs-label="closePanel"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-x"/></svg></button>
      </header>
      <div class="rs-ed-body" id="rsEdBody"></div>
    </section>
    <section class="rs-checks" id="rsChecks" aria-labelledby="rsCkTitle">
      <div class="rs-grabber" aria-hidden="true"></div>
      <button type="button" class="rs-checks-head" id="rsChecksHead" aria-expanded="false" aria-controls="rsChecksBody">
        <svg class="rs-i" aria-hidden="true"><use href="#rs-i-shield"/></svg><span id="rsCkTitle" data-rs-t="resumeChecks"></span><span class="rs-ck-sum" id="rsCkSum"></span><svg class="rs-i rs-chev" aria-hidden="true"><use href="#rs-i-up"/></svg>
      </button>
      <div class="rs-checks-body" id="rsChecksBody"><div class="rs-checks-inner">
        <ol class="rs-ck-list" id="rsCkList"></ol>
        <details class="rs-job"><summary data-rs-t="compareJob"></summary>
          <label for="resumeJobDescription" data-rs-t="jobDescription"></label>
          <textarea id="resumeJobDescription" rows="6" maxlength="8000" data-rs-ph="jobPlaceholder"></textarea>
          <button type="button" class="rs-btn" id="rsAnalyze" data-rs-t="analyze"></button>
          <div id="resumeKeywordResults" class="resume-keyword-results" aria-live="polite"></div>
        </details>
        <p class="rs-fine" data-rs-t="checksFine"></p>
      </div></div>
    </section>
  </aside>
  <nav class="rs-mbar" data-rs-label="studioNav" data-rs-edit>
    <button type="button" data-rs-m="sections"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-list"/></svg><span data-rs-t="sections"></span></button>
    <button type="button" data-rs-m="page"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-page"/></svg><span data-rs-t="page"></span></button>
    <button type="button" data-rs-m="checks"><svg class="rs-i" aria-hidden="true"><use href="#rs-i-shield"/></svg><span data-rs-t="checks"></span> <b class="rs-count" data-rs-count hidden></b><span class="rs-vh" data-rs-count-text></span></button>
    <button type="button" data-rs-m="save" data-rs-save><svg class="rs-i" aria-hidden="true"><use href="#rs-i-save"/></svg><span data-rs-t="save"></span></button>
  </nav>
  <div class="rs-scrim" id="rsScrim" hidden></div>
</div>`;

function applyResumeWorkspaceText() {
  const dialog = rs$('portfolioCvDialog');
  dialog.querySelectorAll('[data-rs-t]').forEach(element => { element.textContent = rsT(element.dataset.rsT); });
  dialog.querySelectorAll('[data-rs-label]').forEach(element => element.setAttribute('aria-label',rsT(element.dataset.rsLabel)));
  dialog.querySelectorAll('[data-rs-ph]').forEach(element => element.setAttribute('placeholder',rsT(element.dataset.rsPh)));
  dialog.querySelectorAll('[data-rs-title]').forEach(element => element.setAttribute('title',rsT(element.dataset.rsTitle)));
  dialog.querySelectorAll('[data-rs-template]').forEach(button => { button.title = rsT(button.dataset.rsTemplate); button.setAttribute('aria-label',rsT(button.dataset.rsTemplate)); });
  rs$('portfolioCvHeading').textContent = rsUI.editing ? rsT('studio') : rsT('download');
  rs$('rsCollapse').setAttribute('aria-label',rsUI.collapsed ? rsT('expand') : rsT('collapse'));
  const mac = /Mac|iP(hone|ad)/.test(navigator.platform);
  dialog.querySelectorAll('[data-rs-history]').forEach(button => {
    const keys = button.dataset.rsHistory === '-1' ? (mac ? '⌘Z' : 'Ctrl+Z') : (mac ? '⇧⌘Z' : 'Ctrl+Y');
    button.title = `${rsT(button.dataset.rsLabel)} (${keys})`;
  });
}

function mountResumeWorkspace() {
  if (rsUI.mounted) return;
  const dialog = rs$('portfolioCvDialog');
  const parsed = new DOMParser().parseFromString(RS_MARKUP,'text/html');
  dialog.replaceChildren(...parsed.body.childNodes);
  rsUI.mounted = true;
  try { const prefs = JSON.parse(localStorage.getItem('deviloq:resume-ui') || '{}'); rsUI.collapsed = prefs.collapsed === true; rsUI.checksOpen = prefs.checks === true; } catch { /* defaults */ }
  applyResumeWorkspaceText();
  bindResumeWorkspace();
  bindResumeTools();
  rsUI.observer = new ResizeObserver(() => { layoutResumeStage(); }); rsUI.observer.observe(rs$('rsDeskScroll'));
}
function saveResumeUIPrefs() {
  try { localStorage.setItem('deviloq:resume-ui',JSON.stringify({collapsed:rsUI.collapsed,checks:rsUI.checksOpen})); } catch { /* not kept */ }
}
// Called by openResumeStudio once the data has loaded.
function prepareResumeWorkspace(editing) {
  rsUI.editing = editing; rsUI.zoom = null; rsUI.fitPage = false; rsUI.panel = ''; rsUI.focusIssue = ''; rsUI.markedIds = new Set(); rsUI.issues = [];
  rsUI.selected = resumeOptions.included.includes('experience') ? 'experience' : 'header'; rsUI.openEntry = 0;
  const dialog = rs$('portfolioCvDialog');
  dialog.classList.toggle('rs-public',!editing);
  dialog.querySelectorAll('[data-rs-edit]').forEach(element => { element.hidden = !editing; });
  const persistence = 'resume_settings' in resumeSnapshot.profile && resumeContentPersistenceAvailable;
  dialog.querySelectorAll('[data-rs-save]').forEach(button => { button.disabled = !persistence; });
  rs$('resumeJobDescription').value = ''; rs$('resumeKeywordResults').replaceChildren();
  rs$('rsDeskScroll').scrollTop = 0;
  setResumePanel('');
  setResumeChecks(rsUI.checksOpen && !rsPhone.matches,false);
  setResumeCollapsed(rsUI.collapsed,false);
  applyResumeWorkspaceText();
  resetResumeHistory();
}
function resetResumeWorkspace() {
  if (!rsUI.mounted) return;
  rs$('rsOvMarks').replaceChildren(); rs$('rsOverlay').querySelectorAll('.rs-bracket').forEach(element => element.remove());
  setResumePanel(''); clearTimeout(rsUI.toastTimer);
  Object.assign(rsHistory,{past:[],future:[],present:null,field:null}); // no resume content outlives the studio
}
function refreshResumeWorkspaceLanguage() {
  if (!rsUI.mounted) return;
  applyResumeWorkspaceText();
  if (resumeSnapshot && resumeOptions) { renderResumeControls(); updateResumeSaveState(); renderResumeDraftNotice(); if (resumePreviewReady) decorateResumeStage(); }
}

/* ---------- events ---------- */
function bindResumeWorkspace() {
  const dialog = rs$('portfolioCvDialog');
  rs$('rsBack').addEventListener('click',() => closeProductDialog('portfolioCvDialog'));
  rs$('resumeSave').addEventListener('click',saveResumePreferences);
  rs$('resumeReset').addEventListener('click',() => { if (window.confirm(uiText('Discard every unsaved change and go back to your saved resume?','هل تريد تجاهل كل التغييرات غير المحفوظة والعودة إلى سيرتك المحفوظة؟'))) resetResumePreferences(); });
  rs$('printPortfolioCvButton').addEventListener('click',printPortfolioCv);
  rs$('rsAnalyze').addEventListener('click',analyzeResumeForJob);
  rs$('rsCollapse').addEventListener('click',() => setResumeCollapsed(!rsUI.collapsed));
  rs$('rsChecksHead').addEventListener('click',() => setResumeChecks(!rsUI.checksOpen));
  rs$('rsChecksToggle').addEventListener('click',() => { setResumeChecks(!rsUI.checksOpen); if (rsUI.checksOpen) rs$('rsChecksHead').focus(); });
  rs$('rsEdToggle').addEventListener('click',toggleResumeSection);
  rs$('rsPageBtn').addEventListener('click',() => setResumePopover(rs$('rsPagePop').hidden));
  rs$('rsScrim').addEventListener('click',() => closeResumeWorkspacePanel());
  let pagerFrame = 0;
  rs$('rsDeskScroll').addEventListener('scroll',() => { pagerFrame ||= requestAnimationFrame(() => { pagerFrame = 0; renderResumePager(); }); },{passive:true});
  rs$('rsOnePage').addEventListener('change',event => { resumeOptions.onePage = event.target.checked; afterResumeDesignChange(); });
  dialog.addEventListener('click',event => {
    const target = event.target.closest('button');
    if (!target || !dialog.contains(target)) {
      if (!event.target.closest('.rs-pop-wrap') && !rs$('rsPagePop').hidden && !rsPhone.matches) setResumePopover(false);
      return;
    }
    if (target.matches('[data-rs-close-panel]')) { closeResumeWorkspacePanel(); return; }
    if (!resumeOptions) return;
    if (target.dataset.rsPageStep) { showResumePage(resumeCurrentPage() + Number(target.dataset.rsPageStep)); return; }
    if (target.dataset.rsHistory) { stepResumeHistory(Number(target.dataset.rsHistory)); return; }
    const {rsLang,rsTemplate,rsSpacing,rsMargins,rsPaper,rsAccent,rsSize,rsZoom,rsM} = target.dataset;
    if (rsLang) { resumeOptions.language = rsLang; afterResumeDesignChange(); }
    else if (rsTemplate) { resumeOptions.layout = rsTemplate; resumeOptions.template = rsTemplate === 'gather' ? 'modern' : 'ats'; afterResumeDesignChange(); if (rsTemplate === 'academic') offerEducationFirst(); }
    else if (rsSpacing) { resumeOptions.spacing = rsSpacing; resumeOptions.density = rsSpacing === 'tight' ? 'compact' : 'comfortable'; afterResumeDesignChange(); }
    else if (rsMargins) { resumeOptions.margins = rsMargins; afterResumeDesignChange(); }
    else if (rsPaper) { resumeOptions.paper = rsPaper; rsUI.zoom = null; afterResumeDesignChange(); }
    else if (rsAccent) { resumeOptions.accent = rsAccent; afterResumeDesignChange(); }
    else if (rsSize) {
      const index = RESUME_TEXT_SIZES.indexOf(resumeOptions.textSize) + Number(rsSize);
      if (index >= 0 && index < RESUME_TEXT_SIZES.length) { resumeOptions.textSize = RESUME_TEXT_SIZES[index]; afterResumeDesignChange(); }
    } else if (rsZoom) changeResumeZoom(rsZoom);
    else if (rsM) {
      if (rsM === 'save') { if (!target.disabled) saveResumePreferences(); return; }
      if (rsM === 'page') { setResumePopover(rs$('rsPagePop').hidden); return; }
      if (rsM === 'checks') { setResumeChecks(rsUI.panel !== 'checks'); return; }
      setResumePanel(rsUI.panel === rsM ? '' : rsM);
    }
  });
  // On the document, so the shortcuts still work after the focused control disappears.
  document.addEventListener('keydown',event => {
    if (!dialog.open || !(event.target === document.body || dialog.contains(event.target))) return;
    if (!(event.ctrlKey || event.metaKey) || event.altKey || !rsUI.editing || !resumeOptions) return;
    // The physical key, so the shortcuts also work while an Arabic keyboard layout is on.
    const letter = /^[a-z]$/i.test(event.key) ? event.key.toLowerCase() : event.code.slice(3).toLowerCase();
    if (letter === 's') { event.preventDefault(); if (!rs$('resumeSave').disabled) saveResumePreferences(); return; }
    // Inside a text field the browser's own undo applies.
    if (event.target.closest('textarea, select, input:not([type="checkbox"])')) return;
    if (letter === 'z') { event.preventDefault(); stepResumeHistory(event.shiftKey ? 1 : -1); }
    else if (letter === 'y') { event.preventDefault(); stepResumeHistory(1); }
  });
  dialog.addEventListener('keydown',event => {
    // Arrow keys move between the buttons of a segmented control.
    const seg = event.target.closest('.rs-seg, .rs-swatches, .rs-tpls');
    if (!seg || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    const buttons = [...seg.querySelectorAll('button')];
    const step = (event.key === 'ArrowRight') === (document.documentElement.dir !== 'rtl') ? 1 : -1;
    const next = buttons[(buttons.indexOf(event.target) + step + buttons.length) % buttons.length];
    if (next) { event.preventDefault(); next.focus(); }
  });
  // Clicking the message dismisses it; its action buttons manage the message themselves.
  rs$('resumeStatus').addEventListener('click',event => { if (!event.target.closest('button')) rs$('resumeStatus').textContent = ''; });
  new MutationObserver(() => {
    clearTimeout(rsUI.toastTimer);
    if (rs$('resumeStatus').textContent) rsUI.toastTimer = setTimeout(() => { rs$('resumeStatus').textContent = ''; },7000);
  }).observe(rs$('resumeStatus'),{childList:true,characterData:true,subtree:true});
  rsPhone.addEventListener('change',() => { setResumePanel(''); setResumePopover(false); layoutResumeStage(); });
}
function afterResumeDesignChange() {
  resumeOptions = normalizeResumeSettings(resumeOptions);
  renderResumeToolbar(); renderResumeSidebar(); renderResumeChecks();
  renderResumePreview();
}

/* ---------- undo and redo ----------
   Steps change only the unsaved copy in this tab. Nothing here saves, publishes or deletes,
   and public visibility is never part of a step. */
const rsHistory = {past:[],future:[],present:null,field:null,at:0};
function resumeHistoryState() {
  const {public:isPublic,readiness,...content} = resumeOptions;
  return JSON.stringify(content);
}
// A different resume (or a reload of the saved one) starts with nothing to undo.
function resetResumeHistory() {
  Object.assign(rsHistory,{past:[],future:[],present:resumeOptions ? resumeHistoryState() : null,field:null,at:0});
  renderResumeHistoryButtons();
}
// Saving may tidy the values: that is not a step of its own.
function syncResumeHistory() { if (resumeOptions && rsHistory.present !== null) rsHistory.present = resumeHistoryState(); }
function recordResumeHistory() {
  if (!rsUI.editing || !resumeOptions || rsHistory.present === null) return;
  const state = resumeHistoryState();
  if (state === rsHistory.present) return;
  const field = document.activeElement?.matches('textarea, input:not([type="checkbox"])') ? document.activeElement : null;
  const now = Date.now();
  // One burst of typing in one field is one step.
  if (!(field && field === rsHistory.field && now - rsHistory.at < 1200)) { rsHistory.past.push(rsHistory.present); if (rsHistory.past.length > 100) rsHistory.past.shift(); }
  Object.assign(rsHistory,{present:state,future:[],field,at:now});
  renderResumeHistoryButtons();
}
function stepResumeHistory(direction) {
  const from = direction < 0 ? rsHistory.past : rsHistory.future;
  if (!rsUI.editing || !from.length) return;
  (direction < 0 ? rsHistory.future : rsHistory.past).push(rsHistory.present);
  resumeOptions = normalizeResumeSettings({...JSON.parse(from.pop()),public:resumeOptions.public,readiness:resumeOptions.readiness});
  rsHistory.present = resumeHistoryState(); rsHistory.field = null;
  renderResumeControls(); renderResumePreview(); renderResumeHistoryButtons();
  productStatus('resumeStatus',direction < 0 ? uiText('Undone.','تم التراجع.') : uiText('Redone.','تمت الإعادة.'),true);
}
function renderResumeHistoryButtons() {
  const focused = document.activeElement;
  rs$('portfolioCvDialog')?.querySelectorAll('[data-rs-history]').forEach(button => {
    button.disabled = !(button.dataset.rsHistory === '-1' ? rsHistory.past : rsHistory.future).length;
  });
  // The last step switches its own button off: move to its neighbour, not out of the studio.
  if (focused?.dataset?.rsHistory && focused.disabled) focused.parentElement.querySelector('[data-rs-history]:not(:disabled)')?.focus({preventScroll:true});
}

function offerEducationFirst() {
  const shown = resumeOptions.order.filter(key => resumeOptions.included.includes(key) && availableResumeSections().includes(key));
  if (!rsUI.editing || !shown.includes('education') || shown[shown[0] === 'summary' ? 1 : 0] === 'education') return;
  productStatus('resumeStatus',uiText('Academic resumes usually open with education.','السير الأكاديمية تبدأ عادة بالتعليم.'),true);
  rs$('resumeStatus').append(rsEl('button',{type:'button',class:'rs-toast-action',text:uiText('Move it up','انقله للأعلى'),onclick:() => {
    const order = resumeOptions.order.filter(key => key !== 'education');
    order.splice(order.indexOf('summary') + 1,0,'education');
    resumeOptions.order = order; renderResumeSidebar(); resumeEdited();
    resumeUndoToast(uiText('Education now comes first.','التعليم الآن في المقدمة.'));
  }}));
}

/* ---------- on-screen keyboard ---------- */
// Phone browsers draw the keyboard over fixed sheets. The Android app resizes instead,
// so there nothing is covered and nothing moves.
function fitResumeKeyboard() {
  const dialog = rs$('portfolioCvDialog'); const view = window.visualViewport;
  if (!dialog?.open) return;
  const covered = Math.abs(view.scale - 1) < .01 ? Math.round(window.innerHeight - view.height - view.offsetTop) : 0;
  const open = covered > 80; // smaller differences are browser toolbars
  dialog.classList.toggle('rs-kb-open',open);
  dialog.style.setProperty('--rs-kb',`${open ? covered : 0}px`);
  const field = document.activeElement;
  if (open && dialog.contains(field) && field.matches('input, textarea')) field.scrollIntoView({block:'nearest'});
}
window.visualViewport?.addEventListener('resize',fitResumeKeyboard);

/* ---------- full render ---------- */
function renderResumeControls() {
  if (!rsUI.mounted || !resumeOptions) return;
  renderResumeToolbar();
  if (rsUI.editing) { renderResumeSidebar(); renderResumeEditor(false); renderResumeChecks(); }
}
function renderResumeToolbar() {
  const o = resumeOptions; const locale = getResumeDocumentLocale(resumeSnapshot,o);
  const press = (key,value) => rs$('portfolioCvDialog').querySelectorAll(`[data-rs-${key}]`).forEach(button => button.setAttribute('aria-pressed',String(button.getAttribute(`data-rs-${key}`) === String(value))));
  press('lang',locale); press('template',o.layout); press('spacing',o.spacing); press('margins',o.margins); press('paper',o.paper); press('accent',o.accent);
  rs$('rsTplName').textContent = rsT(o.layout);
  renderResumeSwitcher();
  rs$('rsAccentRow').hidden = o.layout !== 'gather';
  rs$('rsSizeOut').textContent = `${o.textSize} pt`;
  rs$('portfolioCvDialog').querySelectorAll('[data-rs-size]').forEach(button => {
    const index = RESUME_TEXT_SIZES.indexOf(o.textSize) + Number(button.dataset.rsSize);
    button.disabled = o.onePage || index < 0 || index >= RESUME_TEXT_SIZES.length;
  });
  rs$('portfolioCvDialog').querySelectorAll('[data-rs-spacing],[data-rs-margins]').forEach(button => { button.disabled = o.onePage; });
  rs$('rsOnePage').checked = o.onePage;
  const summary = `${o.onePage ? Math.min(o.textSize,9) : o.textSize} pt · ${o.paper}`;
  rs$('rsPageSummary').textContent = summary;
  rs$('rsPageBtn').setAttribute('aria-label',`${rsT('pageSettings')}: ${summary}`);
}

/* ---------- sections sidebar ---------- */
function resumeShownSections() {
  const available = availableResumeSections();
  return RESUME_DEFAULT_ORDER.filter(key => available.includes(key) || ['summary','experience','skills'].includes(key));
}
function resumeSectionCount(key) {
  const {profile,sections} = resumeSnapshot;
  if (key === 'summary') { const words = (resumeOptions.summary || profile.bio || profile.description || '').trim().split(/\s+/).filter(Boolean).length; return uiText(`${words} words`,`${words} كلمة`); }
  if (key === 'experience') return String(resumeOptions.experience.length);
  if (key === 'skills') return String(new Set([...resumeOptions.prioritySkills,...(profile.tech_stack || [])].map(item => String(item).toLocaleLowerCase())).size);
  if (resumeOptions.selected.includes(key)) {
    const chosen = resumeChosenItems(resumeSnapshot,resumeOptions)[key].length; const total = sections[key]?.length || 0;
    return chosen === total ? String(total) : uiText(`${chosen} of ${total}`,`${chosen} من ${total}`);
  }
  if (key === 'projects' || key === 'certificates') {
    const total = sections[key].length; const shown = Math.min(total,key === 'projects' ? resumeOptions.maxProjects : resumeOptions.maxCertificates);
    return shown === total ? String(total) : uiText(`${shown} of ${total}`,`${shown} من ${total}`);
  }
  if (key === 'github') return '';
  return String(sections[key]?.length || 0);
}
function resumeSectionName(key) { return key === 'header' ? uiText('Name and contact','الاسم والتواصل') : resumeSectionLabel(key); }
function renderResumeSidebar() {
  const list = rs$('rsSecList'); const focusedKey = document.activeElement?.closest?.('#rsSecList [data-rs-sec]')?.dataset.rsSec;
  const focusedMove = document.activeElement?.dataset?.rsMove;
  const shown = resumeShownSections();
  const order = resumeOptions.order.filter(key => shown.includes(key) && resumeOptions.included.includes(key));
  list.replaceChildren();
  ['header',...order].forEach((key,index) => {
    const active = key === rsUI.selected;
    const row = rsEl('li',{class:'rs-sec' + (active ? ' is-active' : '') + (key === 'header' ? ' is-pinned' : '')});
    const main = rsEl('button',{type:'button',class:'rs-sec-main',dataset:{rsSec:key},'aria-current':active ? 'true' : 'false',title:resumeSectionName(key),
      onclick:() => { selectResumeSection(key,{scroll:true,from:'sidebar'}); }},
    rsIcon(RS_SECTION_ICON[key]),rsEl('span',{class:'rs-sec-name',text:resumeSectionName(key)}),rsEl('span',{class:'rs-sec-meta',text:key === 'header' ? '' : resumeSectionCount(key)}));
    row.append(main);
    if (key !== 'header') {
      const position = index - 1;
      [[-1,'up',uiText('Move up','نقل لأعلى')],[1,'down',uiText('Move down','نقل لأسفل')]].forEach(([step,icon,label]) => {
        row.append(rsEl('button',{type:'button',class:'rs-sec-move',dataset:{rsMove:`${key}:${step}`},'aria-label':`${label}: ${resumeSectionName(key)}`,
          disabled:(step < 0 && position === 0) || (step > 0 && position === order.length - 1),onclick:() => moveResumeSection(key,step,order)},rsIcon(icon)));
      });
    }
    list.append(row);
  });
  const loose = shown.filter(key => !resumeOptions.included.includes(key));
  const looseList = rs$('rsLooseList'); looseList.replaceChildren();
  rs$('rsLoose').hidden = !loose.length;
  loose.forEach(key => looseList.append(rsEl('button',{type:'button',class:'rs-piece',style:`--k:var(${RS_KIND[key] || '--g-ultra'})`,
    // The name starts with what is written on the chip, so voice control can reach it.
    'aria-label':uiText(`${resumeSectionName(key)} ${resumeSectionCount(key) || ''}: add to the resume`,`${resumeSectionName(key)} ${resumeSectionCount(key) || ''}: أضفه إلى السيرة`),
    onclick:() => { includeResumeSection(key,true); selectResumeSection(key,{from:'sidebar'}); }},
  rsEl('i'),rsEl('span',{text:resumeSectionName(key)}),' ',resumeSectionCount(key) ? rsEl('span',{class:'rs-piece-count',text:resumeSectionCount(key)}) : null)));
  markResumeSectionIssues();
  if (focusedMove) (list.querySelector(`[data-rs-move="${focusedMove}"]:not(:disabled)`) || list.querySelector(`[data-rs-sec="${focusedMove.split(':')[0]}"]`))?.focus();
  else if (focusedKey) list.querySelector(`[data-rs-sec="${focusedKey}"]`)?.focus();
}
function markResumeSectionIssues() {
  rs$('rsSecList').querySelectorAll('.rs-sec-main').forEach(button => {
    const count = rsUI.issues.filter(issue => issue.key === button.dataset.rsSec).length;
    button.querySelector('.rs-sec-flag')?.remove();
    if (count) button.append(rsEl('span',{class:'rs-sec-flag'},rsEl('span',{class:'rs-vh',text:uiText(`, ${count} to review`,`، ${count} للمراجعة`)})));
  });
}
function moveResumeSection(key,step,visibleOrder) {
  const next = visibleOrder[visibleOrder.indexOf(key) + step]; if (!next) return;
  const a = resumeOptions.order.indexOf(key); const b = resumeOptions.order.indexOf(next);
  [resumeOptions.order[a],resumeOptions.order[b]] = [resumeOptions.order[b],resumeOptions.order[a]];
  rsUI.selected = key;
  renderResumeSidebar(); renderResumePreview();
  const row = rs$('rsSecList').querySelector(`[data-rs-sec="${key}"]`)?.parentElement;
  row?.classList.add('is-moved'); setTimeout(() => row?.classList.remove('is-moved'),600);
}
function includeResumeSection(key,include) {
  resumeOptions.included = include ? [...new Set([...resumeOptions.included,key])] : resumeOptions.included.filter(item => item !== key);
  renderResumeSidebar(); renderResumeChecks(); renderResumePreview();
}
function toggleResumeSection() {
  const key = rsUI.selected; if (key === 'header') return;
  const include = !resumeOptions.included.includes(key);
  includeResumeSection(key,include);
  renderResumeEditorHead();
  productStatus('resumeStatus',include ? uiText(`${resumeSectionName(key)} is on the resume.`,`أُضيف قسم ${resumeSectionName(key)} إلى السيرة.`) : uiText(`${resumeSectionName(key)} is hidden. Add it back from the sidebar.`,`أُخفي قسم ${resumeSectionName(key)}. أعده من القائمة الجانبية.`),true);
}
function setResumeCollapsed(collapsed,store = true) {
  rsUI.collapsed = collapsed;
  rs$('portfolioCvDialog').classList.toggle('is-collapsed',collapsed);
  rs$('rsCollapse').setAttribute('aria-expanded',String(!collapsed));
  rs$('rsCollapse').setAttribute('aria-label',collapsed ? rsT('expand') : rsT('collapse'));
  if (store) saveResumeUIPrefs();
  setTimeout(layoutResumeStage,rsReduceMotion.matches ? 0 : 360);
}

/* ---------- selection ---------- */
function selectResumeSection(key,{scroll = false,from = 'page',entry} = {}) {
  const changed = key !== rsUI.selected;
  rsUI.selected = key;
  if (entry !== undefined) rsUI.openEntry = entry;
  renderResumeSidebar();
  if (changed || entry !== undefined || !rs$('rsEdBody').childElementCount) renderResumeEditor(changed);
  moveResumeBracket(true);
  rs$('rsOverlay').querySelectorAll('.rs-hit').forEach(hit => hit.classList.toggle('is-selected',hit.dataset.rsKey === key));
  if (rsPhone.matches) setResumePanel('edit');
  if (scroll) {
    const segment = rsUI.segments.get(key)?.[0];
    if (segment) {
      const z = currentResumeZoom(); const scroller = rs$('rsDeskScroll');
      const top = rs$('resumePaper').offsetTop - scroller.offsetTop + segment.top * z - (rsPhone.matches ? 12 : scroller.clientHeight / 4);
      scroller.scrollTo({top:Math.max(0,top),behavior:rsReduceMotion.matches ? 'auto' : 'smooth'});
    }
  }
  if (from === 'keyboard' || rsPhone.matches) rs$('rsEdTitle').focus({preventScroll:true});
}

/* ---------- editor ---------- */
function rsField(label,value,onInput,{area = false,rows = 3,type = 'text',maxLength,wide = false,hint,placeholder,disabled = false,dataset} = {}) {
  const input = rsEl(area ? 'textarea' : 'input',{dir:'auto',placeholder,disabled,dataset});
  if (area) input.rows = rows; else input.type = type;
  if (maxLength) input.maxLength = maxLength;
  input.value = value || '';
  input.addEventListener('input',() => onInput(input.value,input));
  return rsEl('label',{class:'rs-fld' + (wide ? ' wide' : '')},rsEl('span',{text:label}),input,hint ? rsEl('small',{class:'rs-hint',text:hint}) : null);
}
// Month + year selects: the same on every browser (Firefox and Safari desktop have
// no month input) and always Latin digits. Stores "YYYY-MM" like before.
function rsMonthField(label,value,onChange,{disabled = false,key = ''} = {}) {
  const [year,month] = /^\d{4}-\d{2}$/.test(value || '') ? value.split('-') : ['',''];
  const locale = document.documentElement.lang === 'ar' ? 'ar-u-nu-latn' : 'en';
  const monthName = new Intl.DateTimeFormat(locale,{month:'long',timeZone:'UTC'});
  const monthSelect = rsEl('select',{disabled,'aria-label':`${label}: ${uiText('month','الشهر')}`},rsEl('option',{value:'',text:uiText('Month','الشهر')}),
    ...Array.from({length:12},(_,index) => rsEl('option',{value:String(index + 1).padStart(2,'0'),text:monthName.format(new Date(Date.UTC(2020,index,1)))})));
  const thisYear = new Date().getFullYear();
  const yearSelect = rsEl('select',{disabled,'aria-label':`${label}: ${uiText('year','السنة')}`,dir:'ltr'},rsEl('option',{value:'',text:uiText('Year','السنة')}),
    ...Array.from({length:thisYear + 2 - 1970},(_,index) => { const y = String(thisYear + 1 - index); return rsEl('option',{value:y,text:y}); }));
  monthSelect.value = month; yearSelect.value = year;
  const changed = () => { onChange(monthSelect.value && yearSelect.value ? `${yearSelect.value}-${monthSelect.value}` : ''); };
  monthSelect.addEventListener('change',changed); yearSelect.addEventListener('change',changed);
  return rsEl('div',{class:'rs-fld rs-month',role:'group','aria-label':label,dataset:{rsMonth:key}},rsEl('span',{text:label,'aria-hidden':'true'}),rsEl('div',{},monthSelect,yearSelect));
}
function rsToggle(label,checked,onChange,{disabled = false,hint} = {}) {
  const input = rsEl('input',{type:'checkbox',checked,disabled});
  input.addEventListener('change',() => onChange(input.checked));
  return rsEl('label',{class:'rs-check' + (disabled ? ' is-off' : '')},input,rsEl('span',{},rsEl('strong',{text:label}),hint ? rsEl('small',{text:hint}) : null));
}
function resumeEdited() { renderResumePreview(); renderResumeChecks(); }
function renderResumeEditorHead() {
  const key = rsUI.selected;
  rs$('rsEdTitle').textContent = resumeSectionName(key);
  rs$('rsEdIcon').setAttribute('href','#rs-i-' + RS_SECTION_ICON[key]);
  const toggle = rs$('rsEdToggle');
  toggle.hidden = key === 'header';
  const included = resumeOptions.included.includes(key);
  toggle.replaceChildren(rsIcon(included ? 'hide' : 'eye'),rsEl('span',{text:included ? uiText('Hide','إخفاء') : uiText('Add to resume','أضف إلى السيرة')}));
  toggle.setAttribute('aria-label',included ? uiText(`Hide ${resumeSectionName(key)} from the resume`,`إخفاء ${resumeSectionName(key)} من السيرة`) : uiText(`Add ${resumeSectionName(key)} to the resume`,`أضف ${resumeSectionName(key)} إلى السيرة`));
}
function renderResumeEditor(swap) {
  if (!rsUI.editing) return;
  renderResumeEditorHead();
  const key = rsUI.selected; const body = rs$('rsEdBody');
  const content = rsEl('div',{class:'rs-ed-content' + (swap && !rsReduceMotion.matches ? ' is-swapping' : '')});
  const builders = {header:resumeHeaderEditor,summary:resumeSummaryEditor,experience:resumeExperienceEditor,skills:resumeSkillsEditor};
  (builders[key] || resumePortfolioEditor)(content,key);
  // Redrawing the same section (after a save or an undo) keeps the place: scroll, field and cursor.
  const again = !swap && body.dataset.section === key;
  const scrolled = body.scrollTop;
  const focused = again && body.contains(document.activeElement) ? document.activeElement : null;
  const controls = () => [...body.querySelectorAll('input, textarea, select, button')];
  const nameOf = control => [control.tagName,control.dataset.rsField || control.dataset.rsLine || control.getAttribute('aria-label') || control.labels?.[0]?.textContent || control.textContent].join('|');
  const name = focused && nameOf(focused);
  const nth = focused ? controls().filter(control => nameOf(control) === name).indexOf(focused) : -1;
  const caret = focused && typeof focused.selectionStart === 'number' ? [focused.selectionStart,focused.selectionEnd] : null;
  body.replaceChildren(content);
  body.dataset.section = key;
  body.scrollTop = again ? scrolled : 0;
  const next = focused && controls().filter(control => nameOf(control) === name)[nth];
  if (next) { next.focus({preventScroll:true}); if (caret) next.setSelectionRange(...caret); }
}
function resumeHeaderEditor(host) {
  const {profile} = resumeSnapshot; const links = getProfileSocialLinks(profile);
  const persistence = 'resume_settings' in profile;
  host.append(rsEl('p',{class:'rs-help',text:uiText('How employers reach you. Contact details come from your portfolio profile; choose which appear here.','كيف يتواصل معك أصحاب العمل. بيانات التواصل من ملفك الشخصي؛ اختر ما يظهر هنا.')}));
  host.append(rsEl('div',{class:'rs-readonly'},rsEl('span',{text:uiText('Name','الاسم')}),rsEl('strong',{dir:'auto',text:profile.display_name || profile.username})));
  host.append(rsField(uiText('Target role','الدور المستهدف'),resumeOptions.targetRole,value => { resumeOptions.targetRole = cleanResumeText(value,120); resumeEdited(); },
    {maxLength:120,wide:true,placeholder:uiText('e.g. Junior Cybersecurity Analyst','مثال: محلل أمن سيبراني مبتدئ'),dataset:{rsField:'targetRole'},hint:uiText('Shown under your name on this resume only.','يظهر تحت اسمك في هذه السيرة فقط.')}));
  const group = rsEl('fieldset',{class:'rs-group'},rsEl('legend',{text:uiText('On the page','في الصفحة')}));
  const option = (key,label,available,why) => group.append(rsToggle(label,resumeOptions[key] && available,checked => { resumeOptions[key] = checked; resumeEdited(); },{disabled:!available,hint:available ? '' : why}));
  option('email',uiText('Public email','البريد العام'),Boolean(links.email),uiText('Add a public email in your portfolio settings.','أضف بريدًا عامًا في إعدادات ملفك.'));
  option('github','GitHub',Boolean(links.github),uiText('Add GitHub to your portfolio profile.','أضف GitHub إلى ملفك الشخصي.'));
  option('linkedin','LinkedIn',Boolean(links.linkedin),uiText('Add LinkedIn to your portfolio profile.','أضف LinkedIn إلى ملفك الشخصي.'));
  option('photo',uiText('Profile photo','الصورة الشخصية'),Boolean(profile.image_path),uiText('Upload a photo to your portfolio first.','ارفع صورة إلى ملفك أولًا.'));
  host.append(group);
  const share = rsEl('fieldset',{class:'rs-group'},rsEl('legend',{text:uiText('Sharing','المشاركة')}));
  share.append(rsToggle(uiText('Public resume','سيرة عامة'),resumeOptions.public,checked => { resumeOptions.public = checked; resumeEdited(); },
    {disabled:!persistence,hint:uiText('Visitors see Download Resume after you save and while your portfolio is public.','يرى الزوار زر تنزيل السيرة بعد الحفظ وما دام ملفك عامًا.')}));
  host.append(share);
  if (!persistence || !resumeContentPersistenceAvailable) host.append(rsEl('p',{class:'rs-note',text:uiText('You can export this resume, but saving edited content is unavailable right now.','يمكنك تصدير هذه السيرة، لكن حفظ المحتوى المعدّل غير متاح الآن.')}));
}
function resumeSummaryEditor(host) {
  const {profile} = resumeSnapshot;
  host.append(rsEl('p',{class:'rs-help',text:uiText('Two or three sentences for this role. Leave it empty to use your portfolio bio.','جملتان أو ثلاث لهذا الدور. اتركه فارغًا لاستخدام نبذة ملفك.')}));
  const count = rsEl('small',{class:'rs-hint rs-count-line'});
  const update = () => {
    const text = resumeOptions.summary || profile.bio || profile.description || '';
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    count.textContent = `${resumeOptions.summary.length}/1200 · ` + uiText(`${words} words`,`${words} كلمة`) + (resumeOptions.summary ? '' : uiText(' · portfolio bio',' · نبذة الملف'));
  };
  const field = rsField(uiText('Profile','الملخص المهني'),resumeOptions.summary,value => { resumeOptions.summary = cleanResumeText(value,1200); update(); resumeEdited(); renderResumeSidebar(); },
    {area:true,rows:7,maxLength:1200,wide:true,placeholder:profile.bio || profile.description || '',dataset:{rsField:'summary'}});
  field.append(count); update(); host.append(field);
}
function resumeExperienceEditor(host) {
  host.append(rsEl('p',{class:'rs-help',text:uiText('Real work, internships or volunteering. One result per line, with a number where it is true.','عمل حقيقي أو تدريب أو تطوع. نتيجة في كل سطر، ومعها رقم إن كان صحيحًا.')}));
  const locale = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  if (!resumeOptions.experience.length) host.append(rsEl('p',{class:'rs-empty',text:uiText('No experience yet. Add only work you have actually done.','لا توجد خبرة بعد. أضف الأعمال التي أنجزتها فعلًا.')}));
  resumeOptions.experience.forEach((item,index) => {
    const open = rsUI.openEntry === index;
    const title = () => [item.role,item.organization].filter(Boolean).join(' · ') || `${resumeSectionLabel('experience')} ${index + 1}`;
    const meta = () => [formatResumeDate(item.start,locale),item.current ? uiText('Present','حتى الآن') : formatResumeDate(item.end,locale)].filter(Boolean).join(' – ');
    const strong = rsEl('strong',{dir:'auto',text:title()}); const small = rsEl('small',{dir:'auto',text:meta()});
    const card = rsEl('article',{class:'rs-entry' + (open ? ' is-open' : '')});
    const head = rsEl('button',{type:'button',class:'rs-entry-head','aria-expanded':String(open),onclick:() => { rsUI.openEntry = open ? -1 : index; renderResumeEditor(false); }},
      rsEl('span',{},strong,small),rsIcon('down','rs-chev'));
    card.append(head);
    if (open) {
      const body = rsEl('div',{class:'rs-entry-body'});
      const grid = rsEl('div',{class:'rs-grid'});
      const sync = () => { strong.textContent = title(); small.textContent = meta(); resumeEdited(); };
      grid.append(
        rsField(uiText('Role','الدور'),item.role,value => { item.role = cleanResumeText(value,160); sync(); },{maxLength:160,wide:true}),
        rsField(uiText('Organization','الجهة'),item.organization,value => { item.organization = cleanResumeText(value,160); sync(); },{maxLength:160,wide:true}),
        rsField(uiText('Location','الموقع'),item.location,value => { item.location = cleanResumeText(value,120); sync(); },{maxLength:120,wide:true}),
        rsMonthField(uiText('Start','البداية'),item.start,value => { item.start = value; sync(); }),
        rsMonthField(uiText('End','النهاية'),item.end,value => { item.end = value; sync(); },{disabled:item.current,key:`end-${index}`}));
      body.append(grid,rsToggle(uiText('I work here now','أعمل هنا حاليًا'),item.current,checked => {
        item.current = checked; if (checked) item.end = '';
        body.querySelectorAll(`[data-rs-month="end-${index}"] select`).forEach(select => { select.disabled = checked; if (checked) select.value = ''; });
        sync();
      }));
      body.append(resumeResultLines(item,index,sync));
      body.append(resumeEntryTools(index));
      card.append(body);
    }
    host.append(card);
  });
  host.append(rsEl('button',{type:'button',class:'rs-btn rs-add',disabled:resumeOptions.experience.length >= 6,onclick:() => {
    if (resumeOptions.experience.length >= 6) return;
    resumeOptions.experience.push({id:`experience-${Date.now()}`,role:'',organization:'',location:'',start:'',end:'',current:false,highlights:''});
    if (!resumeOptions.included.includes('experience')) resumeOptions.included.push('experience');
    rsUI.openEntry = resumeOptions.experience.length - 1; renderResumeEditor(false); renderResumeSidebar(); resumeEdited();
    rs$('rsEdBody').querySelector('.rs-entry.is-open input')?.focus();
  }},rsIcon('plus'),rsEl('span',{text:resumeOptions.experience.length >= 6 ? uiText('Six entries at most','ست خبرات بحد أقصى') : uiText('Add experience','أضف خبرة')})));
}
function afterResumeEntryChange() { renderResumeEditor(false); renderResumeSidebar(); resumeEdited(); }
function resumeEntryTools(index) {
  const list = resumeOptions.experience;
  const move = step => {
    [list[index],list[index + step]] = [list[index + step],list[index]];
    rsUI.openEntry = index + step; afterResumeEntryChange();
    const tools = rs$('rsEdBody').querySelector('.rs-entry.is-open .rs-entry-tools');
    (tools?.querySelector(`[data-rs-entry-move="${step}"]:not(:disabled)`) || tools?.querySelector('[data-rs-entry-move]:not(:disabled)'))?.focus();
  };
  const moveButton = (step,icon,label) => rsEl('button',{type:'button',class:'rs-icon-btn',dataset:{rsEntryMove:String(step)},'aria-label':label,title:label,
    disabled:step < 0 ? index === 0 : index === list.length - 1,onclick:() => move(step)},rsIcon(icon));
  return rsEl('div',{class:'rs-entry-tools'},
    moveButton(-1,'up',uiText('Move this experience up','نقل هذه الخبرة لأعلى')),
    moveButton(1,'down',uiText('Move this experience down','نقل هذه الخبرة لأسفل')),
    rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet',disabled:list.length >= 6,onclick:() => {
      if (list.length >= 6) return;
      list.splice(index + 1,0,{...list[index],id:`experience-${Date.now()}`});
      rsUI.openEntry = index + 1; afterResumeEntryChange();
      rs$('rsEdBody').querySelector('.rs-entry.is-open input')?.focus();
      productStatus('resumeStatus',uiText('Experience duplicated. Change what differs.','نُسخت الخبرة. عدّل ما يختلف.'),true);
    }},rsIcon('copy'),rsEl('span',{text:uiText('Duplicate','تكرار')})),
    rsEl('button',{type:'button',class:'rs-btn rs-btn-quiet rs-danger',onclick:() => {
      list.splice(index,1); rsUI.openEntry = Math.max(0,index - 1); afterResumeEntryChange();
      resumeUndoToast(uiText('Experience removed.','أُزيلت الخبرة.'));
      rs$('rsEdBody').querySelector('.rs-entry-head, .rs-add')?.focus();
    }},rsIcon('trash'),rsEl('span',{text:uiText('Remove','إزالة')})));
}
function resumeUndoToast(message) {
  productStatus('resumeStatus',message,true);
  rs$('resumeStatus').append(rsEl('button',{type:'button',class:'rs-toast-action',text:rsT('undo'),onclick:() => stepResumeHistory(-1)}));
}
// Each result line is its own field; Enter adds a line, Backspace on an empty one removes it.
function resumeResultLines(item,index,sync) {
  const wrap = rsEl('div',{class:'rs-results'},rsEl('span',{class:'rs-results-label',text:uiText('Results','النتائج')}));
  const lines = item.highlights ? item.highlights.split('\n') : [''];
  const list = rsEl('div',{class:'rs-lines'});
  const count = rsEl('small',{class:'rs-hint rs-count-line',role:'status'});
  // Each field accepts only what is left of the entry's 900 characters, so nothing is cut later.
  const limit = () => {
    const used = lines.join('\n').length;
    list.querySelectorAll('textarea').forEach((area,index) => { area.maxLength = Math.max(area.value.length,900 - (used - (lines[index] || '').length)); });
    count.textContent = used < 700 ? '' : used >= 900 ? uiText('900/900: this entry is full. Shorten a result to add more.','900/900: امتلأت هذه الخبرة. اختصر نتيجة لإضافة المزيد.') : `${used}/900`;
    count.classList.toggle('is-full',used >= 900);
  };
  const commit = () => { item.highlights = lines.join('\n').slice(0,900); limit(); sync(); };
  const render = focusIndex => {
    list.replaceChildren();
    lines.forEach((line,lineIndex) => {
      const area = rsEl('textarea',{rows:1,dir:'auto','aria-label':uiText(`Result ${lineIndex + 1}`,`النتيجة ${lineIndex + 1}`),dataset:{rsLine:`${index}:${lineIndex}`}});
      area.value = line;
      const row = rsEl('div',{class:'rs-line' + (line.trim() && !resumeHasNumber(line) ? ' needs' : '')},area,
        rsEl('button',{type:'button',class:'rs-icon-btn rs-line-remove','aria-label':uiText(`Remove result ${lineIndex + 1}`,`إزالة النتيجة ${lineIndex + 1}`),onclick:() => {
          lines.splice(lineIndex,1); if (!lines.length) lines.push(''); commit(); render(Math.max(0,lineIndex - 1));
        }},rsIcon('x')));
      const grow = () => { area.style.height = 'auto'; area.style.height = area.scrollHeight + 'px'; };
      area.addEventListener('input',() => { lines[lineIndex] = area.value.replace(/\r?\n/g,' '); row.classList.toggle('needs',Boolean(area.value.trim()) && !resumeHasNumber(area.value)); grow(); commit(); });
      area.addEventListener('keydown',event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); lines.splice(lineIndex + 1,0,''); commit(); render(lineIndex + 1); }
        else if (event.key === 'Backspace' && !area.value && lines.length > 1) { event.preventDefault(); lines.splice(lineIndex,1); commit(); render(Math.max(0,lineIndex - 1)); }
      });
      list.append(row);
      requestAnimationFrame(grow);
    });
    limit();
    if (focusIndex !== undefined) { const target = list.querySelectorAll('textarea')[focusIndex]; target?.focus(); target?.setSelectionRange(target.value.length,target.value.length); }
  };
  render(); limit();
  wrap.append(list,count,rsEl('button',{type:'button',class:'rs-add-line',onclick:() => { lines.push(''); commit(); render(lines.length - 1); }},rsIcon('plus'),rsEl('span',{text:uiText('Add a result','أضف نتيجة')})));
  return wrap;
}
function resumeSkillsEditor(host) {
  const {profile} = resumeSnapshot;
  host.append(rsEl('p',{class:'rs-help',text:uiText('Skills for this job come first, in this order. The rest of your portfolio skills follow.','المهارات التي تطلبها الوظيفة أولًا بهذا الترتيب، ثم بقية مهارات ملفك.')}));
  const chips = rsEl('div',{class:'rs-chips'});
  const add = value => {
    const items = value.split(',').map(item => cleanResumeText(item,60)).filter(Boolean);
    resumeOptions.prioritySkills = [...new Set([...resumeOptions.prioritySkills,...items])].slice(0,40);
    renderResumeEditor(false); renderResumeSidebar(); resumeEdited();
    rs$('rsEdBody').querySelector('.rs-chip-add')?.focus();
  };
  const earlier = index => {
    const items = resumeOptions.prioritySkills;
    [items[index - 1],items[index]] = [items[index],items[index - 1]];
    renderResumeEditor(false); resumeEdited();
    const target = rs$('rsEdBody').querySelectorAll('.rs-chip-earlier')[index - 2];
    (target || rs$('rsEdBody').querySelector('.rs-chip-add'))?.focus();
  };
  resumeOptions.prioritySkills.forEach((skill,index) => chips.append(rsEl('span',{class:'rs-chip'},
    index ? rsEl('button',{type:'button',class:'rs-chip-earlier','aria-label':uiText(`Move ${skill} earlier`,`قدّم ترتيب ${skill}`),title:uiText('Move earlier','تقديم'),onclick:() => earlier(index)},rsIcon('back','rs-flip')) : null,
    rsEl('span',{dir:'auto',text:skill}),
    rsEl('button',{type:'button','aria-label':uiText(`Remove ${skill}`,`إزالة ${skill}`),onclick:() => { resumeOptions.prioritySkills.splice(index,1); renderResumeEditor(false); renderResumeSidebar(); resumeEdited(); rs$('rsEdBody').querySelector('.rs-chip-add')?.focus(); }},rsIcon('x')))));
  const input = rsEl('input',{class:'rs-chip-add',dir:'auto',maxLength:120,placeholder:uiText('Add a skill and press Enter','أضف مهارة واضغط Enter'),'aria-label':uiText('Add a priority skill','أضف مهارة ذات أولوية')});
  input.addEventListener('keydown',event => { if ((event.key === 'Enter' || event.key === ',') && input.value.trim()) { event.preventDefault(); add(input.value); } });
  chips.append(input); host.append(chips);
  const priority = new Set(resumeOptions.prioritySkills.map(item => item.toLocaleLowerCase()));
  const rest = (profile.tech_stack || []).filter(item => typeof item === 'string' && item.trim() && !priority.has(item.toLocaleLowerCase()));
  if (rest.length) {
    const group = rsEl('div',{class:'rs-portfolio-skills'},rsEl('span',{class:'rs-results-label',text:uiText('From your portfolio (tap to put first)','من ملفك (اضغط لتقديمها)')}));
    const row = rsEl('div',{class:'rs-chips'});
    rest.forEach(skill => row.append(rsEl('button',{type:'button',class:'rs-chip is-loose',dir:'auto','aria-label':uiText(`Put ${skill} first`,`قدّم ${skill}`),onclick:() => add(skill)},rsIcon('plus'),rsEl('span',{text:skill}))));
    group.append(row); host.append(group);
  }
}
function resumePortfolioEditor(host,key) {
  if (key !== 'github' && resumeImportsAvailable()) { resumeImportEditor(host,key); return; }
  resumePortfolioList(host,key);
}
// Newest first: the read-only list, with a count for projects and certificates.
function resumePortfolioList(host,key,{note = true} = {}) {
  const {sections,profile} = resumeSnapshot; const locale = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  if (note) host.append(rsEl('p',{class:'rs-help',text:uiText('These come from your portfolio. Edit them there; the studio picks up changes the next time you open it.','هذه من ملفك. عدّلها هناك، ويقرأ الاستوديو التغييرات عند فتحه في المرة القادمة.')}));
  const limitKey = key === 'projects' ? 'maxProjects' : key === 'certificates' ? 'maxCertificates' : '';
  if (limitKey) {
    const out = rsEl('output',{dir:'ltr',text:String(resumeOptions[limitKey])});
    const set = delta => { resumeOptions[limitKey] = Math.max(1,Math.min(30,resumeOptions[limitKey] + delta)); renderResumeEditor(false); renderResumeSidebar(); resumeEdited(); };
    host.append(rsEl('div',{class:'rs-pop-row rs-limit'},rsEl('span',{id:'rsLimitLabel',text:uiText('Show on the resume','المعروض في السيرة')}),
      rsEl('div',{class:'rs-stepper',role:'group','aria-labelledby':'rsLimitLabel'},
        rsEl('button',{type:'button','aria-label':uiText('Show fewer','عرض أقل'),disabled:resumeOptions[limitKey] <= 1,onclick:() => set(-1)},rsIcon('minus')),out,
        rsEl('button',{type:'button','aria-label':uiText('Show more','عرض أكثر'),disabled:resumeOptions[limitKey] >= 30,onclick:() => set(1)},rsIcon('plus')))));
  }
  const describe = {
    projects:item => [item.title,(item.tags || []).join(' · ')], labs:item => [item.title,(item.tags || []).join(' · ')],
    education:item => [item.institution,[item.degree,item.field_of_study].filter(Boolean).join(' · ')], certificates:item => [item.name,[item.organization,formatResumeDate(item.certificate_date,locale)].filter(Boolean).join(' · ')],
    achievements:item => [item.title,formatResumeDate(item.badge_date,locale)], learning:item => [formatResumeDate(item.post_date,locale,true),cleanResumeText(item.content,90)]
  };
  const list = rsEl('ol',{class:'rs-source'});
  if (key === 'github') list.append(rsEl('li',{},rsEl('strong',{dir:'ltr',text:'github.com/' + getGitHubUsernameForProfile(profile)})));
  else (sections[key] || []).forEach((item,index) => {
    const [title,meta] = describe[key](item);
    const off = limitKey && index >= resumeOptions[limitKey];
    list.append(rsEl('li',{class:off ? 'is-off' : ''},rsEl('strong',{dir:'auto',text:title || '—'}),meta ? rsEl('small',{dir:'auto',text:meta}) : null,off ? rsEl('em',{text:uiText('Not shown','غير معروض')}) : null));
  });
  host.append(list);
}

/* ---------- checks ---------- */
const RESUME_NUMBER_WORDS = /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|dozens?|hundreds?|thousands?|millions?)\b|(?:^|\s)(?:اثنا?ن|اثنين|ثلاث|أربع|خمس|ست|سبع|ثماني?|تسع|عشر|عشرات|مئات|آلاف)ة?(?=\s|$)/i;
function resumeHasNumber(text) { return /[0-9\u0660-\u0669\u06f0-\u06f9%]/.test(text) || RESUME_NUMBER_WORDS.test(text); }
function computeResumeIssues() {
  const {profile} = resumeSnapshot; const links = getProfileSocialLinks(profile);
  const on = key => resumeOptions.included.includes(key);
  const issues = []; const passes = [];
  if (!resumeOptions.targetRole) issues.push({id:'role',key:'header',anchor:'role',ghost:uiText('+ Target role','+ الدور المستهدف'),field:'targetRole',
    title:uiText('Add the role you are applying for','أضف الدور الذي تتقدم له'),detail:uiText('It sits under your name and tells a reader what this resume is for.','يظهر تحت اسمك ويوضح للقارئ غرض هذه السيرة.')});
  if (!links.linkedin) issues.push({id:'linkedin',key:'header',anchor:'contacts',ghost:'+ LinkedIn',
    title:uiText('No LinkedIn link','لا يوجد رابط LinkedIn'),detail:uiText('Optional, but many recruiters look for it. Add it to your portfolio profile.','اختياري، لكن كثيرًا من مسؤولي التوظيف يبحثون عنه. أضفه إلى ملفك الشخصي.')});
  if (on('experience')) resumeOptions.experience.forEach((item,entry) => item.highlights.split('\n').forEach((line,lineIndex) => {
    if (line.trim() && !resumeHasNumber(line)) issues.push({id:`n-${entry}-${lineIndex}`,key:'experience',entry,line:lineIndex,target:`[data-rs-line="${entry}:${lineIndex}"]`,wave:true,
      title:uiText('Add a number to this result','أضف رقمًا لهذه النتيجة'),detail:uiText('A size, share or time makes it concrete, if it is true.','حجم أو نسبة أو مدة تجعلها ملموسة، إن كانت صحيحة.')});
  }));
  if (on('experience')) resumeExperienceIssues().forEach(issue => issues.push(issue));
  if (on('projects')) {
    const picked = resumeChosenItems(resumeSnapshot,resumeOptions).projects || (resumeSnapshot.sections.projects || []).slice(0,resumeOptions.maxProjects);
    picked.filter(item => !String(item.description || '').trim()).forEach(item => issues.push({id:`project-text-${item.id}`,key:'projects',
      title:uiText('A project has no description','مشروع بلا وصف'),detail:item.title || ''}));
  }
  if (resumeLastPageCount > 2 && !resumeOptions.onePage && resumeOptions.layout !== 'academic') issues.push({id:'many-pages',key:'',
    title:uiText('Longer than two pages','أطول من صفحتين'),detail:uiText('Keep what matters for this role; hide or shorten the rest.','أبقِ ما يهم هذا الدور، وأخفِ الباقي أو اختصره.')});
  const summary = resumeOptions.summary || profile.bio || profile.description || '';
  const words = summary.trim().split(/\s+/).filter(Boolean).length;
  const sentences = summary.split(/[.!?؟\n]+/).map(item => item.trim()).filter(Boolean);
  if (on('summary') && words >= 30 && sentences.length && words / sentences.length > 28) issues.push({id:'summary-sentences',key:'summary',target:'[data-rs-key="summary"]:not(h2)',field:'summary',
    title:uiText('Long sentences in the summary','جمل طويلة في الملخص'),detail:uiText('Shorter sentences are easier to scan.','الجمل الأقصر أسهل في القراءة السريعة.')});
  if (on('summary') && words > 70) issues.push({id:'summary-long',key:'summary',target:'[data-rs-key="summary"]:not(h2)',field:'summary',
    title:uiText('Long summary','ملخص طويل'),detail:uiText(`${words} words; 30 to 60 reads quickly.`,`${words} كلمة؛ من 30 إلى 60 تُقرأ بسرعة.`)});
  else if (on('summary') && words && words < 12) issues.push({id:'summary-short',key:'summary',target:'[data-rs-key="summary"]:not(h2)',field:'summary',
    title:uiText('Very short summary','ملخص قصير جدًا'),detail:uiText('Two or three sentences about the role and what you bring.','جملتان أو ثلاث عن الدور وما تقدمه.')});
  else if (on('summary') && words) passes.push(uiText('Summary length is easy to scan','طول الملخص مناسب للقراءة السريعة'));
  const readiness = getResumeReadiness(availableResumeSections());
  const readinessKey = {Identity:'header',Summary:'summary',Skills:'skills',Projects:'projects',Background:'experience',Contact:'header',Structure:''};
  readiness.checks.forEach(([ready,,label,message]) => {
    if (label === 'Target role' || (label === 'Summary' && issues.some(issue => issue.key === 'summary'))) return;
    const passText = {Identity:['Your name is on the page','اسمك ظاهر في الصفحة'],Skills:['Three or more skills','ثلاث مهارات أو أكثر'],Projects:['At least one project','مشروع واحد على الأقل'],
      Background:['Education or experience is included','التعليم أو الخبرة مضمّنة'],Contact:['A public contact link','وسيلة تواصل عامة'],Structure:['Three or more sections','ثلاثة أقسام أو أكثر']}[label];
    if (ready && passText) passes.push(uiText(...passText));
    if (ready) return;
    issues.push({id:'ready-' + label,key:readinessKey[label] || '',title:resumeReadinessText(message),detail:resumeReadinessText(label)});
  });
  const locale = getResumeDocumentLocale(resumeSnapshot,resumeOptions);
  const script = text => { const arabic = (text.match(/[\u0600-\u06ff]/g) || []).length; const latin = (text.match(/[a-z]/gi) || []).length; return arabic + latin < 25 ? '' : arabic > latin * 4 ? 'ar' : latin > arabic * 4 ? 'en' : ''; };
  const summaryScript = on('summary') ? script(resumeOptions.summary) : '';
  if (summaryScript && summaryScript !== locale) issues.push({id:'summary-language',key:'summary',field:'summary',
    title:uiText('The summary is in another language','الملخص بلغة أخرى'),detail:locale === 'ar' ? uiText('This is an Arabic resume.','هذه سيرة عربية.') : uiText('This is an English resume.','هذه سيرة إنجليزية.')});
  if (resumeOptions.email && links.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(links.email)) issues.push({id:'email-shape',key:'header',
    title:uiText('Your public email looks incomplete','بريدك العام يبدو ناقصًا'),detail:uiText('Check it in your portfolio settings.','راجعه في إعدادات ملفك.')});
  resumeOptions.selected.filter(key => on(key) && (resumeSnapshot.sections[key] || []).length && !resumeChosenItems(resumeSnapshot,resumeOptions)[key].length).forEach(key => issues.push({id:`chosen-none-${key}`,key,
    title:uiText(`No ${resumeSectionName(key)} chosen`,`لم يُختر شيء من ${resumeSectionName(key)}`),detail:uiText('Check the items to show, or let the newest show automatically.','حدّد العناصر التي تظهر، أو دع الأحدث يظهر تلقائيًا.')}));
  const infos = [];
  if (locale === 'ar') infos.push(uiText('Some international applicant tracking systems read Arabic PDFs only in part. Keep an English version for those applications.','بعض أنظمة فرز المتقدمين العالمية لا تقرأ ملفات PDF العربية إلا جزئيًا. احتفظ بنسخة إنجليزية لتلك الطلبات.'));
  if (resumeOptions.onePage && resumeLastPageCount > 1) issues.push({id:'one-page',key:'',title:uiText('Does not fit one page yet','لم تتسع لصفحة واحدة بعد'),detail:uiText('Hide a section or shorten long entries.','أخفِ قسمًا أو اختصر العناصر الطويلة.')});
  passes.push(uiText('Text a parser can read: one column, standard headings','نص يُقرأ آليًا: عمود واحد وعناوين معروفة'));
  const order = ['header',...resumeOptions.order];
  issues.sort((a,b) => Number(!a.key) - Number(!b.key) || order.indexOf(a.key) - order.indexOf(b.key));
  return {issues,passes,infos};
}
/* Experience lines (phase 4): dates that cannot be right, repeated or overlong results,
   results that start with "I", the same opening verb again and again. Advice only; it
   never suggests numbers or claims that are not the owner's. */
function resumeExperienceIssues() {
  const issues = [];
  const now = new Date(); const thisMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2,'0')}`;
  const experience = resumeOptions.experience;
  experience.forEach((item,entry) => {
    const name = [item.role,item.organization].filter(Boolean).join(' — ') || `${resumeSectionLabel('experience')} ${entry + 1}`;
    if (item.start && item.end && !item.current && item.end < item.start) issues.push({id:`dates-${entry}`,key:'experience',entry,target:`[data-rs-entry="${entry}"] .meta`,
      title:uiText('End date is before the start date','تاريخ النهاية قبل تاريخ البداية'),detail:name});
    else if (item.start > thisMonth || (!item.current && item.end > thisMonth)) issues.push({id:`future-${entry}`,key:'experience',entry,target:`[data-rs-entry="${entry}"] .meta`,
      title:uiText('A date is in the future','تاريخ في المستقبل'),detail:name});
    if (!item.start && (item.role || item.organization)) issues.push({id:`nodate-${entry}`,key:'experience',entry,
      title:uiText('Add when this started','أضف تاريخ البداية'),detail:name});
    const results = item.highlights.split('\n').filter(line => line.trim()).length;
    if (!results && (item.role || item.organization)) issues.push({id:`empty-${entry}`,key:'experience',entry,
      title:uiText('Add what you did here','أضف ما أنجزته هنا'),detail:name});
    else if (results > 6) issues.push({id:`many-${entry}`,key:'experience',entry,
      title:uiText('Many results in one entry','نتائج كثيرة في خبرة واحدة'),detail:uiText(`${results} results; the strongest three to six read best.`,`${results} نتائج؛ أقوى ثلاث إلى ست أفضل للقراءة.`)});
    if (!item.role || !item.organization) issues.push({id:`incomplete-${entry}`,key:'experience',entry,
      title:!item.role ? uiText('Add the role','أضف الدور') : uiText('Add the organization','أضف الجهة'),detail:name});
  });
  if (experience.filter(item => item.current).length > 1) issues.push({id:'current-many',key:'experience',
    title:uiText('More than one current job','أكثر من عمل حالي'),detail:uiText('Fine if it is true; otherwise add an end date.','لا بأس إن كان صحيحًا؛ وإلا أضف تاريخ النهاية.')});
  const seen = new Map(); const openers = new Map();
  experience.forEach((item,entry) => item.highlights.split('\n').forEach((raw,line) => {
    const text = raw.trim(); if (!text) return;
    const target = `[data-rs-line="${entry}:${line}"]`;
    const key = normalizeResumeTerm(text).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    if (seen.has(key)) issues.push({id:`repeat-${entry}-${line}`,key:'experience',entry,line,target,
      title:uiText('This result appears twice','هذه النتيجة مكررة'),detail:uiText('Keep it where it fits best.','أبقِها حيث تناسب أكثر.')});
    else seen.set(key,true);
    if (text.length > 220) issues.push({id:`long-${entry}-${line}`,key:'experience',entry,line,target,
      title:uiText('Long result','نتيجة طويلة'),detail:uiText(`${text.length} characters; one or two lines read best.`,`${text.length} حرفًا؛ سطر أو سطران أفضل للقراءة.`)});
    if (/^(?:i|i'm|i’ve|i've|my|we)\b/i.test(text) || /^(?:أنا|انا)\s/.test(text)) issues.push({id:`first-${entry}-${line}`,key:'experience',entry,line,target,
      title:uiText('Starts with “I”','تبدأ بـ«أنا»'),detail:uiText('Start with what you did; the reader knows it was you.','ابدأ بما فعلته؛ القارئ يعرف أنه أنت.')});
    const first = canonicalResumeTerm((text.match(RESUME_TOKEN_PATTERN) || [''])[0],true);
    if (first && first.length > 2) { const entryList = openers.get(first) || {label:(text.match(RESUME_TOKEN_PATTERN) || [''])[0],count:0}; entryList.count++; openers.set(first,entryList); }
  }));
  openers.forEach(({label,count},term) => { if (count >= 3) issues.push({id:`opener-${term}`,key:'experience',
    title:uiText(`${count} results start with “${label}”`,`${count} نتائج تبدأ بـ«${label}»`),detail:uiText('Varied verbs read better, when they are just as true.','تنويع الأفعال أفضل للقراءة، ما دامت صحيحة بالقدر نفسه.')}); });
  return issues;
}
function renderResumeChecks() {
  if (!rsUI.editing || !resumeSnapshot) return;
  const {issues,passes,infos} = computeResumeIssues();
  const before = rsUI.issues.map(issue => issue.id);
  rsUI.issues = issues;
  markResumeSectionIssues();
  rs$('portfolioCvDialog').querySelectorAll('[data-rs-count]').forEach(badge => { badge.textContent = String(issues.length); badge.hidden = !issues.length; });
  // Read after the visible words, so the spoken name starts with what is on screen.
  rs$('portfolioCvDialog').querySelectorAll('[data-rs-count-text]').forEach(text => { text.textContent = issues.length ? uiText(' to review',' للمراجعة') : uiText(', all clear','، لا ملاحظات'); });
  rs$('rsCkSum').textContent = issues.length ? uiText(`${issues.length} to review`,`${issues.length} للمراجعة`) : uiText('All clear','لا ملاحظات');
  rs$('rsCkSum').classList.toggle('is-clear',!issues.length);
  const list = rs$('rsCkList'); list.replaceChildren();
  issues.forEach((issue,index) => {
    const button = rsEl('button',{type:'button',onclick:() => goToResumeIssue(issue.id,'list')},
      rsEl('b',{class:'rs-num',text:String(index + 1)}),rsEl('span',{},rsEl('strong',{text:issue.title}),rsEl('span',{text:(issue.key ? resumeSectionName(issue.key) + ' — ' : '') + issue.detail})));
    list.append(rsEl('li',{class:'rs-ck-issue' + (issue.id === rsUI.focusIssue ? ' is-focus' : ''),dataset:{rsIssue:issue.id}},button));
  });
  infos.forEach(text => list.append(rsEl('li',{class:'rs-ck-pass rs-ck-info'},rsIcon('alert'),rsEl('span',{text}))));
  passes.forEach(text => list.append(rsEl('li',{class:'rs-ck-pass'},rsIcon('check'),rsEl('span',{text}))));
  const resolved = before.filter(id => rsUI.markedIds.has(id) && !issues.some(issue => issue.id === id));
  if (resolved.length && before.length) productStatus('resumeStatus',uiText('Check resolved. Its note is gone from the page.','حُلّت الملاحظة واختفت من الصفحة.'),true);
}
function goToResumeIssue(id,from) {
  const issue = rsUI.issues.find(item => item.id === id); if (!issue) return;
  rsUI.focusIssue = id;
  if (issue.key) selectResumeSection(issue.key,{entry:issue.entry,from:from === 'list' && rsPhone.matches ? 'list' : 'page'});
  if (!rsPhone.matches) setResumeChecks(true);
  rs$('rsCkList').querySelectorAll('.rs-ck-issue').forEach(item => item.classList.toggle('is-focus',item.dataset.rsIssue === id));
  let mark = rs$('rsOvMarks').querySelector(`.rs-pmark[data-rs-issue="${id}"]`);
  if (mark?.hidden) mark = rs$('rsOvMarks').querySelector(`.rs-pmark[data-rs-issue="${mark.dataset.head}"]`);
  if (mark && from === 'list') {
    mark.scrollIntoView({behavior:rsReduceMotion.matches ? 'auto' : 'smooth',block:'center'});
    mark.classList.remove('is-pulse'); void mark.offsetWidth; mark.classList.add('is-pulse');
  }
  const selector = issue.line !== undefined ? `[data-rs-line="${issue.entry}:${issue.line}"]` : issue.field ? `[data-rs-field="${issue.field}"]` : '';
  const field = selector ? rs$('rsEdBody').querySelector(selector) : null;
  if (field) setTimeout(() => field.focus({preventScroll:false}),rsPhone.matches ? 360 : 120);
}

/* ---------- panels, popover, checks open state ---------- */
function setResumePanel(name) {
  if (!rsUI.mounted) return;
  rsUI.panel = rsPhone.matches ? name : '';
  const dialog = rs$('portfolioCvDialog');
  dialog.dataset.panel = rsUI.panel;
  rs$('rsScrim').hidden = !rsUI.panel;
  dialog.querySelectorAll('[data-rs-m]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.rsM === rsUI.panel || (button.dataset.rsM === 'page' && !rs$('rsPagePop').hidden))));
  const focusTarget = {sections:'#rsSecList .is-active .rs-sec-main',edit:'#rsEdTitle',checks:'#rsChecksHead'}[rsUI.panel];
  if (focusTarget) requestAnimationFrame(() => dialog.querySelector(focusTarget)?.focus({preventScroll:true}));
}
function setResumePopover(open) {
  const pop = rs$('rsPagePop'); if (!pop) return;
  const wasOpen = !pop.hidden;
  pop.hidden = !open;
  rs$('rsPageBtn').setAttribute('aria-expanded',String(open));
  rs$('portfolioCvDialog').classList.toggle('pop-open',open);
  if (open) { if (rsPhone.matches) setResumePanel(''); rs$('rsScrim').hidden = !rsPhone.matches; rs$('rsPopTitle').focus({preventScroll:true}); }
  else if (wasOpen) { rs$('rsScrim').hidden = !rsUI.panel; if (pop.contains(document.activeElement) || document.activeElement === document.body) (rsPhone.matches ? rs$('portfolioCvDialog').querySelector('[data-rs-m="page"]') : rs$('rsPageBtn')).focus({preventScroll:true}); }
  rs$('portfolioCvDialog').querySelectorAll('[data-rs-m="page"]').forEach(button => button.setAttribute('aria-pressed',String(open)));
}
function setResumeChecks(open,store = true) {
  rsUI.checksOpen = open;
  rs$('portfolioCvDialog').classList.toggle('checks-open',open);
  [rs$('rsChecksHead'),rs$('rsChecksToggle')].forEach(button => button.setAttribute('aria-expanded',String(open)));
  if (rsPhone.matches) setResumePanel(open ? 'checks' : '');
  else if (store) saveResumeUIPrefs();
}
// Escape, Android Back and browser Back close these before the studio itself.
function closeResumeWorkspacePanel() {
  if (!rsUI.mounted) return false;
  if (closeResumeToolPanels()) return true;
  if (!rs$('rsPagePop').hidden) { setResumePopover(false); return true; }
  if (rsUI.panel) {
    const was = rsUI.panel;
    if (was === 'checks') { rsUI.checksOpen = false; rs$('portfolioCvDialog').classList.remove('checks-open'); }
    setResumePanel('');
    rs$('portfolioCvDialog').querySelector(`[data-rs-m="${was === 'edit' ? 'sections' : was}"]`)?.focus({preventScroll:true});
    return true;
  }
  return false;
}

/* ---------- stage: zoom and size ---------- */
function resumePagePixels() { return (RESUME_PAPER[resumeOptions?.paper] || RESUME_PAPER.A4).width * RS_MM; }
function resumeFitZoom() {
  const scroller = rs$('rsDeskScroll'); const pad = rsPhone.matches ? 20 : 64;
  return Math.max(.25,Math.min(rsPhone.matches ? 1 : 1.15,(scroller.clientWidth - pad) / resumePagePixels()));
}
function resumeFitPageZoom() {
  const paper = RESUME_PAPER[resumeOptions?.paper] || RESUME_PAPER.A4;
  return Math.max(.2,Math.min(resumeFitZoom(),(rs$('rsDeskScroll').clientHeight - 36) / (paper.height * RS_MM)));
}
function currentResumeZoom() { return rsUI.zoom || (rsUI.fitPage ? resumeFitPageZoom() : resumeFitZoom()); }
function changeResumeZoom(step) {
  if (step === 'fit') { rsUI.fitPage = !rsUI.zoom && !rsUI.fitPage; rsUI.zoom = null; }
  else rsUI.zoom = Math.round(Math.min(2,Math.max(.3,currentResumeZoom() + Number(step) * .1)) * 100) / 100;
  layoutResumeStage();
  if (step === 'fit' && rsUI.fitPage) showResumePage(resumeCurrentPage());
}

/* ---------- page navigation ---------- */
function resumePageTops() {
  const doc = rs$('portfolioCvFrame').contentDocument; if (!doc?.body) return [];
  const origin = doc.documentElement.getBoundingClientRect().top; const z = currentResumeZoom();
  const paper = rs$('resumePaper').offsetTop - rs$('rsDeskScroll').offsetTop;
  return [...doc.querySelectorAll('.resume-page')].map(page => paper + (page.getBoundingClientRect().top - origin) * z);
}
function resumeCurrentPage(tops = resumePageTops()) {
  const scroller = rs$('rsDeskScroll'); const middle = scroller.scrollTop + scroller.clientHeight / 2;
  if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2 && scroller.scrollTop > 0) return tops.length - 1;
  return Math.max(0,tops.filter(top => top <= middle).length - 1);
}
function renderResumePager() {
  const tops = resumePageTops(); const pager = rs$('rsPager');
  pager.hidden = tops.length < 2;
  if (pager.hidden) return;
  const page = resumeCurrentPage(tops);
  rs$('rsPagerOut').textContent = `${page + 1} / ${tops.length}`;
  pager.querySelector('[data-rs-page-step="-1"]').disabled = page === 0;
  pager.querySelector('[data-rs-page-step="1"]').disabled = page === tops.length - 1;
}
function showResumePage(index) {
  const tops = resumePageTops(); if (!tops.length) return;
  rs$('rsDeskScroll').scrollTo({top:Math.max(0,tops[Math.max(0,Math.min(tops.length - 1,index))] - 12),behavior:rsReduceMotion.matches ? 'auto' : 'smooth'});
}
function layoutResumeStage() {
  if (!rsUI.mounted || !resumeOptions) return;
  const frame = rs$('portfolioCvFrame'); const doc = frame.contentDocument;
  const width = resumePagePixels();
  const height = doc?.body ? Math.max(doc.body.scrollHeight,doc.documentElement.scrollHeight) : 0;
  const z = currentResumeZoom();
  frame.style.width = width + 'px'; frame.style.height = height + 'px';
  const inner = rs$('rsStageInner'); inner.style.width = width + 'px'; inner.style.height = height + 'px'; inner.style.transform = `scale(${z})`;
  inner.style.setProperty('--z',String(z));
  spreadResumeMarks();
  const stage = rs$('resumePaper'); stage.style.width = (width * z) + 'px'; stage.style.height = (height * z) + 'px';
  rs$('rsZoomOut').textContent = Math.round(z * 100) + '%';
  const fit = rs$('portfolioCvDialog').querySelector('[data-rs-zoom="fit"]');
  const next = !rsUI.zoom && !rsUI.fitPage ? rsT('fitPage') : rsT('fit');
  fit.setAttribute('aria-label',next); fit.title = next;
  renderResumePager();
}

/* ---------- proof marks ---------- */
function onResumeLayout(count) {
  const doc = rs$('portfolioCvFrame').contentDocument;
  rsUI.resumeRtl = doc?.documentElement.dir === 'rtl';
  rs$('rsOverlay').dir = rsUI.resumeRtl ? 'rtl' : 'ltr';
  rs$('resumePages').textContent = uiText(`${count} ${resumeOptions.paper} page${count === 1 ? '' : 's'}`,`${count} ${count === 1 ? 'صفحة' : 'صفحات'} ${resumeOptions.paper}`) + (resumeOptions.onePage ? uiText(count === 1 ? ' · fits one page' : ' · more than one page',count === 1 ? ' · صفحة واحدة' : ' · أكثر من صفحة') : '');
  rs$('resumePages').classList.toggle('needs-trim',resumeOptions.onePage && count > 1);
  if (rsUI.editing) renderResumeChecks();
  decorateResumeStage();
}
function rsRect(element,origin) {
  const rect = element.getBoundingClientRect();
  return {top:rect.top - origin.top,bottom:rect.bottom - origin.top,left:rect.left - origin.left,right:rect.right - origin.left,height:rect.height,width:rect.width};
}
function resumeTextRects(doc,element,origin) {
  const range = doc.createRange(); range.selectNodeContents(element);
  return [...range.getClientRects()].filter(rect => rect.width).map(rect => ({top:rect.top - origin.top,bottom:rect.bottom - origin.top,left:rect.left - origin.left,right:rect.right - origin.left}));
}
function resumeLastLine(rects) {
  if (!rects.length) return null;
  const bottom = Math.max(...rects.map(rect => rect.bottom)); const row = rects.filter(rect => rect.bottom > bottom - 4);
  return {bottom,top:Math.min(...row.map(rect => rect.top)),left:Math.min(...row.map(rect => rect.left)),right:Math.max(...row.map(rect => rect.right))};
}
/* A dashed "+ …" slot goes only where it covers no text: after one of its lines, else
   above the name, else nowhere (its numbered note still says what is missing). */
function placeResumeGhost(ghost,{after,above},taken,box,rtl) {
  const width = ghost.offsetWidth; const height = ghost.offsetHeight; const edge = box.pad * .8;
  // Centred on the line first; hanging from its top clears a slot placed on the line above.
  const spots = after.filter(Boolean).flatMap(line => {
    const left = rtl ? line.left - 14 - width : line.right + 14;
    return [{left,top:(line.top + line.bottom - height) / 2},{left,top:line.top}];
  });
  if (above) spots.push({left:rtl ? above.right - width : above.left,top:above.top - height - 2});
  const spot = spots.find(({left,top}) => left >= box.left + edge && left + width <= box.right - edge && top >= box.top + 4 &&
    !taken.some(other => left < other.right + 4 && left + width > other.left - 4 && top < other.bottom && top + height > other.top));
  if (!spot) { ghost.remove(); return null; }
  ghost.style.left = spot.left + 'px'; ghost.style.top = spot.top + 'px';
  const placed = {left:spot.left,right:spot.left + width,top:spot.top,bottom:spot.top + height};
  taken.push(placed);
  return placed;
}
/* Notes on neighbouring lines would sit on top of each other. One is nudged down while it
   stays beside its line; past that it joins the mark above, which shows how many joined. */
function spreadResumeMarks() {
  let head = null; let floor = 0;
  const marks = [...rs$('rsOvMarks').querySelectorAll('.rs-pmark')].sort((a,b) => a.dataset.top - b.dataset.top);
  marks.forEach(mark => { mark.hidden = false; delete mark.dataset.more; delete mark.dataset.head; mark.setAttribute('aria-label',mark.dataset.label); });
  // Every note is the same size: read it once. Reading it between the moves below would lay the page out again each time.
  const size = (marks[0]?.offsetHeight || 0) * 1.15;
  marks.forEach(mark => {
    const own = Number(mark.dataset.top); const top = Math.max(own,floor);
    if (head && top - own > size * .8) {
      mark.hidden = true; mark.dataset.head = head.dataset.rsIssue;
      const more = Number(head.dataset.more || 0) + 1; head.dataset.more = String(more);
      head.setAttribute('aria-label',head.dataset.label + uiText(` (and ${more} more beside it)`,` (و${more} بجانبها)`));
      return;
    }
    mark.style.top = top + 'px'; floor = top + size; head = mark;
  });
}
function decorateResumeStage() {
  const doc = rs$('portfolioCvFrame').contentDocument; const layer = rs$('rsOvMarks');
  layer.replaceChildren(); rsUI.segments = new Map(); rsUI.markedIds = new Set();
  if (!doc?.body || !rsUI.editing) { rs$('rsOverlay').querySelectorAll('.rs-bracket').forEach(element => element.remove()); return; }
  const origin = doc.documentElement.getBoundingClientRect();
  const pages = [...doc.querySelectorAll('.resume-page')];
  const pageBox = page => { const box = rsRect(page,origin); const style = doc.defaultView.getComputedStyle(page); return {...box,pad:parseFloat(style.paddingLeft) || 40}; };
  // Section segments: one per page a section touches.
  doc.querySelectorAll('[data-rs-key]').forEach(element => {
    const page = element.closest('.resume-page'); const rect = rsRect(element,origin);
    if (!page || !rect.height) return;
    const key = element.dataset.rsKey; const pageIndex = pages.indexOf(page);
    const list = rsUI.segments.get(key) || []; let segment = list.find(item => item.page === pageIndex);
    if (!segment) { segment = {page:pageIndex,top:rect.top,bottom:rect.bottom,box:pageBox(page)}; list.push(segment); }
    segment.top = Math.min(segment.top,rect.top); segment.bottom = Math.max(segment.bottom,rect.bottom);
    rsUI.segments.set(key,list);
  });
  const pad = 6;
  for (const [key,segments] of rsUI.segments) {
    segments.forEach((segment,index) => {
      const {box} = segment; const inset = box.pad * .45;
      const hit = rsEl('button',{type:'button',class:'rs-hit' + (key === rsUI.selected ? ' is-selected' : ''),dataset:{rsKey:key},tabindex:index ? '-1' : '0',
        'aria-label':uiText(`Edit ${resumeSectionName(key)}`,`تحرير ${resumeSectionName(key)}`),
        style:`top:${segment.top - pad}px;left:${box.left + inset}px;width:${box.width - inset * 2}px;height:${segment.bottom - segment.top + pad * 2}px`},
      rsEl('span',{class:'rs-edit-pill','aria-hidden':'true',text:uiText('Edit','تحرير')}));
      hit.addEventListener('click',event => {
        // Links on the page (certificates, projects) still open: the overlay passes them through.
        if (event.detail !== 0) {
          const now = doc.documentElement.getBoundingClientRect();
          const target = doc.elementFromPoint(box.left + inset + event.offsetX + now.left,segment.top - pad + event.offsetY + now.top);
          const link = target?.closest('a[href]');
          if (link && /^(https?|mailto):$/.test(new URL(link.href,doc.baseURI).protocol)) { window.open(link.href,'_blank','noopener,noreferrer'); return; }
        }
        let entry;
        if (key === 'experience') {
          const y = segment.top - pad + event.offsetY / 1;
          const article = [...doc.querySelectorAll('[data-rs-key="experience"][data-rs-entry]')].find(element => { const rect = rsRect(element,origin); return y >= rect.top - 4 && y <= rect.bottom + 4; });
          if (article) entry = Number(article.dataset.rsEntry);
        }
        selectResumeSection(key,{entry,from:event.detail === 0 ? 'keyboard' : 'page'});
      });
      layer.append(hit);
    });
  }
  // Check notes, numbered in list order; underlines and ghost slots.
  // Text already on page 1, measured only when an empty slot needs a free spot.
  const taken = pages[0] && rsUI.issues.some(issue => issue.ghost) ? [...pages[0].querySelectorAll('h1, h2, h3, p, li, .contacts > *')].flatMap(element => resumeTextRects(doc,element,origin)) : [];
  let slot = null;
  rsUI.issues.forEach((issue,index) => {
    let anchor = null;
    if (issue.target) anchor = doc.querySelector(issue.target);
    else if (issue.anchor === 'contacts') anchor = doc.querySelector('header .contacts');
    else if (issue.anchor === 'role') anchor = doc.querySelector('header .specialty') || doc.querySelector('header h1');
    if (!anchor) return;
    const page = anchor.closest('.resume-page'); if (!page) return;
    const box = pageBox(page); const rect = rsRect(anchor,origin);
    if (issue.wave) doc.querySelectorAll(issue.target).forEach(element => {
      const range = doc.createRange(); range.selectNodeContents(element.querySelector('span') || element);
      [...range.getClientRects()].forEach(line => layer.append(rsEl('span',{class:'rs-wave','aria-hidden':'true',
        style:`top:${line.bottom - origin.top - 1}px;left:${line.left - origin.left}px;width:${line.width}px`})));
    });
    if (issue.ghost) {
      const own = issue.anchor === 'contacts' ? anchor.lastElementChild || anchor : anchor;
      const heading = doc.querySelector('header h1'); const nameRects = heading ? resumeTextRects(doc,heading,origin) : [];
      const name = resumeLastLine(nameRects);
      const ghost = rsEl('button',{type:'button',class:'rs-ghost',dir:'auto',text:issue.ghost,'aria-label':issue.title,onclick:() => goToResumeIssue(issue.id,'page')});
      layer.append(ghost);
      slot = placeResumeGhost(ghost,{after:[own === heading ? name : resumeLastLine(resumeTextRects(doc,own,origin)),name,slot],above:nameRects[0]},taken,box,rsUI.resumeRtl) || slot;
    }
    const markX = rsUI.resumeRtl ? box.left + box.pad * .22 : box.right - box.pad * .22;
    const label = `${uiText('Check','ملاحظة')} ${index + 1}: ${issue.title}`;
    const mark = rsEl('button',{type:'button',class:'rs-pmark',dataset:{rsIssue:issue.id,top:String(rect.top),label},text:String(index + 1),'aria-label':label,
      style:`top:${rect.top}px;${rsUI.resumeRtl ? 'left' : 'right'}:${rsUI.resumeRtl ? markX : origin.width - markX}px`,onclick:() => goToResumeIssue(issue.id,'page')});
    if (rsUI.resumeRtl) mark.classList.add('is-start');
    layer.append(mark); rsUI.markedIds.add(issue.id);
  });
  spreadResumeMarks();
  moveResumeBracket(false);
}
/* The bracket glides to the selected section: the studio's one orchestrated motion. */
function moveResumeBracket(animate) {
  const overlay = rs$('rsOverlay'); if (!overlay) return;
  const segments = rsUI.editing ? rsUI.segments.get(rsUI.selected) || [] : [];
  const brackets = [...overlay.querySelectorAll('.rs-bracket')];
  while (brackets.length < segments.length) { const bracket = rsEl('span',{class:'rs-bracket','aria-hidden':'true'}); overlay.append(bracket); brackets.push(bracket); }
  brackets.forEach((bracket,index) => {
    const segment = segments[index];
    if (!segment) { bracket.remove(); return; }
    const {box} = segment; const x = rsUI.resumeRtl ? box.right - box.pad * .42 - 10 : box.left + box.pad * .42;
    bracket.classList.toggle('no-anim',!animate || rsReduceMotion.matches);
    bracket.style.left = x + 'px'; bracket.style.top = (segment.top - 4) + 'px'; bracket.style.height = (segment.bottom - segment.top + 8) + 'px';
  });
}
