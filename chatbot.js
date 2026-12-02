/* =====================================================================
   RxPulse AI — FAQ assistant (100% free, runs in the visitor's browser)

   How it works, in plain English:
   1. KNOWLEDGE holds every question we can answer, with keywords.
   2. When a visitor types, we clean the words (lowercase, remove filler
      words, map synonyms like "expired/expiration" -> "expiry").
   3. Each answer is scored by how many meaningful words it shares with
      the question; rare words count more than common ones.
   4. The best answer is shown if its score is high enough; otherwise
      the visitor gets suggestions and a link to book a call.
   Safety: medical/dosing questions are politely refused; personal data
   (CNIC, card numbers, patient names) triggers a privacy warning.
   Nothing is stored or sent anywhere. No API, no cost.
   To edit answers: change the text inside KNOWLEDGE below.
   ===================================================================== */
(function () {
  "use strict";
  if (window.__rxChat) return;
  window.__rxChat = true;

  // Site root = the folder chatbot.js lives in, so links work on every page
  const me = document.currentScript;
  const ROOT = me && me.src ? new URL(".", me.src) : new URL("/", location.href);
  const url = (path) => new URL(path, ROOT).href;
  const EMAIL = "contact.rxpulseai@gmail.com";

  const FOUNDER = "Aalia Nosheen";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------------------------
     1. Knowledge base. Keep answers short, factual and on-brand.
     links: [label, path relative to the site root]
     --------------------------------------------------------------- */
  const KNOWLEDGE = [
    { id: "what", q: "What is RxPulse AI?",
      k: "what is rxpulse who are you company about consultancy agency studio do",
      a: "RxPulse AI is a pharmacist-led AI consultancy and pharmacy automation studio. We build AI systems that balance stock between pharmacy branches, prevent medicine expiry, forecast demand and read invoices and prescriptions automatically, for pharmacies, hospitals, distributors and healthcare businesses in Pakistan, the United States, the United Kingdom, the Middle East and worldwide.",
      links: [["About RxPulse AI", "about/"]], next: ["services", "founder", "start"] },
    { id: "founder", q: "Who founded RxPulse AI?",
      k: "founder who owner behind pharmacist background experience team person shifa pkli",
      a: `RxPulse AI was founded by ${FOUNDER}, a clinical and operations pharmacist. The founder previously worked as Warehouse Principal Pharmacist at Shifa International Hospital, Islamabad, and as Community Pharmacist in the Hepatitis Control Program at PKLI, Lahore.`,
      links: [["Read the founder's story", "about/"]], next: ["why-pharmacist", "services"] },
    { id: "why-pharmacist", q: "Why choose a pharmacist-led AI consultant?",
      k: "why choose pharmacist led different better generic it vendor developer advantage",
      a: "A pharmacist already understands batches, FEFO, cold chain, controlled drugs and approval rules, so your project skips months of explaining pharmacy basics. AI outputs are checked by someone who can spot a clinically wrong answer, which makes the system safer and more useful for staff.",
      links: [["Pharmacist vs generic IT vendor", "about/#vs-t"]], next: ["services", "start"] },
    { id: "services", q: "What services do you offer?",
      k: "services offer solutions products build provide help capabilities list",
      a: "Five things: (1) multi-store stock interchange between branches, (2) expiry control and demand forecasting with FEFO, (3) an AI reader for invoices, prescriptions and stock sheets, (4) custom AI integration with your existing healthcare software, and (5) connected care portals with refill reminders.",
      links: [["See all pharmacy AI solutions", "solutions/"]], next: ["stock", "expiry", "ocr"] },
    { id: "stock", q: "How does multi-store stock interchange work?",
      k: "multi store branch transfer stock interchange balance inter shortage surplus sync chain outlets warehouse central",
      a: "Every branch's stock, batches and expiry dates feed one live view. The system spots surplus at one branch and shortage at another, drafts a transfer note (oldest expiry first), a pharmacist approves it, and both balances update when the stock arrives.",
      links: [["Multi-store stock interchange", "solutions/#stock-interchange"]], next: ["expiry", "existing", "cost"] },
    { id: "expiry", q: "How do you reduce expired medicines?",
      k: "expiry expire near dead stock waste loss write off reduce prevent short dated shelf life alert",
      a: "We combine each batch's expiry date with its real sales speed. Batches that won't sell in time are flagged at 180, 90 and 30 days, with a suggested action: transfer to a faster branch, return to the supplier, promote on the shelf, or order less next time.",
      links: [["Expiry control & forecasting AI", "solutions/#expiry-forecasting"]], next: ["fefo", "forecast", "small"] },
    { id: "fefo", q: "What is FEFO?",
      k: "fefo first expiry first out fifo picking rule",
      a: "FEFO means first-expiry, first-out: the batch that expires soonest is sold or dispensed first, whatever order it arrived in. RxPulse AI applies FEFO automatically in pick lists, transfers and shelf prompts.",
      links: [["FEFO automation", "solutions/#expiry-forecasting"]], next: ["expiry", "stock"] },
    { id: "forecast", q: "Can AI forecast what my pharmacy should order?",
      k: "forecast demand order reorder purchase predict quantity par level stock out seasonality",
      a: "Yes. Forecasting uses your sales history, seasonality and shelf life to suggest order quantities per product and per branch, so you avoid both stock-outs and over-ordering. A pharmacist or manager approves orders above agreed limits.",
      links: [["Demand forecasting", "solutions/#expiry-forecasting"]], next: ["expiry", "existing"] },
    { id: "ocr", q: "Can AI read invoices and prescriptions?",
      k: "read ocr invoice prescription document scan extract data entry typing supplier bill challan grn pdf photo",
      a: "Yes. OCR reads the page and a language model pulls out supplier, drug name, strength, batch, expiry, quantity and price. Every field gets a confidence score, drug names are matched to your formulary, and anything uncertain goes to a person before it is saved.",
      links: [["Pharmacy document reader", "solutions/#document-reader"]], next: ["handwriting", "safety"] },
    { id: "handwriting", q: "Can it read handwritten prescriptions?",
      k: "handwritten handwriting doctor writing messy",
      a: "Partly. Many handwritten prescriptions can be read, but accuracy is never guaranteed, so uncertain fields always go to a pharmacist to check. Printed invoices and stock sheets are read far more reliably.",
      links: [["Pharmacist-in-the-loop safety", "architecture/#loop-t"]], next: ["ocr", "safety"] },
    { id: "integration", q: "What is custom AI integration for healthcare?",
      k: "integration integrate api connector custom healthcare hospital his erp workflow automation assistant triage chatbot",
      a: "We add AI to the software you already use instead of replacing it: assistants for staff questions, automated reports, form processing and workflow automation, connected through secure, logged links. Clinical suggestions always need a professional's sign-off.",
      links: [["Healthcare AI integration", "solutions/#healthcare-ai"]], next: ["existing", "safety"] },
    { id: "existing", q: "Will it work with my current pharmacy software?",
      k: "existing current software pos erp system compatible work with replace excel spreadsheet csv export",
      a: "Usually yes. We connect through your software's database, API or simple Excel/CSV exports, so staff keep the tools they know. Many projects start from the stock file you already export.",
      links: [["How integration works", "architecture/"]], next: ["time", "cost"] },
    { id: "care", q: "What are connected care portals?",
      k: "connected care portal patient refill reminder adherence follow up text sms email digital health",
      a: "They link the pharmacy counter to digital follow-up: refill and adherence reminders, program patient registers and lists of who is due or overdue, using channels patients agreed to. Patients can opt out at any time.",
      links: [["Connected care portals", "solutions/#connected-care"]], next: ["safety", "start"] },
    { id: "who", q: "Who do you work with?",
      k: "who clients customers industries hospital pharmacy chain independent community distributor wholesaler clinic lab diagnostic startup health tech",
      a: "Hospital pharmacies, retail pharmacy chains, independent and community pharmacies, pharmaceutical distributors, clinics and diagnostic centers, and health-tech companies.",
      links: [["Industries we serve", "industries/"]], next: ["regions", "small"] },
    { id: "usa", q: "Do you work with US companies?",
      k: "usa us united states america american remote hipaa clients companies available",
      a: "Yes. RxPulse AI works remotely with pharmacies, health systems, distributors and health-tech teams across the United States, with calls in US time zones. Projects follow HIPAA privacy principles, and compliance responsibilities, including a Business Associate Agreement where needed, are agreed in writing first.",
      links: [["United States services", "industries/#markets"]], next: ["safety", "start"] },
    { id: "regions", q: "Where do you work?",
      k: "where region regions country countries location based international global worldwide abroad outside",
      a: "RxPulse AI is based in Pakistan and works globally: on-site and remote in Pakistan, and remotely with clients in the United States, the United Kingdom, the Middle East and elsewhere. Calls are scheduled in your time zone.",
      links: [["Where we work", "industries/#markets"]], next: ["pakistan", "usa", "intl"] },
    { id: "pakistan", q: "Do you work in Pakistan?",
      k: "pakistan lahore islamabad karachi rawalpindi peshawar multan local urdu onsite offline",
      a: "Yes. RxPulse AI is based in Pakistan. We work on-site and remotely with hospitals, pharmacy chains, distributors and public health programs. Systems can run on a local server without depending on the internet, and staff training is available in Urdu and English.",
      links: [["Pakistan services", "industries/#markets"]], next: ["small", "start"] },
    { id: "intl", q: "Do you work in the UK or the Middle East?",
      k: "uk united kingdom britain england london europe gdpr middle east gulf uae dubai saudi ksa qatar oman bahrain kuwait",
      a: "Yes, remotely. We work with pharmacies, hospital groups, distributors and health-tech companies in the UK, the Gulf and the wider Middle East. Each project follows the local data-protection law, such as UK GDPR, agreed in writing first.",
      links: [["UK and Middle East", "industries/#markets"]], next: ["safety", "start"] },
    { id: "small", q: "Is AI affordable for a small pharmacy?",
      k: "small independent single shop drugstore medical store affordable budget cheap afford",
      a: "Yes, when it starts small. A single pharmacy can begin with one tool, such as expiry alerts or invoice reading, built on free open-source software and the stock data it already keeps.",
      links: [["AI for independent pharmacies", "industries/#independent-pharmacies"]], next: ["cost", "start"] },
    { id: "cost", q: "How much does it cost?",
      k: "cost price pricing fee charges how much quote budget rate payment expensive",
      a: "Every project starts with a free 45-minute scoping call. You then get a written assessment and a fixed quote for one clearly defined phase, so there are no surprises. A single tool costs far less than a full multi-branch system.",
      links: [["Book a free scoping call", "contact/"]], next: ["time", "start"] },
    { id: "time", q: "How long does a project take?",
      k: "how long time timeline weeks duration fast quick deliver launch",
      a: "Most single-site projects go from assessment to a supervised live pilot in four to eight weeks. Multi-branch rollouts take longer because each site's data is checked first.",
      links: [["The four integration steps", "architecture/"]], next: ["cost", "start"] },
    { id: "safety", q: "Is patient data safe?",
      k: "safe safety secure security privacy patient data confidential hipaa gdpr encryption audit leak",
      a: "Patient data stays on your own server wherever possible, AI receives only the fields a task needs, data is encrypted, access is role-based, and every action is logged in an audit trail. We apply HIPAA-level safeguards to every client worldwide, plus local law such as UK GDPR. Stock and invoice projects usually need no patient data at all.",
      links: [["Data privacy & clinical safety", "architecture/"]], next: ["local", "replace"] },
    { id: "local", q: "Can it run without the cloud?",
      k: "local offline on premise without cloud internet server own hybrid deployment",
      a: "Yes. A local setup runs the database, application and AI on a server inside your pharmacy or hospital. Hybrid and private cloud setups are also available. You choose.",
      links: [["Deployment options", "architecture/#deploy-t"]], next: ["safety", "time"] },
    { id: "replace", q: "Will AI replace pharmacists?",
      k: "replace pharmacist job human loop approve decision control staff",
      a: "No. AI drafts, forecasts and flags; a pharmacist approves anything that changes a stock or patient record, and every approval is recorded against a named user.",
      links: [["Pharmacist-in-the-loop standards", "architecture/#loop-t"]], next: ["safety", "services"] },
    { id: "start", q: "How do I get started?",
      k: "start begin get started book consultation demo meeting call appointment hire contact talk",
      a: "Book a free consultation using the scoping form. Tell us your facility type, goals and current software, and a pharmacist will reply within two working days.",
      links: [["Book a consultation", "contact/"]], next: ["prepare", "cost"] },
    { id: "prepare", q: "What should I prepare for the call?",
      k: "prepare bring need before call meeting ready information",
      a: "Your current pharmacy or ERP software name, number of branches and products, and one or two problems you want solved. A sample stock export without patient details helps but isn't required.",
      links: [["Book a consultation", "contact/"]], next: ["cost", "time"] },
    { id: "contact", q: "How can I contact you?",
      k: "contact email phone reach message address office",
      a: `Use the consultation form on the contact page, or email ${EMAIL}. A pharmacist replies within two working days. Please don't send patient records or passwords.`,
      links: [["Open the contact page", "contact/"]], next: ["start", "prepare"] },
    { id: "automate", q: "How can I automate my pharmacy business?",
      k: "automate automation pharmacy business digital digitalize digitalization ai help improve efficiency modernize",
      a: "Start with the task that costs you most, usually expiry checks, reordering or typing supplier invoices. Connect AI to the stock data you already keep, run it beside staff for a few weeks, then switch it on with pharmacist approval.",
      links: [["Book a free assessment", "contact/"], ["See the solutions", "solutions/"]], next: ["expiry", "ocr", "cost"] },
    { id: "bot", q: "How does this assistant work?",
      k: "this chat bot assistant chatbot stored saved privacy ai you human real",
      a: "I'm a simple FAQ assistant that runs entirely in your browser. I match your question to answers written by the RxPulse AI team. Nothing you type is stored or sent anywhere. For anything I can't answer, a real pharmacist is a form away.",
      links: [["Talk to a person", "contact/"]], next: ["services", "start"] },
  ];

  const SUGGESTED = ["services", "expiry", "stock", "cost", "start"];

  /* ---------------------------------------------------------------
     2. Text cleaning + matching
     --------------------------------------------------------------- */
  const STOP = new Set(("a an the and or but if of to in on for with at by from is are was were be been being do does did " +
    "i me my we our you your it its this that these those can could would should will shall may might must " +
    "what how why when where which who whom please tell know about any some there here have has had get got " +
    "just like want need so very really also than then them they he she his her us").split(" "));
  const SYN = {
    expired: "expiry", expire: "expiry", expires: "expiry", expiring: "expiry", expiration: "expiry", expiries: "expiry",
    branches: "branch", outlet: "branch", outlets: "branch", stores: "store", shop: "store", shops: "store",
    transfer: "transfer", transfers: "transfer", moving: "transfer", move: "transfer",
    price: "cost", prices: "cost", pricing: "cost", fees: "fee", charge: "cost", charges: "cost", costs: "cost",
    invoices: "invoice", bills: "invoice", bill: "invoice", prescriptions: "prescription", rx: "prescription",
    scanning: "scan", scanned: "scan", reading: "read", reads: "read", extraction: "extract",
    automating: "automate", automated: "automate", automation: "automate",
    medicines: "medicine", medicine: "medicine", drugs: "medicine", drug: "medicine", medication: "medicine", medications: "medicine",
    pharmacies: "pharmacy", chemist: "pharmacy", chemists: "pharmacy",
    hospitals: "hospital", clinics: "clinic", distributors: "distributor",
    secure: "security", safe: "safety", private: "privacy",
    america: "usa", states: "usa", us: "usa",
    consultation: "consultation", consult: "consultation", meeting: "call",
  };
  const stem = (w) => {
    if (SYN[w]) return SYN[w];
    if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
    else if (w.length > 4 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
    else if (w.length > 4 && w.endsWith("es") && !w.endsWith("ses")) w = w.slice(0, -2);
    else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
    return SYN[w] || w;
  };
  const tokens = (text) =>
    String(text).replace(/\bU\.?S\.?A?\b/g, " usa ").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/)
      .filter((w) => w && !STOP.has(w)).map(stem).filter((w) => w.length > 1);

  // Build index: question words weigh 1.5, keyword words 2
  const INDEX = KNOWLEDGE.map((e) => {
    const w = new Map();
    tokens(e.q).forEach((t) => w.set(t, Math.max(w.get(t) || 0, 1.5)));
    tokens(e.k).forEach((t) => w.set(t, Math.max(w.get(t) || 0, 2)));
    tokens(e.a).forEach((t) => { if (!w.has(t)) w.set(t, 0.35); });
    return { e, w };
  });
  const DF = new Map();
  INDEX.forEach(({ w }) => w.forEach((_, t) => DF.set(t, (DF.get(t) || 0) + 1)));
  const idf = (t) => Math.log(1 + KNOWLEDGE.length / (DF.get(t) || KNOWLEDGE.length));

  const best = (text) => {
    const q = [...new Set(tokens(text))];
    if (!q.length) return null;
    const scored = INDEX.map(({ e, w }) => {
      let s = 0;
      q.forEach((t) => { if (w.has(t)) s += w.get(t) * idf(t); });
      return { e, s: s / Math.sqrt(q.length) };
    }).sort((a, b) => b.s - a.s);
    return scored[0].s >= 1.4 ? scored[0].e : null;
  };

  /* ---------------------------------------------------------------
     3. Safety guards (checked before matching)
     --------------------------------------------------------------- */
  const MEDICAL = /\b(dose|doses|dosage|dosing|overdose|side[\s-]?effects?|pregnan\w*|breast\s?feed\w*|symptoms?|diagnos\w*|can i take|should i take|what should i take|how much .* take|interactions?|allerg\w*|treatment for|cure for|safe to take|mg\/kg)\b/i;
  const PERSONAL = /(\b\d{5}-?\d{7}-?\d\b)|(\b(?:\d[ -]?){13,19}\b)|\b(patient name|mrn|medical record number|cnic|passport)\b/i;
  const GREETING = /^\s*(hi|hello|hey|salam|salaam|assalam\w*|aoa|good\s(morning|afternoon|evening))\b/i;
  const THANKS = /\b(thanks|thank you|thx|shukriya|jazak\w*)\b/i;

  /* ---------------------------------------------------------------
     4. Interface (built with DOM methods; visitor text is never parsed as HTML)
     --------------------------------------------------------------- */
  const el = (tag, attrs, ...kids) => {
    const n = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else n.setAttribute(k, v);
    });
    kids.forEach((c) => c && n.appendChild(typeof c === "string" ? document.createTextNode(c) : c));
    return n;
  };
  const svg = (markup) => { const t = document.createElement("template"); t.innerHTML = markup.trim(); return t.content.firstChild; }; // our own static icons only
  const LOGO = '<svg class="rx-chat__logo" viewBox="0 0 34 34" aria-hidden="true" focusable="false"><rect width="34" height="34" rx="10" fill="#0F766E"/><path d="M5 18.5h6.5l2.2-6 3.6 11.5 3.2-9.5 1.8 4h6.7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l16-8-6 16-2-7z"/></svg>';

  const root = el("div", { class: "rx-chat" });
  const launch = el("button", { class: "rx-chat__launch", type: "button", "aria-expanded": "false", "aria-controls": "rx-chat-panel" },
    svg(LOGO), el("span", { text: "Ask RxPulse" }));
  launch.setAttribute("aria-label", "Open the RxPulse AI FAQ assistant");
  const teaser = el("div", { class: "rx-chat__teaser", hidden: "" }, "Questions about pharmacy AI? Ask me.");
  const panel = el("section", { class: "rx-chat__panel", id: "rx-chat-panel", role: "dialog", "aria-modal": "false", "aria-labelledby": "rx-chat-title", hidden: "" });
  const close = el("button", { class: "rx-chat__close", type: "button", "aria-label": "Close assistant" }, svg(CLOSE));
  const head = el("div", { class: "rx-chat__head" }, svg(LOGO),
    el("div", { class: "rx-chat__title" }, el("strong", { id: "rx-chat-title", text: "RxPulse assistant" }), el("span", { text: "Instant answers from our FAQ" })),
    close);
  const note = el("p", { class: "rx-chat__note", text: "Not medical advice. Please don't share patient or personal details here." });
  const log = el("div", { class: "rx-chat__log", role: "log", "aria-live": "polite", "aria-relevant": "additions" });
  const input = el("input", { type: "text", maxlength: "300", autocomplete: "off", placeholder: "Ask about expiry, stock, pricing…", "aria-label": "Type your question" });
  const send = el("button", { class: "rx-chat__send", type: "submit", "aria-label": "Send question" }, svg(SEND));
  const form = el("form", { class: "rx-chat__form" }, input, send);
  panel.append(head, note, log, form);
  root.append(teaser, launch, panel);

  const scrollDown = () => { log.scrollTop = log.scrollHeight; };

  const botSay = (text, links, opts) => {
    const msg = el("div", { class: "rx-msg rx-msg--bot" + (opts && opts.warn ? " rx-msg--warn" : "") }, el("p", { text }));
    if (links && links.length) {
      const ul = el("ul", { class: "rx-msg__links" });
      links.forEach(([label, path]) => ul.appendChild(el("li", {}, el("a", { href: url(path), text: label }))));
      msg.appendChild(ul);
    }
    log.appendChild(msg);
    scrollDown();
  };
  const userSay = (text) => { log.appendChild(el("div", { class: "rx-msg rx-msg--user", text })); scrollDown(); };
  const chips = (ids) => {
    log.querySelectorAll(".rx-chips").forEach((old) => old.remove()); // keep only the latest suggestions
    const wrap = el("div", { class: "rx-chips", role: "group", "aria-label": "Suggested questions" });
    ids.map((id) => KNOWLEDGE.find((e) => e.id === id)).filter(Boolean).forEach((e) => {
      const b = el("button", { class: "rx-chip", type: "button", text: e.q });
      b.addEventListener("click", () => { input.focus(); ask(e.q, e); }); // keep focus inside the chat
      wrap.appendChild(b);
    });
    log.appendChild(wrap);
    scrollDown();
  };
  const typing = () => {
    const t = el("div", { class: "rx-msg rx-msg--bot rx-typing", "aria-hidden": "true" }, el("i"), el("i"), el("i"));
    log.appendChild(t); scrollDown();
    return t;
  };

  let busy = false;
  const respond = (text, forced) => {
    if (PERSONAL.test(text)) {
      return botSay("For your safety, please don't share ID numbers, card numbers or patient details here. This chat isn't stored, but it isn't the place for sensitive information. What would you like to know about our services?", null, { warn: true }), chips(SUGGESTED.slice(0, 3));
    }
    if (MEDICAL.test(text)) {
      return botSay("I can't give medical advice, doses or treatment guidance. Please speak to your pharmacist or doctor. I can help with questions about RxPulse AI's pharmacy software and services.", null, { warn: true }), chips(["services", "start"]);
    }
    if (!forced && GREETING.test(text) && tokens(text).length <= 2) {
      return botSay("Hello! I can answer questions about RxPulse AI: our pharmacy AI solutions, pricing, data safety and how to get started."), chips(SUGGESTED);
    }
    if (!forced && THANKS.test(text) && tokens(text).length <= 3) {
      return botSay("You're welcome. Anything else I can help with?"), chips(["start", "services"]);
    }
    const hit = forced || best(text);
    if (hit) {
      botSay(hit.a, hit.links);
      return chips(hit.next || SUGGESTED);
    }
    botSay(`I don't have an answer for that yet. A pharmacist can help directly: use the consultation form or email ${EMAIL}. You can also try one of these:`, [["Ask a pharmacist", "contact/"]]);
    chips(SUGGESTED);
  };

  const ask = (text, forced) => {
    text = String(text || "").replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, 300);
    if (!text || busy) return;
    busy = true;
    userSay(text);
    const t = typing();
    setTimeout(() => { t.remove(); respond(text, forced); busy = false; }, reduceMotion ? 50 : 520);
  };

  /* ---------------------------------------------------------------
     5. Open / close, keyboard and focus handling
     --------------------------------------------------------------- */
  let started = false;
  const open = () => {
    teaser.hidden = true;
    root.classList.add("is-open");
    panel.hidden = false;
    launch.setAttribute("aria-expanded", "true");
    if (!started) {
      started = true;
      botSay("Hi, I'm the RxPulse assistant. Ask me about pharmacy AI, expiry control, multi-branch stock, pricing or data safety.");
      chips(SUGGESTED);
    }
    setTimeout(() => input.focus(), 60);
    try { sessionStorage.setItem("rxChatSeen", "1"); } catch (e) { /* storage unavailable: fine */ }
  };
  const shut = () => {
    root.classList.remove("is-open");
    panel.hidden = true;
    launch.setAttribute("aria-expanded", "false");
    launch.focus();
  };
  launch.addEventListener("click", open);
  close.addEventListener("click", shut);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && root.classList.contains("is-open")) shut(); });
  form.addEventListener("submit", (e) => { e.preventDefault(); const v = input.value; input.value = ""; ask(v); });
  teaser.addEventListener("click", open);

  const mount = () => {
    document.body.appendChild(root);
    let seen = false;
    try { seen = sessionStorage.getItem("rxChatSeen") === "1"; } catch (e) { seen = false; }
    if (!seen && window.matchMedia("(min-width: 720px)").matches) {
      setTimeout(() => { if (!root.classList.contains("is-open")) teaser.hidden = false; }, 6000);
      setTimeout(() => { teaser.hidden = true; }, 16000);
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();

  // Exposed for testing only (read-only matcher)
  window.__rxChatMatch = (t) => { const h = best(t); return h ? h.id : null; };
})();
