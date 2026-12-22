/* Deviloq landing motion, "Gather" (approved 2026-12-19).
   No animation library: a sticky stage pins the hero, every piece's scattered and docked
   boxes are measured once, and scroll progress interpolates between them. Intro, demos
   and layout changes use the Web Animations API. With prefers-reduced-motion the page
   shows the gathered portfolio and every control still works. */
(function () {
  "use strict";

  const view = document.getElementById("landingView");
  if (!view) return;

  const root = document.documentElement;
  const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduce = reduceQuery.matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const $ = (selector, scope = view) => scope.querySelector(selector);
  const $$ = (selector, scope = view) => Array.from(scope.querySelectorAll(selector));
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const easeInOut = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const lerp = (a, b, k) => a + (b - a) * k;
  const lang = () => (root.lang === "ar" ? "ar" : "en");
  const isShown = () => !view.hidden && view.offsetParent !== null;

  const TEXT = {
    en: { certShow: "Show verification details", certHide: "Show the certificate", projects: "projects", labs: "labs" },
    ar: { certShow: "اعرض تفاصيل التحقق", certHide: "اعرض الشهادة", projects: "مشاريع", labs: "مختبرات" }
  };
  const t = key => TEXT[lang()][key];

  if (!reduce) root.classList.add("g-motion");

  /* ---------- header ---------- */
  const header = document.getElementById("landingHeader");
  function syncHeader() {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
  }

  /* ---------- display titles: words carry --m (1 = mono and light, 0 = sans and heavy) ---------- */
  function splitTitle(element) {
    if (!element || element.querySelector(".w")) return;
    const text = element.textContent.trim();
    element.textContent = "";
    const spoken = document.createElement("span");
    spoken.className = "sr-only";
    spoken.textContent = text;
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    text.split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (/^\s+$/.test(part)) {
        shown.appendChild(document.createTextNode(" "));
        return;
      }
      const word = document.createElement("span");
      word.className = "w";
      word.textContent = part;
      shown.appendChild(word);
    });
    element.append(spoken, shown);
  }
  const splitTitles = () => $$(".morph-title").forEach(splitTitle);

  /* ---------- 1. scattered pieces gather into one portfolio ---------- */
  const stage = $("#lgStage");
  const inner = stage ? $(".stage-inner", stage) : null;
  const frame = stage ? $(".sheet-frame", stage) : null;
  const frags = stage ? $$(".frag", stage) : [];
  const heroCopy = $("#lgHeroCopy");
  const gatherCopy = $("#lgGatherCopy");
  const cue = $("#lgScrollCue");
  const sheetUrl = $(".sheet-url");
  const sheetProfile = $(".g-profile");
  const tally = $$(".tally b");
  const pars = stage ? $$(".frag-par", stage) : [];
  let layout = null;
  let target = 0;
  let current = -1;
  let frameRequest = 0;
  const pointer = { x: 0, y: 0 };

  function clearInline() {
    [frame, ...frags].forEach(element => {
      if (!element) return;
      element.style.transform = "";
      element.style.width = "";
      element.style.height = "";
      element.style.borderRadius = "";
      element.style.removeProperty("--m");
      element.style.removeProperty("--tilt");
      element.style.removeProperty("--mix");
    });
  }

  function measure() {
    layout = null;
    if (reduce || !stage || !inner || !isShown()) return;
    clearInline();
    const items = frags.filter(element => element.offsetParent !== null);
    const base = inner.getBoundingClientRect();
    if (!base.width) return;
    const box = element => {
      const r = element.getBoundingClientRect();
      return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
    };
    const targets = [frame, ...items];
    const docked = targets.map(box);
    stage.classList.add("is-scattered");
    const scattered = targets.map(box);
    stage.classList.remove("is-scattered");
    const spread = 0.2;
    layout = targets.map((element, index) => {
      const order = element === frame ? 0.55 : (index - 1) / Math.max(1, items.length);
      return { element, from: scattered[index], to: docked[index], start: 0.04 + order * spread, isFrame: element === frame };
    });
    current = -1;
    render(target);
  }

  function render(progress) {
    if (!layout) return;
    layout.forEach(item => {
      const k = easeInOut(clamp((progress - item.start) / 0.55));
      const { from, to, element } = item;
      const w = lerp(from.w, to.w, k);
      const h = lerp(from.h, to.h, k);
      element.style.width = w.toFixed(1) + "px";
      element.style.height = h.toFixed(1) + "px";
      element.style.transform = `translate(${(lerp(from.x, to.x, k) - to.x).toFixed(1)}px, ${(lerp(from.y, to.y, k) - to.y).toFixed(1)}px)`;
      if (item.isFrame) {
        element.style.borderRadius = lerp(Math.min(from.w, from.h) / 2, 26, k).toFixed(1) + "px";
        element.style.setProperty("--mix", clamp((progress - 0.15) / 0.4).toFixed(3));
      } else {
        element.style.setProperty("--m", (1 - k).toFixed(3));
        element.style.setProperty("--tilt", (1 - k).toFixed(3));
      }
    });
    const heroFade = clamp(progress / 0.16);
    if (heroCopy) {
      heroCopy.style.opacity = String(1 - heroFade);
      heroCopy.style.transform = `translateY(${(-90 * heroFade).toFixed(1)}px)`;
      heroCopy.style.visibility = heroFade >= 1 ? "hidden" : "";
    }
    if (cue) cue.style.opacity = String(1 - clamp(progress / 0.06));
    const chrome = clamp((progress - 0.62) / 0.15).toFixed(3);
    if (sheetUrl) sheetUrl.style.opacity = chrome;
    if (sheetProfile) sheetProfile.style.opacity = chrome;
    stage.classList.toggle("is-docked", progress > 0.8);
    if (gatherCopy) {
      const shown = clamp((progress - 0.66) / 0.18);
      gatherCopy.style.visibility = shown > 0 ? "visible" : "hidden";
      gatherCopy.style.opacity = String(shown);
      gatherCopy.style.transform = `translateY(${(30 * (1 - shown)).toFixed(1)}px)`;
    }
    tally.forEach((b, index) => {
      const value = Math.round(Number(b.dataset.count) * clamp((progress - 0.72 - index * 0.03) / 0.12));
      if (b.textContent !== String(value)) b.textContent = String(value);
    });
    applyParallax(progress);
  }

  function applyParallax(progress) {
    if (!finePointer || reduce) return;
    const k = Math.max(0, 1 - progress * 5);
    pars.forEach(par => {
      const far = par.parentElement.style.getPropertyValue("--blur") ? 0.35 : 1;
      par.style.transform = `translate(${(pointer.x * 46 * far * k).toFixed(1)}px, ${(pointer.y * 34 * far * k).toFixed(1)}px)`;
    });
  }

  function readProgress() {
    if (!stage) return 0;
    const total = stage.offsetHeight - window.innerHeight;
    return total > 0 ? clamp(-stage.getBoundingClientRect().top / total) : 0;
  }

  function tick() {
    frameRequest = 0;
    if (!layout) return;
    const next = current < 0 ? target : current + (target - current) * 0.16;
    current = Math.abs(target - next) < 0.0006 ? target : next;
    render(current);
    if (current !== target) frameRequest = requestAnimationFrame(tick);
  }

  function onScroll() {
    syncHeader();
    if (!isShown()) return;
    if (layout) {
      target = readProgress();
      if (!frameRequest) frameRequest = requestAnimationFrame(tick);
    }
    syncExplorer();
    syncPaperTilt();
  }

  if (stage && finePointer && !reduce) {
    stage.addEventListener("pointermove", event => {
      pointer.x = event.clientX / window.innerWidth - 0.5;
      pointer.y = event.clientY / window.innerHeight - 0.5;
      applyParallax(Math.max(0, current));
    });
    stage.addEventListener("pointerleave", () => {
      pointer.x = 0;
      pointer.y = 0;
      applyParallax(Math.max(0, current));
    });
  }

  let introPlayed = false;
  function intro() {
    if (introPlayed || reduce || !isShown() || window.scrollY > 120) return;
    introPlayed = true;
    const out = { duration: 900, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "backwards" };
    const mark = header && header.querySelector(".g-mark");
    if (mark) {
      mark.querySelector(".g-mark-stem")?.animate([{ transform: "translateY(-40%)", opacity: 0 }, { transform: "none", opacity: 1 }], { ...out, duration: 600, delay: 100 });
      mark.querySelector(".g-mark-bowl")?.animate([{ transform: "rotate(-120deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { ...out, delay: 200 });
      mark.querySelector(".g-mark-spark")?.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { ...out, duration: 500, delay: 550, easing: "cubic-bezier(.34, 1.8, .64, 1)" });
    }
    $$("#landingHeroTitle .w").forEach((word, index) => {
      word.animate([{ opacity: 0, transform: "translateY(45%)" }, { opacity: 1, transform: "none" }], { ...out, duration: 800, delay: 200 + index * 70 });
      word.animate([{ "--m": 1 }, { "--m": 0 }], { duration: 1200, delay: 700 + index * 80, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "backwards" });
    });
    // The lede is the largest text on phones, and Chrome counts it as painted only when a fade
    // on it (or on its own transform) finishes. The wrapper carries the slide without a fade,
    // so the paragraph counts from the first frame; the buttons keep a small stagger of their own.
    $(".hero-copy .hero-sub")?.animate([{ transform: "translateY(18px)" }, { transform: "none" }], { ...out, delay: 300 });
    $$(".hero-copy .cta-row, .hero-copy .hero-login").forEach((element, index) => {
      element.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { ...out, delay: 450 + index * 100 });
    });
    frame?.animate([{ clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(72% at 50% 50%)" }], { duration: 1500, delay: 50, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "backwards" });
    pars.forEach(par => {
      par.animate([{ opacity: 0, scale: 0.72, translate: "0 30%" }, { opacity: 1, scale: 1, translate: "0 0" }], { duration: 1300, delay: 250 + Math.random() * 600, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "backwards" });
    });
  }

  /* ---------- 2. feature explorer ---------- */
  const tabs = $$(".ex-tab");
  const demos = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));
  const explorer = $("#features");
  let active = 0;
  const mobileDescription = document.createElement("p");
  mobileDescription.className = "ex-mdesc";
  mobileDescription.setAttribute("aria-hidden", "true");
  $(".ex-stage")?.before(mobileDescription);
  const updateMobileDescription = () => {
    const description = tabs[active] && $(".ex-desc", tabs[active]);
    mobileDescription.textContent = description ? description.textContent : "";
  };
  const pinnedExplorer = () => !reduce && window.matchMedia("(min-width: 900px)").matches;

  function setActive(index, focus) {
    if (index === active) {
      if (focus) tabs[index].focus();
      return;
    }
    active = index;
    tabs.forEach((tab, j) => {
      tab.setAttribute("aria-selected", String(j === index));
      tab.tabIndex = j === index ? 0 : -1;
    });
    if (focus) tabs[index].focus();
    demos.forEach((demo, j) => { if (demo) demo.hidden = j !== index; });
    updateMobileDescription();
    if (!reduce && demos[index]) {
      Array.from(demos[index].children).forEach((child, j) => {
        child.animate([{ opacity: 0, transform: "translateY(22px)" }, { opacity: 1, transform: "none" }], { duration: 550, delay: j * 70, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "backwards" });
      });
    }
    runDemo(index);
  }

  function explorerRange() {
    if (!explorer) return null;
    const top = explorer.getBoundingClientRect().top + window.scrollY;
    return { start: top, length: explorer.offsetHeight - window.innerHeight };
  }

  function goToTab(index, focus) {
    const range = pinnedExplorer() && explorerRange();
    if (range && range.length > 0) {
      window.scrollTo({ top: Math.round(range.start + (index + 0.4) / tabs.length * range.length), behavior: "smooth" });
    }
    setActive(index, focus);
  }

  function syncExplorer() {
    if (!explorer || !pinnedExplorer()) return;
    const range = explorerRange();
    if (!range || range.length <= 0) return;
    const p = clamp((window.scrollY - range.start) / range.length) * tabs.length;
    const index = Math.min(tabs.length - 1, Math.floor(p));
    tabs.forEach((tab, j) => tab.style.setProperty("--fill", j < index ? 1 : j === index ? Math.min(1, p - index).toFixed(3) : 0));
    if (window.scrollY >= range.start - 2 && window.scrollY <= range.start + range.length + 2 && index !== active) setActive(index, false);
  }

  tabs.forEach((tab, index) => tab.addEventListener("click", () => goToTab(index, false)));
  $(".ex-list")?.addEventListener("keydown", event => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    let next = null;
    if (step) next = (active + (root.dir === "rtl" && /Left|Right/.test(event.key) ? -step : step) + tabs.length) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    goToTab(next, true);
  });

  /* labs: type the command of the chosen step */
  const LAB = [
    { cmd: "nmap -sn 10.0.0.0/24", out: ["Nmap scan report for 10.0.0.1", "Nmap scan report for 10.0.0.12", "Nmap scan report for 10.0.0.31", "!3 hosts up"] },
    { cmd: "nmap -sV 10.0.0.12", out: ["PORT      STATE  SERVICE   VERSION", "22/tcp    open   ssh       OpenSSH 9.6", "80/tcp    open   http      nginx 1.26", "!5432/tcp  open   postgres  PostgreSQL 16"] },
    { cmd: "echo \"Postgres reachable on 10.0.0.12\" >> findings.md", out: ["!findings.md: 3 findings, 1 to fix"] }
  ];
  let labStep = 0;
  let labToken = 0;
  function runLab(step) {
    labStep = step;
    const token = ++labToken;
    $$(".steps button").forEach((button, j) => button.setAttribute("aria-pressed", String(j === step)));
    const command = $("#lgTermCmd");
    const output = $("#lgTermOut");
    if (!command || !output) return;
    output.textContent = "";
    const lines = () => LAB[step].out.forEach((line, k) => {
      window.setTimeout(() => {
        if (token !== labToken) return;
        const row = document.createElement("div");
        if (line.startsWith("!")) row.className = "hl";
        row.textContent = line.replace(/^!/, "");
        output.appendChild(row);
      }, reduce ? 0 : 140 + k * 160);
    });
    if (reduce) {
      command.textContent = LAB[step].cmd;
      lines();
      return;
    }
    let typed = 0;
    (function type() {
      if (token !== labToken) return;
      typed += 1;
      command.textContent = LAB[step].cmd.slice(0, typed);
      if (typed < LAB[step].cmd.length) window.setTimeout(type, 26 + Math.random() * 30);
      else window.setTimeout(lines, 220);
    })();
  }
  $$(".steps button").forEach(button => button.addEventListener("click", () => runLab(Number(button.dataset.step))));

  /* projects: filter by skill with a measured layout transition */
  const cards = $$(".pcard");
  $$(".filters button").forEach(button => button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    $$(".filters button").forEach(other => other.setAttribute("aria-pressed", String(other === button)));
    const wanted = card => filter === "all" || card.dataset.tags.split(" ").includes(filter);
    const apply = () => cards.forEach(card => { card.style.display = wanted(card) ? "" : "none"; });
    if (reduce) { apply(); return; }
    const leaving = cards.filter(card => card.style.display !== "none" && !wanted(card));
    const fade = leaving.map(card => card.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.9)" }], { duration: 180, fill: "forwards" }));
    Promise.all(fade.map(animation => animation.finished)).then(() => {
      fade.forEach(animation => animation.cancel());
      const staying = cards.filter(card => card.style.display !== "none" && wanted(card));
      const first = new Map(staying.map(card => [card, card.getBoundingClientRect()]));
      const entering = cards.filter(card => card.style.display === "none" && wanted(card));
      apply();
      staying.forEach(card => {
        const a = first.get(card);
        const b = card.getBoundingClientRect();
        card.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], { duration: 460, easing: "cubic-bezier(.65, 0, .35, 1)" });
      });
      entering.forEach(card => card.animate([{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "none" }], { duration: 460, easing: "cubic-bezier(.16, 1, .3, 1)" }));
    });
  }));

  /* certificates: flip to the verification side */
  const certFlip = $("#lgCertFlip");
  const certButton = $("#lgCertBtn");
  function flipCertificate() {
    if (!certFlip) return;
    const on = !certFlip.classList.contains("is-flipped");
    certFlip.classList.toggle("is-flipped", on);
    $(".cert-front", certFlip)?.setAttribute("aria-hidden", String(on));
    $(".cert-back", certFlip)?.setAttribute("aria-hidden", String(!on));
    if (certButton) {
      certButton.setAttribute("aria-pressed", String(on));
      certButton.textContent = on ? t("certHide") : t("certShow");
    }
  }
  certButton?.addEventListener("click", flipCertificate);
  certFlip?.addEventListener("click", flipCertificate);

  /* goals: the ring follows the ticked steps */
  const CIRCUMFERENCE = 326.73;
  let goalShown = 50;
  let goalFrame = 0;
  const goalValue = () => {
    const boxes = $$(".checks input");
    return boxes.length ? Math.round(boxes.filter(box => box.checked).length / boxes.length * 100) : 0;
  };
  function drawGoal(value) {
    const fill = $("#lgGoalFill");
    const label = $("#lgGoalPct");
    if (fill) fill.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - value / 100));
    if (label) label.textContent = String(Math.round(value));
  }
  function animateGoal(from) {
    const to = goalValue();
    if (reduce) { goalShown = to; drawGoal(to); return; }
    if (typeof from === "number") goalShown = from;
    const start = performance.now();
    const origin = goalShown;
    cancelAnimationFrame(goalFrame);
    (function step(now) {
      const k = clamp((now - start) / 900);
      goalShown = lerp(origin, to, 1 - Math.pow(1 - k, 3));
      drawGoal(goalShown);
      if (k < 1) goalFrame = requestAnimationFrame(step);
    })(start);
  }
  $$(".checks input").forEach(box => box.addEventListener("change", () => animateGoal()));

  function runDemo(index) {
    if (index === 1) runLab(labStep);
    if (index === 2 && !reduce) $(".note-body mark")?.animate([{ "--hl": "0%" }, { "--hl": "100%" }], { duration: 1200, delay: 350, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "backwards" });
    if (index === 4) animateGoal(0);
  }

  /* ---------- 3. Resume Studio preview ---------- */
  const paper = $("#lgPaper");
  $$(".seg button").forEach(button => button.addEventListener("click", () => {
    if (!paper) return;
    $$(".seg button").forEach(other => other.setAttribute("aria-pressed", String(other === button)));
    const blocks = $$(".r-block", paper);
    const first = blocks.map(block => block.getBoundingClientRect());
    const startHeight = paper.offsetHeight;
    paper.className = "paper layout-" + button.dataset.layout;
    if (reduce) return;
    const endHeight = paper.offsetHeight;
    paper.animate([{ height: startHeight + "px" }, { height: endHeight + "px" }], { duration: 750, easing: "cubic-bezier(.65, 0, .35, 1)" });
    blocks.forEach((block, j) => {
      const a = first[j];
      const b = block.getBoundingClientRect();
      if (!b.width || !b.height) return;
      block.animate([
        { transformOrigin: "0 0", transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` },
        { transformOrigin: "0 0", transform: "none" }
      ], { duration: 750, delay: j * 25, easing: "cubic-bezier(.65, 0, .35, 1)" });
    });
  }));

  function syncPaperTilt() {
    if (!paper || reduce) return;
    const section = paper.closest(".resume");
    if (!section) return;
    const rect = section.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    const k = clamp((window.innerHeight - rect.top) / (window.innerHeight * 0.9));
    paper.style.transform = `perspective(1600px) rotateX(${(24 * (1 - k)).toFixed(2)}deg) translateY(${(70 * (1 - k)).toFixed(1)}px)`;
    paper.style.transformOrigin = "50% 100%";
  }

  if (paper && !reduce && "IntersectionObserver" in window) {
    const blocks = $$(".r-block", paper);
    blocks.forEach(block => { block.style.clipPath = "inset(0 0 100% 0)"; });
    const printer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      printer.disconnect();
      const head = $(".print-head", paper);
      head?.animate([{ top: "0%", opacity: 1 }, { top: "100%", opacity: 1 }, { top: "100%", opacity: 0 }], { duration: 2100, easing: "ease-in-out" });
      blocks.forEach((block, j) => {
        block.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }], { duration: 500, delay: 100 + j * 220, easing: "cubic-bezier(.33, 1, .68, 1)", fill: "forwards" })
          .finished.then(animation => { block.style.clipPath = ""; animation.cancel(); });
      });
    }, { threshold: 0.3 });
    printer.observe(paper);
  }

  /* ---------- 4. example portfolio ring ---------- */
  const PEOPLE = [
    ["Omar Alharbi", "عمر الحربي", "Backend developer", "مطوّر واجهات خلفية", "project", 8, 3, ["nodedotjs", "postgresql", "docker"], "Ride-share pricing API", "واجهة تسعير مشاوير"],
    ["Lama Alotaibi", "لمى العتيبي", "Security analyst in training", "محللة أمن متدرّبة", "lab", 4, 12, ["kalilinux", "wireshark", "python"], "Wi-Fi audit lab", "مختبر فحص Wi-Fi"],
    ["Faisal Alshammari", "فيصل الشمري", "Mobile developer", "مطوّر تطبيقات جوال", "goal", 6, 1, ["react", "typescript", "figma"], "Prayer times widget", "أداة مواقيت الصلاة"],
    ["Noura Aldosari", "نورة الدوسري", "Data science student", "طالبة علم بيانات", "note", 5, 4, ["python", "postgresql", "git"], "Riyadh air quality", "جودة الهواء في الرياض"],
    ["Khalid Almutairi", "خالد المطيري", "Cloud engineer", "مهندس سحابة", "cert", 7, 6, ["docker", "linux", "git"], "Zero-downtime deploys", "نشر بلا توقف"],
    ["Sara Alzahrani", "سارة الزهراني", "Frontend developer", "مطوّرة واجهات أمامية", "project", 11, 2, ["react", "typescript", "javascript"], "Design token editor", "محرر رموز التصميم"],
    ["Hassan Alghamdi", "حسن الغامدي", "Network engineering student", "طالب هندسة شبكات", "lab", 3, 9, ["linux", "wireshark", "gnubash"], "Campus VLAN redesign", "إعادة تصميم شبكة الحرم"],
    ["Reema Alqahtani", "ريما القحطاني", "UX designer who codes", "مصممة تجربة تكتب الكود", "note", 9, 0, ["figma", "react", "javascript"], "Clinic booking flow", "رحلة حجز العيادة"],
    ["Abdullah Alsubaie", "عبدالله السبيعي", "Game developer", "مطوّر ألعاب", "goal", 5, 2, ["typescript", "git", "figma"], "Desert runner game", "لعبة عدّاء الصحراء"],
    ["Joud Alenezi", "جود العنزي", "AI student", "طالبة ذكاء اصطناعي", "cert", 4, 5, ["python", "docker", "git"], "Arabic OCR model", "نموذج تعرّف على الخط العربي"],
    ["Mohammed Alyami", "محمد اليامي", "Learning DevOps", "يتعلّم DevOps", "lab", 5, 7, ["docker", "linux", "git"], "Home lab cluster", "عنقود مختبر منزلي"],
    ["Dana Alrashid", "دانة الراشد", "Full-stack student", "طالبة تطوير متكامل", "project", 6, 3, ["nodedotjs", "react", "postgresql"], "Club events app", "تطبيق فعاليات الأندية"],
    ["Turki Alqarni", "تركي القرني", "Embedded systems student", "طالب أنظمة مدمجة", "goal", 4, 6, ["python", "linux", "git"], "Smart irrigation sensor", "حسّاس ري ذكي"],
    ["Hind Albalawi", "هند البلوي", "QA engineer", "مهندسة جودة", "note", 7, 4, ["javascript", "python", "git"], "Visual regression suite", "اختبارات المقارنة البصرية"]
  ];
  const ring = $("#lgRing3d");
  const ringView = $("#lgRingViewport");
  const R = { rot: 0, vel: 0, target: null, dragging: false, lastX: 0, radius: 500, cards: [], running: false, last: 0 };

  function renderRing() {
    if (!ring) return;
    const narrow = window.innerWidth < 700;
    const cardWidth = narrow ? 190 : 230;
    R.radius = Math.round(cardWidth / 2 / Math.tan(Math.PI / PEOPLE.length) + (narrow ? 24 : 44));
    ring.style.setProperty("--cw", cardWidth + "px");
    const ar = lang() === "ar";
    R.cards = PEOPLE.map((person, index) => {
      const card = document.createElement("article");
      card.className = "pf";
      card.dataset.kind = person[4];
      const cover = document.createElement("div");
      cover.className = "pf-cover";
      const top = document.createElement("span");
      top.className = "pf-top";
      top.textContent = ar ? person[9] : person[8];
      cover.appendChild(top);
      const avatar = document.createElement("span");
      avatar.className = "pf-av";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = (ar ? person[1] : person[0]).charAt(0);
      const name = document.createElement("h3");
      name.className = "pf-name";
      name.textContent = ar ? person[1] : person[0];
      const role = document.createElement("p");
      role.className = "pf-role";
      role.textContent = ar ? person[3] : person[2];
      const tech = document.createElement("div");
      tech.className = "pf-tech";
      tech.setAttribute("aria-hidden", "true");
      person[7].forEach(icon => {
        const glyph = document.createElement("i");
        glyph.style.setProperty("--icon", `url(/assets/icons/${icon}.svg)`);
        tech.appendChild(glyph);
      });
      const stats = document.createElement("p");
      stats.className = "pf-stats";
      [[person[5], t("projects")], [person[6], t("labs")]].forEach(([count, label]) => {
        const item = document.createElement("span");
        const number = document.createElement("b");
        number.textContent = String(count);
        item.append(number, document.createTextNode(label));
        stats.appendChild(item);
      });
      card.append(cover, avatar, name, role, tech, stats);
      if (!reduce) card.style.transform = `rotateY(${index * 360 / PEOPLE.length}deg) translateZ(${R.radius}px)`;
      return card;
    });
    ring.replaceChildren(...R.cards);
    drawRing();
  }
  function drawRing() {
    if (!ring || reduce) return;
    ring.style.transform = `translateZ(${-R.radius}px) rotateY(${R.rot}deg)`;
    const step = 360 / PEOPLE.length;
    R.cards.forEach((card, index) => {
      const angle = ((index * step + R.rot) % 360 + 540) % 360 - 180;
      card.style.opacity = String(Math.max(0, 0.15 + 0.85 * Math.cos(angle * Math.PI / 180)));
    });
  }
  function ringTick(now) {
    const dt = R.last ? Math.min(64, now - R.last) : 16;
    R.last = now;
    if (!R.dragging) {
      if (R.target !== null) {
        R.rot += (R.target - R.rot) * Math.min(1, dt * 0.009);
        if (Math.abs(R.target - R.rot) < 0.05) { R.rot = R.target; R.target = null; }
      } else if (Math.abs(R.vel) > 0.01) {
        R.rot += R.vel * dt / 16;
        R.vel *= Math.pow(0.94, dt / 16);
      } else if (!reduce) {
        R.rot -= 0.006 * dt;
      }
    }
    drawRing();
    if (R.running) requestAnimationFrame(ringTick);
    else R.last = 0;
  }
  function startRing() {
    if (R.running || reduce) return;
    R.running = true;
    requestAnimationFrame(ringTick);
  }
  // With reduced motion the examples sit in a flat row that scrolls natively.
  // The spinning ring is decoration and stays hidden from assistive technology; the
  // flat row is readable content, so it is exposed and keyboard-scrollable.
  if (ringView && reduce) {
    ringView.classList.add("is-flat");
    ringView.tabIndex = 0;
    ring?.removeAttribute("aria-hidden");
  }
  if (ringView && !reduce && "IntersectionObserver" in window) {
    new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting && isShown()) startRing();
      else R.running = false;
    })).observe(ringView);
    ringView.addEventListener("pointerdown", event => {
      R.dragging = true;
      R.target = null;
      R.vel = 0;
      R.lastX = event.clientX;
      ringView.setPointerCapture(event.pointerId);
      ringView.classList.add("is-dragging");
    });
    ringView.addEventListener("pointermove", event => {
      if (!R.dragging) return;
      const dx = event.clientX - R.lastX;
      R.lastX = event.clientX;
      R.rot += dx * 0.22;
      R.vel = dx * 0.22;
      if (!R.running) drawRing();
    });
    const endDrag = () => {
      R.dragging = false;
      ringView.classList.remove("is-dragging");
    };
    ringView.addEventListener("pointerup", endDrag);
    ringView.addEventListener("pointercancel", endDrag);
  }
  function nudge(direction) {
    if (reduce && ringView) {
      const width = (R.cards[0] ? R.cards[0].offsetWidth : 230) + 16;
      ringView.scrollBy({ left: (root.dir === "rtl" ? direction : -direction) * width });
      return;
    }
    const step = 360 / PEOPLE.length;
    const base = R.target !== null ? R.target : Math.round(R.rot / step) * step;
    R.target = base + direction * step;
    R.vel = 0;
    startRing();
  }
  $("#lgRingPrev")?.addEventListener("click", () => nudge(1));
  $("#lgRingNext")?.addEventListener("click", () => nudge(-1));

  /* ---------- 5. closing band ---------- */
  const startBand = $("#lgStart");
  if (startBand && !reduce && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      startBand.classList.add("is-in");
      $$("#landingFinalTitle .w").forEach((word, index) => {
        word.animate([{ "--m": 1 }, { "--m": 0 }], { duration: 1100, delay: 250 + index * 90, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "backwards" });
      });
      observer.disconnect();
    }, { threshold: 0.35 });
    observer.observe(startBand);
  }

  /* ---------- wiring ---------- */
  function refreshText() {
    splitTitles();
    updateMobileDescription();
    if (certButton && certFlip) certButton.textContent = certFlip.classList.contains("is-flipped") ? t("certHide") : t("certShow");
    renderRing();
  }

  let resizeTimer = 0;
  let lastWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => { measure(); renderRing(); onScroll(); }, 220);
  });
  window.addEventListener("scroll", onScroll, { passive: true });

  // setLanguage() rewrites translated text and the direction; split titles again and re-measure.
  new MutationObserver(() => {
    refreshText();
    window.requestAnimationFrame(() => { measure(); onScroll(); });
  }).observe(root, { attributes: true, attributeFilter: ["lang", "dir"] });

  // The landing is hidden while other app views are open; measure again when it returns.
  if (inner && "ResizeObserver" in window) {
    let lastSize = "";
    new ResizeObserver(entries => {
      const size = entries[0].contentRect.width + "x" + entries[0].contentRect.height;
      if (size === lastSize) return;
      lastSize = size;
      if (entries[0].contentRect.width > 0) {
        measure();
        target = readProgress();
        intro();
      }
    }).observe(inner);
  }

  function start() {
    refreshText();
    drawGoal(goalValue());
    goalShown = goalValue();
    syncHeader();
    measure();
    target = readProgress();
    if (layout) render(target);
    current = target;
    intro();
    syncPaperTilt();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
  else start();
})();
