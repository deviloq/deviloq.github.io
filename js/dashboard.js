/* Owner workspace (Dashboard mode): bento overview drawn from the data main.js already
   loaded, plus a Ctrl/Cmd+K command palette. No library; text is set with textContent.
   Reads main.js globals: portfolioItems, learningPosts, certificates, growthItems,
   currentLearningItems, knowledgeSections, educationItems, achievementBadges,
   testimonials, currentProfile, signedInProfile, isAdmin, isPlatformAdmin. */
(() => {
  const $ = id => document.getElementById(id);
  const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lang = () => (document.documentElement.lang === "ar" ? "ar" : "en");
  const tr = (en, ar) => (lang() === "ar" ? ar : en);
  const EASE = "cubic-bezier(.16, 1, .3, 1)";
  const list = value => (Array.isArray(value) ? value : []);
  const safe = fn => { try { return fn(); } catch { return undefined; } };

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ws-i");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `#wsi-${name}`);
    svg.append(use);
    return svg;
  }

  const KINDS = {
    project: { en: "Projects", ar: "المشاريع", one: ["project", "مشروعًا"], hash: "#projects" },
    lab: { en: "Labs", ar: "المختبرات", one: ["lab", "مختبرًا"], hash: "#labs" },
    note: { en: "Learning posts", ar: "منشورات التعلّم", one: ["learning post", "منشور تعلّم"], hash: "#learning-log" },
    cert: { en: "Certificates", ar: "الشهادات", one: ["certificate", "شهادة"], hash: "#certificates" },
    goal: { en: "Goals and roadmap", ar: "الأهداف والخارطة", one: ["goal", "هدفًا"], hash: "#growth" }
  };

  function collect() {
    const items = list(safe(() => portfolioItems));
    const growth = list(safe(() => growthItems));
    return {
      projects: items.filter(item => item.type === "project"),
      labs: items.filter(item => item.type === "lab"),
      posts: list(safe(() => learningPosts)),
      certs: list(safe(() => certificates)),
      goals: growth.filter(item => item.item_type === "goal"),
      roadmap: growth.filter(item => item.item_type === "roadmap"),
      resources: growth.filter(item => item.item_type === "resource"),
      learning: list(safe(() => currentLearningItems)),
      knowledge: list(safe(() => knowledgeSections)),
      education: list(safe(() => educationItems)),
      badges: list(safe(() => achievementBadges)),
      testimonials: list(safe(() => testimonials)),
      profile: safe(() => currentProfile) || {}
    };
  }

  const firstLine = text => String(text || "").split(/\n/)[0].trim().slice(0, 70);
  // Arabic count forms: [one, two, 3-10, 11+], e.g. ["عنصر", "عنصران", "عناصر", "عنصرًا"].
  function arCount(n, forms) {
    if (n === 0) return `0 ${forms[0]}`;
    if (n === 1) return `1 ${forms[0]}`;
    if (n === 2) return forms[1];
    const rest = n % 100;
    return `${n} ${rest >= 3 && rest <= 10 ? forms[2] : forms[3]}`;
  }
  const enCount = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const plural = (n, en1, enN, arForms) => (lang() === "ar" ? arCount(n, arForms) : enCount(n, en1, enN));
  const AR = {
    piece: ["عنصر", "عنصران", "عناصر", "عنصرًا"],
    change: ["تغيير", "تغييران", "تغييرات", "تغييرًا"],
    day: ["يوم", "يومان", "أيام", "يومًا"],
    focus: ["مجال تعلّم", "مجالا تعلّم", "مجالات تعلّم", "مجال تعلّم"],
    topic: ["موضوع معرفة", "موضوعا معرفة", "مواضيع معرفة", "موضوع معرفة"],
    resource: ["مورد", "موردان", "موارد", "موردًا"],
    education: ["مؤهل", "مؤهلان", "مؤهلات", "مؤهلًا"],
    badge: ["شارة", "شارتان", "شارات", "شارة"],
    testimonial: ["توصية", "توصيتان", "توصيات", "توصية"]
  };

  /* ---------- motion helpers ---------- */
  const shown = new WeakMap();
  function countTo(element, value, format = v => String(v)) {
    if (!element) return;
    const target = Number(value) || 0;
    const from = shown.has(element) ? shown.get(element) : 0;
    shown.set(element, target);
    if (reduceMotion() || from === target) { element.textContent = format(target); return; }
    const start = performance.now();
    const duration = 700;
    const step = now => {
      const k = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - k, 4);
      element.textContent = format(Math.round(from + (target - from) * eased));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function grow(element, delay = 0) {
    if (reduceMotion() || !element.animate) return;
    element.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 750, delay, easing: EASE, fill: "backwards" });
  }

  function flip(container, build) {
    const before = new Map([...container.children].map(child => [child.dataset.key, child.getBoundingClientRect()]));
    build();
    if (reduceMotion()) return;
    [...container.children].forEach(child => {
      const old = before.get(child.dataset.key);
      if (!old || !child.animate) return;
      const now = child.getBoundingClientRect();
      if (!now.width) return;
      const dx = old.left - now.left;
      const sx = old.width / now.width;
      if (Math.abs(dx) < 0.5 && Math.abs(sx - 1) < 0.01) return;
      child.animate([{ transform: `translateX(${dx}px) scaleX(${sx})` }, { transform: "none" }], { duration: 520, easing: EASE });
    });
  }

  /* ---------- profile completeness ---------- */
  const STEP_COPY = {
    "Profile created": { done: ["Profile created", "تم إنشاء الملف الشخصي"] },
    "Bio added": { done: ["Bio added", "النبذة مضافة"], todo: ["Write a short bio", "اكتب نبذة قصيرة"], run: () => openProfileEditor() },
    "Tech Stack added": { done: ["Tech stack added", "التقنيات مضافة"], todo: ["Choose your tech stack", "اختر تقنياتك"], run: () => openProfileEditor() },
    "GitHub connected": { done: ["GitHub connected", "GitHub مربوط"], todo: ["Connect GitHub", "اربط GitHub"], run: () => openProfileEditor() },
    "Add profile picture": { done: ["Profile picture added", "الصورة الشخصية مضافة"], todo: ["Add a profile picture", "أضف صورة شخصية"], run: () => openProfileEditor() },
    "Add your first project": { done: ["First project added", "أول مشروع مضاف"], todo: ["Add your first project", "أضف مشروعك الأول"], run: () => openItemEditor("project") },
    "Add certificate": { done: ["Certificate added", "شهادة مضافة"], todo: ["Add a certificate", "أضف شهادة"], run: () => openCertificateForm() },
    "Add Learning Log post": { done: ["Learning post written", "منشور تعلّم مكتوب"], todo: ["Write a learning post", "اكتب منشور تعلّم"], run: () => openLearningPostEditor() }
  };
  let lastChecks = null;

  window.renderWorkspaceChecklist = (checks, percent) => {
    lastChecks = { checks, percent };
    drawSteps();
    scheduleWorkspaceRender();
  };

  function drawSteps() {
    if (!lastChecks) return;
    const { checks, percent } = lastChecks;
    const bar = $("wsStepsBar");
    const listBox = $("portfolioCompletionChecklist");
    if (!bar || !listBox) return;
    countTo($("portfolioCompletionPercent"), percent, v => `${v}%`);

    const firstDraw = !bar.children.length;
    bar.replaceChildren(...checks.map(([label, done], index) => {
      const piece = node("span", `ws-piece${done ? " is-done" : ""}`);
      piece.dataset.key = label;
      if (firstDraw && done) grow(piece, 120 + index * 60);
      return piece;
    }));
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", tr(`${checks.filter(c => c[1]).length} of ${checks.length} steps done`, `${checks.filter(c => c[1]).length} من ${checks.length} خطوات مكتملة`));

    const todo = checks.filter(([, done]) => !done);
    const done = checks.filter(([, finished]) => finished);
    const rows = [];
    if (!todo.length) {
      rows.push(node("p", "ws-allset", tr("Every step is done. Keep adding work as you build it.", "اكتملت كل الخطوات. استمر في إضافة أعمالك أولًا بأول.")));
    }
    const stepButton = ([label], index) => {
      const copy = STEP_COPY[label] || { todo: [label, label] };
      const li = node("li");
      const button = node("button", `ws-step${index === 0 ? " is-next" : ""}`);
      button.type = "button";
      const text = node("span", "", tr(...(copy.todo || [label, label])));
      button.append(node("span", "ws-step-dot"), text, icon("arrow"));
      if (copy.run) button.addEventListener("click", copy.run);
      else button.disabled = true;
      li.append(button);
      return li;
    };
    // The next three steps stay in view; the rest fold away so the panel keeps its size.
    if (todo.length) {
      const todoList = node("ul", "ws-todo");
      todoList.append(...todo.slice(0, 3).map(stepButton));
      rows.push(todoList);
    }
    if (todo.length > 3) {
      const more = node("details", "ws-done ws-more");
      more.append(node("summary", "", tr(`${todo.length - 3} more steps`, `${arCount(todo.length - 3, ["خطوة أخرى", "خطوتان أخريان", "خطوات أخرى", "خطوة أخرى"])}`)));
      const moreList = node("ul", "ws-todo");
      moreList.append(...todo.slice(3).map((step, index) => stepButton(step, index + 3)));
      more.append(moreList);
      rows.push(more);
    }
    if (done.length) {
      const details = node("details", "ws-done");
      const summary = node("summary", "", tr(`Done (${done.length})`, `مكتمل (${done.length})`));
      const doneList = node("ul");
      done.forEach(([label]) => {
        const copy = STEP_COPY[label] || { done: [label, label] };
        const li = node("li");
        li.append(icon("check"), node("span", "", tr(...(copy.done || [label, label]))));
        doneList.append(li);
      });
      details.append(summary, doneList);
      rows.push(details);
    }
    listBox.replaceChildren(...rows);
  }

  /* ---------- portfolio mix ---------- */
  function drawMix(data) {
    const counts = {
      project: data.projects.length,
      lab: data.labs.length,
      note: data.posts.length,
      cert: data.certs.length,
      goal: data.goals.length + data.roadmap.length
    };
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    countTo($("wsMixTotal"), total, v => (v ? plural(v, "piece", "pieces", AR.piece) : ""));
    const bar = $("wsMixBar");
    const legend = $("wsMixLegend");
    if (!bar || !legend) return;
    const firstDraw = !bar.dataset.drawn;
    bar.dataset.drawn = "1";

    if (!total) {
      bar.replaceChildren();
      bar.classList.add("is-empty");
      const empty = node("li", "ws-empty");
      const text = node("p", "", tr("Nothing here yet. Add a project and it shows up here, with every piece you add after it.", "لا شيء هنا بعد. أضف مشروعًا وسيظهر هنا مع كل ما تضيفه بعده."));
      const add = node("button", "ws-btn ws-btn--sm", tr("Add a project", "أضف مشروعًا"));
      add.type = "button";
      add.addEventListener("click", () => openItemEditor("project"));
      empty.append(text, add);
      legend.replaceChildren(empty);
    } else {
      bar.classList.remove("is-empty");
      flip(bar, () => {
        const kept = new Map([...bar.children].map(child => [child.dataset.key, child]));
        const segments = Object.entries(counts).filter(([, n]) => n > 0).map(([kind, n], index) => {
          const segment = kept.get(kind) || node("span", `ws-seg ws-k-${kind}`);
          segment.dataset.key = kind;
          segment.style.flexGrow = String(n);
          segment.title = `${tr(KINDS[kind].en, KINDS[kind].ar)}: ${n}`;
          if (firstDraw) grow(segment, 200 + index * 90);
          return segment;
        });
        bar.replaceChildren(...segments);
      });
      bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", Object.entries(counts).map(([kind, n]) => `${tr(KINDS[kind].en, KINDS[kind].ar)} ${n}`).join(", "));

      const rows = Object.entries(counts).map(([kind, n]) => {
        const li = node("li");
        const link = node("a", `ws-legend-item ws-k-${kind}${n ? "" : " is-zero"}`);
        link.href = KINDS[kind].hash;
        link.dataset.jump = KINDS[kind].hash;
        const count = node("strong", "ws-num");
        countTo(count, n);
        link.append(node("span", "ws-dot"), node("span", "", tr(KINDS[kind].en, KINDS[kind].ar)), count);
        li.append(link);
        return li;
      });
      const also = [
        [data.learning.length, "learning focus", "learning focuses", AR.focus],
        [data.knowledge.length, "knowledge topic", "knowledge topics", AR.topic],
        [data.resources.length, "resource", "resources", AR.resource],
        [data.education.length, "education entry", "education entries", AR.education],
        [data.badges.length, "badge", "badges", AR.badge],
        [data.testimonials.length, "testimonial", "testimonials", AR.testimonial]
      ].filter(([n]) => n > 0).map(([n, one, many, ar]) => plural(n, one, many, ar));
      if (also.length) rows.push(node("li", "ws-also", `${tr("Also", "وأيضًا")}: ${also.join(tr(", ", "، "))}`));
      legend.replaceChildren(...rows);
    }
  }

  /* ---------- views ---------- */
  function drawViews(data) {
    const analytics = window.deviloqDashboardAnalytics;
    const format = v => (typeof formatDashboardMetric === "function" ? formatDashboardMetric(v) : String(v));
    if (analytics) {
      countTo($("analyticsPortfolioViews"), analytics.portfolio_views, format);
      countTo($("analyticsProjectViews"), analytics.project_views, format);
      countTo($("analyticsLearningViews"), analytics.learning_post_views, format);
    }
    const rank = $("wsTopViewed");
    if (!rank) return;
    const views = (type, id) => safe(() => getContentViewCount(type, id)) || 0;
    const ranked = [
      ...data.projects.map(item => ({ key: `p${item.id}`, title: item.title, views: views("project", item.id), kind: "project", hash: "#projects" })),
      ...data.posts.map(post => ({ key: `n${post.id}`, title: firstLine(post.content), views: views("learning_post", post.id), kind: "note", hash: "#learning-log" }))
    ].filter(item => item.views > 0).sort((a, b) => b.views - a.views).slice(0, 5);

    if (!ranked.length) {
      const li = node("li", "ws-empty");
      li.append(node("p", "", tr("No views on projects or posts yet. Share your link and they will show here.", "لا توجد مشاهدات للمشاريع أو المنشورات بعد. شارك رابطك وستظهر هنا.")));
      const share = node("button", "ws-btn ws-btn--sm", tr("Share your portfolio", "شارك بورتفوليوك"));
      share.type = "button";
      share.addEventListener("click", () => openSharePortfolioModal());
      li.append(share);
      rank.replaceChildren(li);
      return;
    }
    const max = ranked[0].views;
    const firstDraw = !rank.dataset.drawn;
    rank.dataset.drawn = "1";
    rank.replaceChildren(...ranked.map((item, index) => {
      const li = node("li");
      const link = node("a", `ws-rank-row ws-k-${item.kind}`);
      link.href = item.hash;
      link.dataset.jump = item.hash;
      link.dataset.match = item.title;
      const fill = node("span", "ws-rank-fill");
      fill.style.setProperty("--w", String(item.views / max));
      if (firstDraw) grow(fill, 150 + index * 70);
      link.append(fill, node("span", "ws-rank-title", item.title || tr("Untitled", "بدون عنوان")), node("strong", "ws-num", format(item.views)));
      li.append(link);
      return li;
    }));
  }

  /* ---------- public page preview ---------- */
  function drawPreview(data) {
    const profile = data.profile;
    const username = profile.username || safe(() => signedInProfile?.username) || "";
    const name = profile.display_name || username;
    const nameBox = $("wsIdentityName");
    if (nameBox) nameBox.textContent = name;
    const url = $("wsPublicUrl");
    if (url && username && typeof buildPublicPortfolioURL === "function") {
      const href = buildPublicPortfolioURL(username);
      url.href = href;
      url.textContent = href.replace(/^https?:\/\//, "");
    }
    const avatar = $("wsAvatar");
    if (avatar) {
      const image = $("profileImage");
      const src = image && image.style.display !== "none" ? image.getAttribute("src") : "";
      if (src) {
        const img = node("img");
        img.src = src;
        img.alt = "";
        avatar.replaceChildren(img);
      } else {
        avatar.textContent = String(name || "?").split(/\s+/).map(part => part[0] || "").join("").slice(0, 2).toUpperCase();
      }
    }
    const visibility = $("wsVisibility");
    if (visibility) {
      const isPublic = profile.is_public !== false;
      visibility.className = `ws-visibility ${isPublic ? "is-public" : "is-private"}`;
      visibility.textContent = isPublic ? tr("Public page", "صفحة عامة") : tr("Private: only you can see it", "خاصة: أنت فقط من يراها");
    }
  }

  function setupVisitorPreview() {
    const details = $("wsVisitor");
    const frameBox = $("wsFrame");
    if (!details || !frameBox) return;
    details.addEventListener("toggle", () => {
      if (!details.open || frameBox.querySelector("iframe")) return;
      const username = safe(() => currentProfile?.username) || safe(() => signedInProfile?.username);
      if (!username || typeof buildPortfolioURL !== "function") return;
      frameBox.setAttribute("aria-busy", "true");
      const frame = node("iframe");
      frame.title = tr("Your public page as visitors see it", "صفحتك العامة كما يراها الزوار");
      frame.src = buildPortfolioURL(username);
      frame.setAttribute("loading", "lazy");
      frame.tabIndex = -1;
      frame.addEventListener("load", () => frameBox.removeAttribute("aria-busy"));
      frameBox.append(frame);
      fitFrame();
    });
    const fitFrame = () => {
      const frame = frameBox.querySelector("iframe");
      if (!frame) return;
      const width = frameBox.clientWidth;
      const virtual = width < 520 ? 390 : 1280;
      const scale = width / virtual;
      frame.style.width = `${virtual}px`;
      frame.style.height = `${Math.round(frameBox.clientHeight / scale)}px`;
      frame.style.transform = `scale(${scale})`;
    };
    if ("ResizeObserver" in window) new ResizeObserver(fitFrame).observe(frameBox);
  }

  /* ---------- goals and learning ---------- */
  function columnHead(title, meta, addLabel, run) {
    const head = node("div", "ws-col-head");
    const heading = node("h4", "", title);
    const add = node("button", "ws-icon-btn ws-icon-btn--sm");
    add.type = "button";
    add.setAttribute("aria-label", addLabel);
    add.title = addLabel;
    add.append(icon("plus"));
    add.addEventListener("click", run);
    head.append(heading, add);
    const out = [head];
    if (meta) out.push(node("p", "ws-col-meta", meta));
    return out;
  }

  function emptyLine(text) { return node("p", "ws-col-empty", text); }

  function drawGoals(data) {
    const goalsCol = $("wsGoalsCol");
    const roadmapCol = $("wsRoadmapCol");
    const learningCol = $("wsLearningCol");
    if (!goalsCol || !roadmapCol || !learningCol) return;
    const label = value => (typeof statusText === "function" ? statusText(value) : value);

    const doneGoals = data.goals.filter(goal => goal.status === "Done").length;
    const goalMeta = data.goals.length ? tr(`${doneGoals} of ${data.goals.length} done`, `${doneGoals} من ${data.goals.length} منجزة`) : "";
    const goalBits = columnHead(tr("Monthly goals", "الأهداف الشهرية"), goalMeta, tr("Add monthly goal", "إضافة هدف شهري"), () => openGrowthItemEditor("goal"));
    if (data.goals.length) {
      const track = node("div", "ws-track");
      track.setAttribute("aria-hidden", "true");
      data.goals.forEach(goal => track.append(node("span", `ws-track-bit ${goal.status === "Done" ? "is-done" : goal.status === "In Progress" ? "is-doing" : ""}`)));
      const rows = node("ul", "ws-rows");
      data.goals.slice(0, 4).forEach(goal => {
        const li = node("li");
        li.append(node("span", `ws-pill ws-pill--${goal.status === "Done" ? "done" : goal.status === "In Progress" ? "doing" : "plan"}`, label(goal.status || "Planned")), node("span", "ws-row-title", goal.title));
        rows.append(li);
      });
      goalsCol.replaceChildren(...goalBits, track, rows);
    } else {
      goalsCol.replaceChildren(...goalBits, emptyLine(tr("No goal for this month yet. Pick one thing to finish.", "لا يوجد هدف لهذا الشهر بعد. اختر شيئًا واحدًا لتنجزه.")));
    }

    const completed = data.roadmap.filter(step => step.status === "Completed").length;
    const roadMeta = data.roadmap.length ? tr(`${completed} of ${data.roadmap.length} steps completed`, `${completed} من ${data.roadmap.length} خطوات مكتملة`) : "";
    const roadBits = columnHead(tr("Roadmap", "خارطة التعلّم"), roadMeta, tr("Add roadmap step", "إضافة خطوة في الخارطة"), () => openGrowthItemEditor("roadmap"));
    if (data.roadmap.length) {
      const steps = node("ol", "ws-stepper");
      data.roadmap.slice(0, 6).forEach(step => {
        const state = step.status === "Completed" ? "done" : step.status === "Current" ? "now" : "next";
        const li = node("li", `is-${state}`);
        li.append(node("span", "ws-stepper-dot"), node("span", "ws-row-title", step.title), node("span", "ws-col-meta", label(step.status || "Next")));
        steps.append(li);
      });
      roadmapCol.replaceChildren(...roadBits, steps);
    } else {
      roadmapCol.replaceChildren(...roadBits, emptyLine(tr("Lay out the next steps of what you are learning.", "رتّب الخطوات القادمة لما تتعلّمه.")));
    }

    const learnBits = columnHead(tr("Learning now", "أتعلّم الآن"), "", tr("Add learning focus", "إضافة مجال تعلّم"), () => openCurrentLearningEditor());
    if (data.learning.length) {
      const rows = node("ul", "ws-rows");
      data.learning.slice(0, 4).forEach(item => {
        const li = node("li");
        li.append(node("span", "ws-pill ws-pill--doing", label(item.status || "In Progress")), node("span", "ws-row-title", item.title));
        rows.append(li);
      });
      learningCol.replaceChildren(...learnBits, rows);
    } else {
      learningCol.replaceChildren(...learnBits, emptyLine(tr("Add what you are studying now so visitors can follow along.", "أضف ما تدرسه الآن ليتابعك الزوار.")));
    }
  }

  /* ---------- activity ---------- */
  function events(data) {
    const sources = [
      [data.projects, "project", item => item.title, "#projects", ["project", "مشروع"]],
      [data.labs, "lab", item => item.title, "#labs", ["lab", "مختبر"]],
      [data.posts, "note", post => firstLine(post.content), "#learning-log", ["learning post", "منشور تعلّم"]],
      [data.certs, "cert", cert => cert.name, "#certificates", ["certificate", "شهادة"]],
      [data.goals, "goal", item => item.title, "#growth", ["goal", "هدف"]],
      [data.roadmap, "goal", item => item.title, "#growth", ["roadmap step", "خطوة في الخارطة"]],
      [data.resources, "goal", item => item.title, "#growth", ["resource", "مورد"]],
      [data.learning, "note", item => item.title, "#currently-learning", ["learning focus", "مجال تعلّم"]],
      [data.knowledge, "note", item => item.title, "#knowledge", ["knowledge topic", "موضوع معرفة"]],
      [data.education, "cert", item => item.institution || item.degree, "#education", ["education entry", "مؤهل"]],
      [data.badges, "cert", item => item.title, "#achievements", ["badge", "شارة"]],
      [data.testimonials, "cert", item => item.author_name, "#testimonials", ["testimonial", "توصية"]]
    ];
    const out = [];
    sources.forEach(([items, kind, title, hash, noun]) => items.forEach(item => {
      const created = Date.parse(item.created_at);
      const updated = Date.parse(item.updated_at);
      if (Number.isNaN(created)) return;
      const edited = !Number.isNaN(updated) && updated - created > 60000;
      out.push({ key: `${hash}:${item.id}`, kind, hash, noun, title: title(item) || "", at: edited ? updated : created, edited, created, updated: edited ? updated : NaN });
    }));
    return out;
  }

  const relative = time => {
    const seconds = Math.round((time - Date.now()) / 1000);
    const format = new Intl.RelativeTimeFormat(lang(), { numeric: "auto" });
    const units = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
    for (const [unit, size] of units) if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
    return tr("just now", "الآن");
  };

  let previousFeed = null;
  function drawFeed(all) {
    const feed = $("wsFeed");
    if (!feed) return;
    const recent = all.slice().sort((a, b) => b.at - a.at).slice(0, 6);
    if (!recent.length) {
      feed.replaceChildren(node("li", "ws-empty", tr("Your changes will be listed here as you add and edit content.", "ستظهر تغييراتك هنا عندما تضيف محتوى أو تعدّله.")));
      previousFeed = new Set();
      return;
    }
    const known = previousFeed;
    feed.replaceChildren(...recent.map(event => {
      const li = node("li");
      const link = node("a", `ws-feed-row ws-k-${event.kind}`);
      link.href = event.hash;
      link.dataset.jump = event.hash;
      link.dataset.match = event.title;
      const verb = event.edited ? tr(`Edited ${event.noun[0]}`, `عدّلت ${event.noun[1]}`) : tr(`Added ${event.noun[0]}`, `أضفت ${event.noun[1]}`);
      const time = node("time", "ws-feed-time", relative(event.at));
      time.dateTime = new Date(event.at).toISOString();
      link.append(node("span", "ws-dot"), node("span", "ws-feed-verb", verb), node("span", "ws-feed-title", event.title || tr("Untitled", "بدون عنوان")), time);
      li.append(link);
      if (known && !known.has(event.key + event.at) && !reduceMotion() && link.animate) {
        link.animate([{ backgroundColor: "color-mix(in srgb, var(--g-saffron) 30%, transparent)", transform: "translateY(-6px)", opacity: 0 }, { backgroundColor: "transparent", transform: "none", opacity: 1 }], { duration: 900, easing: EASE });
      }
      return li;
    }));
    previousFeed = new Set(recent.map(event => event.key + event.at));
  }

  /* ---------- rhythm heatmap (changes per day, last 18 weeks) ---------- */
  const WEEKS = 18;
  function drawHeat(all) {
    const box = $("wsHeat");
    if (!box) return;
    const day = 86400000;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = today.getTime();
    const startDay = new Date(end - (WEEKS * 7 - 1) * day);
    startDay.setDate(startDay.getDate() - startDay.getDay());
    const start = startDay.getTime();
    const counts = new Map();
    all.forEach(event => [event.created, event.updated].forEach(time => {
      if (Number.isNaN(time) || time < start || time > end + day) return;
      const d = new Date(time);
      d.setHours(0, 0, 0, 0);
      counts.set(d.getTime(), (counts.get(d.getTime()) || 0) + 1);
    }));
    const values = [...counts.values()];
    const max = Math.max(1, ...values);
    const total = values.reduce((sum, n) => sum + n, 0);
    countTo($("wsMapTotal"), total, v => plural(v, "change", "changes", AR.change));

    const dateFormat = new Intl.DateTimeFormat(lang(), { day: "numeric", month: "short" });
    const cells = [];
    for (let time = start, index = 0; time <= end; time += day, index++) {
      const n = counts.get(new Date(time).setHours(0, 0, 0, 0)) || 0;
      const level = n ? Math.min(4, Math.ceil((n / max) * 4)) : 0;
      const cell = node("span", `ws-cell l${level}`);
      cell.title = `${dateFormat.format(new Date(time))}: ${n}`;
      cell.style.setProperty("--i", String(Math.floor(index / 7)));
      cells.push(cell);
    }
    const grid = node("div", "ws-heat-grid");
    grid.setAttribute("aria-hidden", "true");
    grid.append(...cells);
    const scale = node("div", "ws-heat-scale");
    scale.setAttribute("aria-hidden", "true");
    scale.append(node("span", "", tr("Less", "أقل")), ...[0, 1, 2, 3, 4].map(level => node("span", `ws-cell l${level}`)), node("span", "", tr("More", "أكثر")));
    const span = node("div", "ws-heat-span");
    span.setAttribute("aria-hidden", "true");
    span.append(node("span", "", dateFormat.format(new Date(start))), node("span", "", tr("Today", "اليوم")));
    box.replaceChildren(grid, span, scale);
    if (!box.dataset.drawn && !reduceMotion()) {
      cells.forEach(cell => cell.animate?.([{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 300 + Number(cell.style.getPropertyValue("--i")) * 28, easing: EASE, fill: "backwards" }));
    }
    box.dataset.drawn = "1";

    const summary = $("wsMapSummary");
    if (summary) {
      if (!total) {
        summary.textContent = tr("No changes in the last 18 weeks. Each project, post or goal you add fills a square.", "لا تغييرات خلال آخر 18 أسبوعًا. كل مشروع أو منشور أو هدف تضيفه يملأ مربعًا.");
      } else {
        const byWeekday = Array(7).fill(0);
        counts.forEach((n, time) => { byWeekday[new Date(time).getDay()] += n; });
        const best = byWeekday.indexOf(Math.max(...byWeekday));
        const weekday = new Intl.DateTimeFormat(lang(), { weekday: "long" }).format(new Date(2026, 0, 4 + best));
        const activeDays = counts.size;
        summary.textContent = tr(
          `${enCount(total, "change", "changes")} on ${enCount(activeDays, "day", "days")} in the last 18 weeks. You add most on ${weekday}.`,
          `${arCount(total, AR.change)} في ${arCount(activeDays, AR.day)} خلال آخر 18 أسبوعًا. أكثر ما تضيف يوم ${weekday}.`
        );
      }
      box.setAttribute("role", "img");
      box.setAttribute("aria-label", summary.textContent);
    }
  }

  /* ---------- section list counts ---------- */
  function drawSectionCounts(data) {
    const counts = {
      projects: data.projects.length, labs: data.labs.length, "learning-log": data.posts.length,
      "currently-learning": data.learning.length, education: data.education.length, achievements: data.badges.length,
      testimonials: data.testimonials.length, growth: data.goals.length + data.roadmap.length + data.resources.length,
      knowledge: data.knowledge.length, certificates: data.certs.length
    };
    document.querySelectorAll("[data-section-count]").forEach(span => {
      const key = span.dataset.sectionCount;
      if (key in counts) span.textContent = String(counts[key]);
      else if (key === "github") span.textContent = data.profile.github_username ? `@${data.profile.github_username}` : tr("Not connected", "غير مربوط");
      else if (key === "home") span.textContent = lastChecks ? `${lastChecks.percent}%` : "";
      span.classList.toggle("is-zero", span.textContent === "0");
    });
  }

  /* ---------- render loop ---------- */
  let timer = 0;
  let introPlayed = false;
  function scheduleWorkspaceRender() {
    clearTimeout(timer);
    timer = setTimeout(renderWorkspace, 120);
  }
  window.scheduleWorkspaceRender = scheduleWorkspaceRender;

  function renderWorkspace() {
    const bar = $("dashboardBar");
    if (!bar || bar.hidden || !safe(() => isAdmin)) return;
    const data = collect();
    const all = events(data);
    drawSteps();
    drawMix(data);
    drawViews(data);
    drawPreview(data);
    drawGoals(data);
    drawFeed(all);
    drawHeat(all);
    drawSectionCounts(data);
    document.querySelectorAll("#dashboardBar [data-en-al][title]").forEach(button => { button.title = button.getAttribute("aria-label") || ""; });
    const grid = $("wsGrid");
    if (grid?.getAttribute("aria-busy") === "true") {
      grid.setAttribute("aria-busy", "false");
      playIntro(grid);
    }
  }

  // One authored moment: the panels gather from slightly scattered positions, once.
  function playIntro(grid) {
    if (introPlayed || reduceMotion()) return;
    introPlayed = true;
    const offsets = [[-28, 18, -2], [24, -14, 1.5], [-18, -20, 1], [30, 16, -1.5], [-26, 22, 1], [20, -18, -1], [-14, 26, 1.5]];
    [...grid.children].forEach((panel, index) => {
      const [x, y, r] = offsets[index % offsets.length];
      const flipX = lang() === "ar" ? -x : x;
      panel.animate?.([{ opacity: 0, transform: `translate(${flipX}px, ${y}px) rotate(${r}deg)` }, { opacity: 1, transform: "none" }], { duration: 700, delay: index * 55, easing: EASE, fill: "backwards" });
    });
  }

  /* ---------- jump to a section (and flash the item) ---------- */
  function jumpTo(hash, match) {
    const target = document.querySelector(hash);
    if (!target) return;
    target.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
    let flashTarget = target;
    if (match) {
      const needle = match.slice(0, 40).toLowerCase();
      const hit = [...target.querySelectorAll("h3, h4, strong, p, .card-title")].find(el => el.textContent.trim().toLowerCase().startsWith(needle));
      if (hit) flashTarget = hit.closest("article, li, [class*='card']") || hit;
    }
    flashTarget.classList.remove("ws-flash");
    void flashTarget.offsetWidth;
    flashTarget.classList.add("ws-flash");
    setTimeout(() => flashTarget.classList.remove("ws-flash"), 1800);
  }

  document.addEventListener("click", event => {
    const link = event.target.closest("#dashboardBar [data-jump]");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    jumpTo(link.dataset.jump, link.dataset.match);
  });

  /* ---------- command palette ---------- */
  let commands = [];
  let visible = [];
  let active = 0;
  const normalize = text => String(text || "").toLowerCase().normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");

  function buildCommands() {
    const data = collect();
    const add = (en, ar, run, keys = "") => ({ group: "add", en, ar, run, keys });
    const go = (en, ar, hash) => ({ group: "go", en, ar, run: () => jumpTo(hash), keys: hash.slice(1) });
    const out = [
      add("Add project", "إضافة مشروع", () => openItemEditor("project"), "new create"),
      add("Add lab", "إضافة مختبر", () => openItemEditor("lab"), "new create"),
      add("Write a learning post", "كتابة منشور تعلّم", () => openLearningPostEditor(), "new note log"),
      add("Add certificate", "إضافة شهادة", () => openCertificateForm(), "new credential"),
      add("Add monthly goal", "إضافة هدف شهري", () => openGrowthItemEditor("goal"), "new"),
      add("Add roadmap step", "إضافة خطوة في الخارطة", () => openGrowthItemEditor("roadmap"), "new"),
      add("Add resource", "إضافة مورد", () => openGrowthItemEditor("resource"), "new book course"),
      add("Add learning focus", "إضافة مجال تعلّم", () => openCurrentLearningEditor(), "new currently"),
      add("Add knowledge topic", "إضافة موضوع معرفة", () => openKnowledgeEditor(), "new"),
      add("Add education", "إضافة مؤهل", () => openProfileEntryEditor("education"), "new university degree"),
      add("Add badge", "إضافة شارة", () => openProfileEntryEditor("achievement"), "new achievement"),
      add("Add testimonial", "إضافة توصية", () => openProfileEntryEditor("testimonial"), "new recommendation"),
      { group: "do", en: "Edit profile", ar: "تعديل الملف الشخصي", run: () => openProfileEditor(), keys: "bio avatar picture github" },
      { group: "do", en: "Open Resume Studio", ar: "فتح استوديو السيرة الذاتية", run: () => openResumeStudio(), keys: "cv pdf" },
      { group: "do", en: "Share portfolio", ar: "مشاركة البورتفوليو", run: () => openSharePortfolioModal(), keys: "link" },
      { group: "do", en: "Copy portfolio link", ar: "نسخ رابط البورتفوليو", run: () => copyMyPortfolioLink(null), keys: "url" },
      { group: "do", en: "View my portfolio", ar: "عرض بورتفوليو", run: () => viewMyPortfolio(), keys: "public page" },
      { group: "go", en: "Overview", ar: "النظرة العامة", run: () => $("dashboardBar")?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth" }), keys: "dashboard top" },
      go("Profile", "الملف الشخصي", "#home"),
      go("Projects", "المشاريع", "#projects"),
      go("GitHub", "GitHub", "#github-highlights"),
      go("Labs", "المختبرات", "#labs"),
      go("Learning Log", "سجل التعلم", "#learning-log"),
      go("Currently learning", "أتعلّم حاليًا", "#currently-learning"),
      go("Education", "التعليم", "#education"),
      go("Badges", "الشارات", "#achievements"),
      go("Testimonials", "التوصيات", "#testimonials"),
      go("Growth Hub", "مركز التطوّر", "#growth"),
      go("Knowledge Base", "قاعدة المعرفة", "#knowledge"),
      go("Certificates", "الشهادات", "#certificates"),
      { group: "go", en: "Change section order", ar: "تغيير ترتيب الأقسام", run: () => { const tools = $("dashboardSectionTools"); const manager = $("layoutManager"); if (tools) tools.open = true; if (manager) manager.open = true; manager?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "center" }); }, keys: "layout reorder" },
      { group: "account", en: "Account settings", ar: "إعدادات الحساب", run: () => openAccountSettings(), keys: "email password privacy" },
      { group: "account", en: "Notifications", ar: "الإشعارات", run: () => openNotifications(), keys: "alerts" },
      { group: "account", en: lang() === "ar" ? "Switch to English" : "Switch to Arabic", ar: lang() === "ar" ? "التبديل إلى الإنجليزية" : "التبديل إلى العربية", run: () => toggleLanguage(), keys: "language عربي english" },
      { group: "account", en: "Switch light or dark theme", ar: "تبديل الوضع الفاتح أو الداكن", run: () => toggleTheme(), keys: "dark light mode" },
      { group: "account", en: "Log out", ar: "تسجيل الخروج", run: () => handleLogout(), keys: "sign out" }
    ];
    if (safe(() => isPlatformAdmin)) out.push({ group: "account", en: "Admin dashboard", ar: "لوحة المسؤول", run: () => openPlatformAdmin(), keys: "platform" });
    const content = [
      [data.projects, "project", item => item.title, "#projects"],
      [data.labs, "lab", item => item.title, "#labs"],
      [data.posts, "note", post => firstLine(post.content), "#learning-log"],
      [data.certs, "cert", cert => cert.name, "#certificates"],
      [[...data.goals, ...data.roadmap, ...data.resources], "goal", item => item.title, "#growth"],
      [data.learning, "note", item => item.title, "#currently-learning"],
      [data.knowledge, "note", item => item.title, "#knowledge"]
    ];
    content.forEach(([items, kind, title, hash]) => items.forEach(item => {
      const text = title(item);
      if (text) out.push({ group: "content", en: text, ar: text, kind, run: () => jumpTo(hash, text), keys: tr(KINDS[kind].en, KINDS[kind].ar) });
    }));
    return out;
  }

  const GROUPS = { add: ["Add", "إضافة"], do: ["Actions", "إجراءات"], go: ["Go to", "انتقل إلى"], content: ["Your content", "محتواك"], account: ["Account", "الحساب"] };

  function filterCommands(query) {
    const q = normalize(query).trim();
    if (!q) return commands.filter(command => command.group !== "content");
    const tokens = q.split(/\s+/);
    return commands
      .map(command => {
        const hay = normalize(`${command.en} ${command.ar} ${command.keys}`);
        if (!tokens.every(token => hay.includes(token))) return null;
        const label = normalize(tr(command.en, command.ar));
        return { command, score: label.startsWith(q) ? 0 : label.includes(q) ? 1 : 2 };
      })
      .filter(Boolean)
      .sort((a, b) => a.score - b.score)
      .map(entry => entry.command)
      .slice(0, 40);
  }

  function renderPalette() {
    const input = $("commandPaletteInput");
    const listBox = $("commandPaletteList");
    const empty = $("commandPaletteEmpty");
    if (!input || !listBox) return;
    visible = filterCommands(input.value);
    active = Math.min(active, Math.max(0, visible.length - 1));
    const items = [];
    let lastGroup = "";
    visible.forEach((command, index) => {
      if (command.group !== lastGroup) {
        lastGroup = command.group;
        const heading = node("li", "ws-cmdk-group", tr(...GROUPS[command.group]));
        heading.setAttribute("role", "presentation");
        items.push(heading);
      }
      const option = node("li", `ws-cmdk-option${index === active ? " is-active" : ""}`);
      option.id = `cmdk-${index}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", index === active ? "true" : "false");
      if (command.kind) option.append(node("span", `ws-dot ws-k-${command.kind}`));
      else option.append(icon(command.group === "add" ? "plus" : command.group === "go" ? "arrow" : command.group === "account" ? "gear" : "pen"));
      option.append(node("span", "ws-cmdk-label", tr(command.en, command.ar)));
      if (command.kind) option.append(node("span", "ws-cmdk-meta", tr(KINDS[command.kind].one[0], KINDS[command.kind].one[1])));
      option.addEventListener("mousemove", () => { if (active !== index) { active = index; markActive(); } });
      option.addEventListener("click", () => runCommand(index));
      items.push(option);
    });
    listBox.replaceChildren(...items);
    input.setAttribute("aria-activedescendant", visible.length ? `cmdk-${active}` : "");
    if (empty) empty.textContent = visible.length ? "" : tr(`Nothing matches "${input.value}". Try a section name such as Projects, or an action such as Add.`, `لا نتائج لـ "${input.value}". جرّب اسم قسم مثل المشاريع، أو إجراء مثل إضافة.`);
  }

  function markActive() {
    const listBox = $("commandPaletteList");
    listBox?.querySelectorAll(".ws-cmdk-option").forEach(option => {
      const on = option.id === `cmdk-${active}`;
      option.classList.toggle("is-active", on);
      option.setAttribute("aria-selected", on ? "true" : "false");
      if (on) option.scrollIntoView({ block: "nearest" });
    });
    $("commandPaletteInput")?.setAttribute("aria-activedescendant", visible.length ? `cmdk-${active}` : "");
  }

  function runCommand(index) {
    const command = visible[index];
    if (!command) return;
    closeProductDialog("commandPalette");
    // Let the palette close and return focus before an editor dialog opens.
    setTimeout(() => command.run(), 0);
  }

  function openCommandPalette() {
    const dialog = $("commandPalette");
    if (!dialog || !safe(() => isAdmin)) return;
    commands = buildCommands();
    active = 0;
    const input = $("commandPaletteInput");
    input.value = "";
    renderPalette();
    openProductDialog("commandPalette");
    input.focus();
  }
  window.openCommandPalette = openCommandPalette;

  function setupPalette() {
    const input = $("commandPaletteInput");
    const dialog = $("commandPalette");
    if (!input || !dialog) return;
    input.addEventListener("input", () => { active = 0; renderPalette(); });
    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!visible.length) return;
        active = (active + (event.key === "ArrowDown" ? 1 : -1) + visible.length) % visible.length;
        markActive();
      } else if (event.key === "Home" && event.ctrlKey) {
        active = 0; markActive();
      } else if (event.key === "End" && event.ctrlKey) {
        active = Math.max(0, visible.length - 1); markActive();
      } else if (event.key === "Enter") {
        event.preventDefault();
        runCommand(active);
      }
    });
    dialog.addEventListener("click", event => { if (event.target === dialog) closeProductDialog("commandPalette"); });
    document.addEventListener("keydown", event => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k") {
        const bar = $("dashboardBar");
        if (!bar || bar.hidden || !safe(() => isAdmin)) return;
        event.preventDefault();
        if (dialog.open) closeProductDialog("commandPalette");
        else if (!document.querySelector("dialog[open]")) openCommandPalette();
      }
    });
    const kbd = document.querySelector("#wsSearchButton .ws-kbd");
    if (kbd && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) kbd.textContent = "⌘ K";
  }

  /* ---------- wiring ---------- */
  function init() {
    setupPalette();
    // Close the add menu on a click outside it (inside clicks are handled in main.js).
    document.addEventListener("click", event => {
      const add = $("dashboardMobileCreate");
      if (add?.open && !add.contains(event.target)) add.open = false;
    });
    setupVisitorPreview();
    new MutationObserver(() => {
      if ($("commandPalette")?.open) { commands = buildCommands(); renderPalette(); }
      scheduleWorkspaceRender();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    const bar = $("dashboardBar");
    if (bar) new MutationObserver(() => { if (!bar.hidden) scheduleWorkspaceRender(); }).observe(bar, { attributes: true, attributeFilter: ["hidden"] });
    // Section loaders re-render their own lists after every add, edit or delete.
    const main = $("portfolioMain");
    if (main) new MutationObserver(scheduleWorkspaceRender).observe(main, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
