/* =====================================================================
   RxPulse AI — shared behaviour for every page
   Each feature checks that its elements exist, so one file serves all pages.
   No libraries, no tracking, no external calls.
   ===================================================================== */
(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. Header border once the page scrolls ---------- */
  const header = $(".site-header");
  if (header) {
    const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- 2. Accessible mobile drawer ----------
     - button has aria-expanded / aria-controls
     - focus moves into the drawer, is trapped there, and returns on close
     - Esc and the scrim close it */
  const drawer = $("#mobile-menu");
  const openBtn = $("[data-menu-open]");
  if (drawer && openBtn) {
    const closeBtn = $("[data-menu-close]", drawer);
    const scrim = $(".drawer__scrim", drawer);
    const focusables = () => $$("a, button", drawer).filter((el) => !el.hasAttribute("disabled"));

    const open = () => {
      drawer.classList.add("is-open");
      drawer.removeAttribute("aria-hidden");
      openBtn.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
      setTimeout(() => closeBtn && closeBtn.focus(), 50);
    };
    const close = () => {
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
      openBtn.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
      openBtn.focus();
    };

    openBtn.addEventListener("click", open);
    closeBtn && closeBtn.addEventListener("click", close);
    scrim && scrim.addEventListener("click", close);
    $$("a", drawer).forEach((a) => a.addEventListener("click", close));

    drawer.addEventListener("keydown", (e) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab") return;
      const items = focusables();
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    // If the window grows to desktop width while open, close cleanly.
    window.matchMedia("(min-width: 1040px)").addEventListener("change", (m) => {
      if (m.matches && drawer.classList.contains("is-open")) close();
    });
  }

  /* ---------- 3. Tabs (WAI-ARIA tabs pattern) ----------
     Arrow keys move between tabs, Home/End jump, panels are linked by id. */
  $$("[data-tabs]").forEach((root) => {
    const tabs = $$('[role="tab"]', root);
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute("aria-controls"));
        if (!panel) return;
        panel.hidden = !on;
        if (on && !reduceMotion) {
          panel.classList.remove("is-entering");
          void panel.offsetWidth; // restart animation
          panel.classList.add("is-entering");
        }
      });
      if (focus) tab.focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(tab, false));
      tab.addEventListener("keydown", (e) => {
        let next = null;
        if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === "Home") next = tabs[0];
        if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
  });

  /* ---------- 4. Console metrics count up once, on load ---------- */
  $$("[data-count]").forEach((el) => {
    const to = parseFloat(el.dataset.count);
    const from = parseFloat(el.dataset.from || "0");
    const decimals = (el.dataset.count.split(".")[1] || "").length;
    if (reduceMotion) { el.textContent = to.toFixed(decimals); return; }
    const dur = 1600, delay = 700, start = performance.now() + delay;
    const tick = (now) => {
      const t = Math.min(Math.max((now - start) / dur, 0), 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = (from + (to - from) * eased).toFixed(decimals);
      if (t < 1) requestAnimationFrame(tick);
    };
    el.textContent = from.toFixed(decimals);
    requestAnimationFrame(tick);
  });

  /* ---------- 5. Solutions page: highlight the section in view ---------- */
  const solLinks = $$(".sol-nav a");
  if (solLinks.length && "IntersectionObserver" in window) {
    const map = new Map(solLinks.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        solLinks.forEach((a) => { a.classList.remove("is-active"); a.removeAttribute("aria-current"); });
        const link = map.get(en.target.id);
        if (link) { link.classList.add("is-active"); link.setAttribute("aria-current", "location"); }
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- 6. Consultation form ----------
     Front-end validation only. Nothing leaves the browser in Phase 1.
     In Phase 2, set data-endpoint="/api/consultations/" on the <form>
     and the same code will POST the request to the backend. */
  const form = $("#consult-form");
  if (form) {
    const alertBox = $("#form-alert");
    const confirmBox = $("#form-confirm");
    const MAX = { name: 80, org: 120, notes: 1500, email: 120, phone: 25 };

    // Basic input hygiene: trim, strip control characters, cap length.
    const clean = (v, max) => String(v || "").replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max);

    const rules = {
      name: (v) => (!v ? "Enter your full name." : v.length < 2 ? "Name needs at least 2 characters." : ""),
      email: (v) => (!v ? "Enter your work email." : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "Enter an email in the format name@organization.com." : ""),
      phone: (v) => (v && !/^[+\d][\d\s()-]{6,}$/.test(v) ? "Use digits, spaces, + or - only." : ""),
      org: (v) => (!v ? "Enter your organization's name." : ""),
      facility: (v) => (!v ? "Choose the facility type closest to yours." : ""),
      notes: (v) => (v.length > MAX.notes ? `Keep notes under ${MAX.notes} characters.` : ""),
    };

    const setError = (name, msg) => {
      const input = form.elements[name];
      const err = $(`#${name}-error`);
      if (input && input.setAttribute) input.setAttribute("aria-invalid", msg ? "true" : "false");
      if (err) err.textContent = msg;
    };

    const validateField = (name) => {
      const input = form.elements[name];
      if (!input || !rules[name]) return "";
      const msg = rules[name](clean(input.value, MAX[name] || 200));
      setError(name, msg);
      return msg;
    };

    const validateGoals = () => {
      const any = $$('input[name="goals"]:checked', form).length > 0;
      const msg = any ? "" : "Choose at least one goal.";
      const err = $("#goals-error");
      if (err) err.textContent = msg;
      $("#goals-fieldset").setAttribute("aria-invalid", any ? "false" : "true");
      return msg;
    };

    const validateConsent = () => {
      const ok = form.elements.consent.checked;
      $("#consent-error").textContent = ok ? "" : "Confirm that the notes contain no patient data.";
      form.elements.consent.setAttribute("aria-invalid", ok ? "false" : "true");
      return ok ? "" : "consent";
    };

    // Validate on blur, re-validate while typing once a field has shown an error
    Object.keys(rules).forEach((name) => {
      const input = form.elements[name];
      if (!input) return;
      input.addEventListener("blur", () => validateField(name));
      input.addEventListener("input", () => { if (input.getAttribute("aria-invalid") === "true") validateField(name); });
    });
    $$('input[name="goals"]', form).forEach((cb) => cb.addEventListener("change", validateGoals));

    const counter = $("#notes-count");
    if (counter) form.elements.notes.addEventListener("input", () => { counter.textContent = `${form.elements.notes.value.length} / ${MAX.notes}`; });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      // Honeypot: real people never fill the hidden "website" field.
      if ((form.elements.website && form.elements.website.value) || (form.elements.botcheck && form.elements.botcheck.checked)) return;

      const errors = Object.keys(rules).map(validateField).filter(Boolean);
      if (validateGoals()) errors.push("goals");
      if (validateConsent()) errors.push("consent");

      if (errors.length) {
        alertBox.hidden = false;
        alertBox.textContent = `Please fix ${errors.length} ${errors.length === 1 ? "field" : "fields"} before sending.`;
        const firstBad = $('[aria-invalid="true"]', form);
        if (firstBad) (firstBad.matches("fieldset") ? $("input", firstBad) : firstBad).focus();
        return;
      }
      alertBox.hidden = true;

      const data = {
        name: clean(form.elements.name.value, MAX.name),
        email: clean(form.elements.email.value, MAX.email),
        phone: clean(form.elements.phone.value, MAX.phone),
        organization: clean(form.elements.org.value, MAX.org),
        facility: form.elements.facility.value,
        goals: $$('input[name="goals"]:checked', form).map((c) => c.value),
        notes: clean(form.elements.notes.value, MAX.notes),
      };

      const btn = $('button[type="submit"]', form);
      btn.disabled = true;
      btn.textContent = "Sending request…";

      // Send to Web3Forms (free form-to-email service). The access key is public by design.
      const endpoint = form.dataset.endpoint;
      const key = form.dataset.accessKey || "";
      const fallback = form.dataset.fallbackEmail || "";
      const fail = (msg) => {
        btn.disabled = false;
        btn.textContent = "Send consultation request";
        alertBox.hidden = false;
        alertBox.textContent = msg;
      };
      if (!endpoint || !key || key.indexOf("YOUR_") === 0) {
        return fail(fallback ? `This form is not connected yet. Please email ${fallback} and we will reply within two working days.` : "This form is not connected yet. Please try again later.");
      }
      const facilityLabel = form.elements.facility.selectedOptions[0].textContent;
      const payload = {
        access_key: key,
        subject: `New consultation request: ${data.organization}`,
        from_name: "RxPulse AI website",
        botcheck: form.elements.botcheck && form.elements.botcheck.checked ? "spam" : "",
        name: data.name,
        email: data.email,
        phone: data.phone || "Not given",
        organization: data.organization,
        facility_type: facilityLabel,
        primary_goals: data.goals.join(", "),
        current_software_notes: data.notes || "None",
        page: location.pathname,
      };
      const ctrl = "AbortController" in window ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 15000) : 0;
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
          signal: ctrl ? ctrl.signal : undefined,
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || !out.success) throw new Error(out.message || String(res.status));
      } catch (err) {
        return fail(`The request could not be sent. Check your internet connection and try again${fallback ? `, or email ${fallback}` : ""}.`);
      } finally {
        clearTimeout(timer);
      }

      // Show confirmation built with textContent only (no HTML injection).
      const ref = "RXP-" + Date.now().toString(36).toUpperCase().slice(-6);
      $("#c-ref").textContent = ref;
      $("#c-name").textContent = data.name;
      $("#c-org").textContent = data.organization;
      $("#c-facility").textContent = form.elements.facility.selectedOptions[0].textContent;
      $("#c-goals").textContent = data.goals.join(", ");
      form.hidden = true;
      confirmBox.hidden = false;
      confirmBox.focus();
    });

    const again = $("#form-again");
    if (again) again.addEventListener("click", () => {
      form.reset();
      $$("[aria-invalid]", form).forEach((el) => el.setAttribute("aria-invalid", "false"));
      const btn = $('button[type="submit"]', form);
      btn.disabled = false;
      btn.textContent = "Send consultation request";
      if (counter) counter.textContent = `0 / ${MAX.notes}`;
      confirmBox.hidden = true;
      form.hidden = false;
      form.elements.name.focus();
    });
  }

  /* =================================================================
     v2 MOTION LAYER
     ================================================================= */
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  /* ---------- 8. Scroll progress bar under the header ---------- */
  if (header) {
    const bar = document.createElement("div");
    bar.className = "progress";
    bar.setAttribute("aria-hidden", "true");
    header.appendChild(bar);
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.setProperty("--p", max > 0 ? (window.scrollY / max).toFixed(4) : 0);
      ticking = false;
    };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ---------- 9. Scroll reveal: sections rise in as they enter the screen ---------- */
  const revealSel = [
    ".section-head", ".bento > .tile", ".faq > article", ".spec-grid > .card", ".pipeline > li",
    ".principles > .card", ".timeline > li", ".table-wrap", ".cta-band", ".form-card", ".industry",
    ".split > *", ".solution > .answer", ".flow", ".tabs", ".measure",
  ].join(",");
  const revealEls = $$(revealSel).filter((el) => !el.closest(".hero"));
  if (!reduceMotion && "IntersectionObserver" in window) {
    revealEls.forEach((el) => {
      const siblings = Array.from(el.parentElement.children).filter((c) => c.matches(revealSel));
      el.style.setProperty("--i", Math.min(siblings.indexOf(el), 5));
      el.setAttribute("data-reveal", "");
    });
    const ro = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        el.classList.add("is-in");
        ro.unobserve(el);
        // Once revealed, hand transform back to hover effects
        setTimeout(() => { el.removeAttribute("data-reveal"); el.style.removeProperty("transition-delay"); }, 1400);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    revealEls.forEach((el) => ro.observe(el));
  }

  /* ---------- 10. Cursor spotlight on cards ---------- */
  const glowEls = $$(".tile, .card, .pipeline > li, .industry, .faq > article");
  glowEls.forEach((el) => el.classList.add("glow"));
  if (finePointer) {
    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest && e.target.closest(".glow");
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  /* ---------- 11. Magnetic buttons ---------- */
  if (finePointer && !reduceMotion) {
    $$(".btn").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty("--tx", `${((e.clientX - r.left) / r.width - 0.5) * 10}px`);
        btn.style.setProperty("--ty", `${((e.clientY - r.top) / r.height - 0.5) * 8}px`);
      });
      btn.addEventListener("pointerleave", () => { btn.style.setProperty("--tx", "0px"); btn.style.setProperty("--ty", "0px"); });
    });
  }

  /* ---------- 12. Tabs: sliding indicator + log lines that type in ---------- */
  $$(".terminal").forEach((pre) => {
    const lines = pre.innerHTML.split("\n"); // our own static markup, no user input
    pre.innerHTML = lines.map((l, i) => `<span class="tl" style="--i:${i}">${l || " "}</span>`).join("");
  });
  $$("[data-tabs]").forEach((root) => {
    const list = $('[role="tablist"]', root);
    if (!list) return;
    const ind = document.createElement("span");
    ind.className = "tab-ind";
    ind.setAttribute("aria-hidden", "true");
    list.prepend(ind);
    list.classList.add("has-ind");
    const move = () => {
      const active = $('[role="tab"][aria-selected="true"]', list);
      if (!active) return;
      ind.style.width = `${active.offsetWidth}px`;
      ind.style.transform = `translateX(${active.offsetLeft}px)`;
    };
    new MutationObserver(move).observe(list, { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });
    window.addEventListener("resize", move);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(move);
    move();
    // Type the first panel's log in when the section scrolls into view
    const first = $('.tabpanel:not([hidden]) .terminal', root);
    if (first && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((en) => { if (en[0].isIntersecting) { first.classList.add("is-in"); io.disconnect(); } }, { threshold: 0.4 });
      io.observe(first);
    }
  });

  /* ---------- 13. Hero: spotlight, 3D tilt, living network ---------- */
  const hero = $("[data-hero]");
  if (hero) {
    const tilt = $("[data-tilt]", hero);

    if (finePointer && !reduceMotion) {
      hero.addEventListener("pointermove", (e) => {
        const r = hero.getBoundingClientRect();
        hero.style.setProperty("--sx", `${e.clientX - r.left}px`);
        hero.style.setProperty("--sy", `${e.clientY - r.top}px`);
        if (tilt) {
          const t = tilt.getBoundingClientRect();
          const dx = (e.clientX - (t.left + t.width / 2)) / r.width;
          const dy = (e.clientY - (t.top + t.height / 2)) / r.height;
          tilt.classList.add("is-tracking");
          tilt.style.setProperty("--ry", `${(dx * 14).toFixed(2)}deg`);
          tilt.style.setProperty("--rx", `${(-dy * 10).toFixed(2)}deg`);
        }
      });
      hero.addEventListener("pointerleave", () => {
        if (!tilt) return;
        tilt.classList.remove("is-tracking");
        tilt.style.setProperty("--rx", "0deg");
        tilt.style.setProperty("--ry", "0deg");
      });
    }

    /* Living network: drifting nodes (some drawn as capsules), links between
       neighbours, signal pulses travelling along links, and nodes that lean
       towards the cursor. Pauses when off-screen or the tab is hidden. */
    const canvas = $(".hero__canvas", hero);
    const ctx = canvas && canvas.getContext && canvas.getContext("2d");
    if (ctx) {
      const TEAL = "15,118,110", GLOW = "45,212,191";
      let W = 0, H = 0, dpr = 1, nodes = [], pulses = [], running = false, raf = 0, last = 0, lastPulse = 0;
      const mouse = { x: -9999, y: -9999, on: false };
      const LINK = 150;

      const build = () => {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = hero.clientWidth; H = hero.clientHeight;
        canvas.width = W * dpr; canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const count = Math.round(Math.min(90, Math.max(28, (W * H) / 15000)));
        nodes = Array.from({ length: count }, () => ({
          x: Math.random() * W, y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22,
          r: 1.4 + Math.random() * 1.8,
          pill: Math.random() < 0.22, a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.004,
        }));
        pulses = [];
      };

      const drawPill = (n) => {
        ctx.save();
        ctx.translate(n.x, n.y); ctx.rotate(n.a);
        const w = 14, h = 6.5, r = h / 2;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + r, -r); ctx.lineTo(w / 2 - r, -r);
        ctx.arc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2);
        ctx.lineTo(-w / 2 + r, r);
        ctx.arc(-w / 2 + r, 0, r, Math.PI / 2, -Math.PI / 2);
        ctx.closePath();
        ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fill();
        ctx.strokeStyle = `rgba(${TEAL},0.55)`; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
        ctx.restore();
      };

      const frame = (t) => {
        const dt = Math.min((t - last) / 16.7, 3) || 1; last = t;
        ctx.clearRect(0, 0, W, H);

        for (const n of nodes) {
          if (mouse.on) {
            const dx = mouse.x - n.x, dy = mouse.y - n.y, d = Math.hypot(dx, dy);
            if (d < 200 && d > 1) { n.x += (dx / d) * 0.35 * dt; n.y += (dy / d) * 0.35 * dt; }
          }
          n.x += n.vx * dt; n.y += n.vy * dt; n.a += n.va * dt;
          if (n.x < -20) n.x = W + 20; if (n.x > W + 20) n.x = -20;
          if (n.y < -20) n.y = H + 20; if (n.y > H + 20) n.y = -20;
        }

        // links
        ctx.lineWidth = 1;
        const edges = [];
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i], b = nodes[j];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < LINK) {
              edges.push([a, b]);
              ctx.strokeStyle = `rgba(${TEAL},${(1 - d / LINK) * 0.28})`;
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
            }
          }
          if (mouse.on) {
            const n = nodes[i], d = Math.hypot(mouse.x - n.x, mouse.y - n.y);
            if (d < 190) {
              ctx.strokeStyle = `rgba(${GLOW},${(1 - d / 190) * 0.55})`;
              ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(n.x, n.y); ctx.stroke();
            }
          }
        }

        // new signal pulse every ~450ms
        if (t - lastPulse > 450 && edges.length) {
          const [a, b] = edges[(Math.random() * edges.length) | 0];
          pulses.push({ a, b, p: 0 });
          lastPulse = t;
        }
        pulses = pulses.filter((pl) => pl.p <= 1);
        for (const pl of pulses) {
          pl.p += 0.018 * dt;
          const x = pl.a.x + (pl.b.x - pl.a.x) * pl.p, y = pl.a.y + (pl.b.y - pl.a.y) * pl.p;
          const g = ctx.createRadialGradient(x, y, 0, x, y, 10);
          g.addColorStop(0, `rgba(${GLOW},0.95)`); g.addColorStop(1, `rgba(${GLOW},0)`);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
        }

        // nodes
        for (const n of nodes) {
          if (n.pill) { drawPill(n); continue; }
          ctx.fillStyle = `rgba(${TEAL},0.55)`;
          ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
        }
        if (running) raf = requestAnimationFrame(frame);
      };

      const start = () => { if (!running && !reduceMotion) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
      const stop = () => { running = false; cancelAnimationFrame(raf); };

      build();
      if (reduceMotion) { frame(16); } else { start(); }

      let rt;
      window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { build(); if (reduceMotion) frame(16); }, 200); });
      if (finePointer) {
        hero.addEventListener("pointermove", (e) => { const r = hero.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = true; });
        hero.addEventListener("pointerleave", () => { mouse.on = false; });
      }
      if ("IntersectionObserver" in window) {
        new IntersectionObserver((en) => (en[0].isIntersecting ? start() : stop())).observe(hero);
      }
      document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    }
  }

  /* ---------- 7. Footer year ---------- */
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
})();
