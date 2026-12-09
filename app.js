(() => {
  const C = window.CONFIG;
  const $ = (s) => document.querySelector(s);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- переходы между сценами ----------
  function go(id) {
    document.querySelectorAll(".scene").forEach((s) => s.classList.remove("is-active"));
    const next = document.getElementById(id);
    next.classList.add("is-active");
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    if (id === "s-quiz") renderQuestion();
    const focusable = next.querySelector("button, a");
    if (focusable) focusable.focus({ preventScroll: true });
  }
  document.querySelectorAll("[data-go]").forEach((b) =>
    b.addEventListener("click", () => go(b.dataset.go))
  );

  // ---------- тексты из config.texts ----------
  const T = C.texts || {};
  const fill = (str) => String(str).replaceAll("{her}", C.her).replaceAll("{him}", C.him);
  document.querySelectorAll("[data-t]").forEach((el) => {
    const v = T[el.dataset.t];
    if (v) el.textContent = fill(v);
    else if (el.classList.contains("q-sub")) el.hidden = true;
  });

  // ---------- 1. конверт ----------
  document.title = `${C.her}, тебе письмо 💌`;
  $("#env-title").textContent = `${C.her}, тебе письмо`;
  const env = $("#envelope");
  env.addEventListener("click", () => {
    if (env.classList.contains("open")) return;
    env.classList.add("open");
    setTimeout(() => go("s-letter"), reduceMotion ? 0 : 1300);
  });

  // ---------- 2. письмо ----------
  $("#letter-hi").textContent = `${C.her},`;
  $("#letter-body").innerHTML = "";
  C.letter.forEach((t) => {
    const p = document.createElement("p");
    p.textContent = t;
    $("#letter-body").appendChild(p);
  });
  $("#letter-sign").textContent = fill(T.sign || "твой {him}");
  if (C.together_since) {
    const start = new Date(C.together_since + "T00:00:00");
    const days = Math.floor((Date.now() - start) / 86400000);
    if (days > 0) {
      $("#days").hidden = false;
      $("#days").textContent = `Мы вместе уже ${days} ${plural(days, "день", "дня", "дней")} 🤍`;
    }
  }

  // ---------- 3. викторина ----------
  let qi = 0;
  const progress = $("#progress");
  C.quiz.forEach(() => {
    const s = document.createElement("span");
    s.textContent = "❤️";
    progress.appendChild(s);
  });

  function renderQuestion() {
    const item = C.quiz[qi];
    $("#q-count").textContent = `Вопрос ${qi + 1} из ${C.quiz.length}`;
    $("#q-text").textContent = item.q;
    const fb = $("#q-feedback");
    fb.textContent = "";
    fb.className = "feedback";
    const box = $("#q-options");
    box.innerHTML = "";
    item.options.forEach((opt, i) => {
      const b = document.createElement("button");
      b.className = "option";
      b.textContent = opt;
      b.addEventListener("click", () => answer(b, i));
      box.appendChild(b);
    });
    const card = $("#quiz-card");
    card.style.animation = "none";
    card.offsetHeight;
    card.style.animation = "";
  }

  function answer(btn, i) {
    const item = C.quiz[qi];
    const fb = $("#q-feedback");
    if (i === item.answer) {
      btn.classList.add("right");
      document.querySelectorAll(".option").forEach((o) => (o.disabled = true));
      fb.textContent = item.right || "Правильно!";
      fb.className = "feedback good";
      progress.children[qi].classList.add("done");
      burst(btn, 14);
      setTimeout(() => {
        qi++;
        if (qi < C.quiz.length) renderQuestion();
        else go("s-photos");
      }, 1300);
    } else {
      btn.classList.remove("wrong");
      btn.offsetWidth;
      btn.classList.add("wrong");
      fb.textContent = C.wrong[Math.floor(Math.random() * C.wrong.length)];
      fb.className = "feedback bad";
      if (navigator.vibrate) navigator.vibrate(60);
    }
  }

  // ---------- 4. стопка фото ----------
  const stack = $("#stack");
  const tilts = [-4, 3, -2, 5, -5, 2];
  const cards = C.photos.map((p, i) => {
    const f = document.createElement("figure");
    f.className = "polaroid" + (p.wide ? " wide" : "");
    f.innerHTML = `<img alt="" /><figcaption></figcaption>`;
    f.querySelector("img").src = p.src;
    f.querySelector("img").alt = p.caption || "Наше фото";
    f.querySelector("figcaption").textContent = p.caption || "";
    if (p.pos) f.querySelector("img").style.objectPosition = p.pos;
    f.dataset.tilt = tilts[i % tilts.length];
    stack.appendChild(f);
    return f;
  });
  let order = cards.slice(); // order[0] — верхняя
  function layout() {
    order.forEach((c, i) => {
      c.style.zIndex = order.length - i;
      c.style.transform = `rotate(${c.dataset.tilt}deg) translateY(${Math.min(i, 3) * 4}px)`;
      c.style.visibility = i < 4 ? "" : "hidden";
    });
    const n = cards.indexOf(order[0]) + 1;
    $("#stack-count").textContent = `Фото ${n} из ${cards.length}. Нажми, чтобы листать`;
  }
  layout();
  let flying = false;
  function nextPhoto() {
    if (flying) return;
    flying = true;
    const top = order[0];
    top.classList.add("fly");
    setTimeout(() => {
      order.push(order.shift());
      top.classList.remove("fly");
      layout();
      flying = false;
    }, reduceMotion ? 0 : 420);
  }
  stack.addEventListener("click", nextPhoto);

  // ---------- 5. главный вопрос ----------
  $("#q-photo").src = C.question_photo;
  $("#big-q").textContent = `${C.her}, ${lowerFirst(C.question)}`;
  const yes = $("#btn-yes");
  const no = $("#btn-no");
  let tries = 0;

  // «Нет» нельзя нажать: на любое касание/наведение/клик кнопка убегает.
  let lastDodge = 0;
  function dodge(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const now = Date.now();
    if (now - lastDodge < 200) return; // одно касание = один прыжок
    lastDodge = now;
    tries++;
    yes.style.transform = `scale(${Math.min(1 + tries * 0.12, 1.9)})`;
    no.textContent = C.no_texts[tries % C.no_texts.length];
    placeNo();
    if (navigator.vibrate) navigator.vibrate(25);
  }
  function placeNo() {
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    // переносим в body: у сцены есть transform, и fixed внутри неё считается от сцены, а не от экрана
    if (no.parentElement !== document.body) document.body.appendChild(no);
    no.classList.add("loose");
    const r = no.getBoundingClientRect();
    const yesR = yes.getBoundingClientRect();
    const pad = 16, top = 40;
    const maxX = Math.max(pad, vw - r.width - pad);
    const maxY = Math.max(top, vh - r.height - pad);
    let x, y, n = 0;
    do {
      x = pad + Math.random() * (maxX - pad);
      y = top + Math.random() * (maxY - top);
      n++;
    } while (
      n < 40 &&
      ((x < yesR.right + 16 && x + r.width > yesR.left - 16 &&
        y < yesR.bottom + 16 && y + r.height > yesR.top - 16) ||
       Math.hypot(x - r.left, y - r.top) < 120)
    );
    no.style.left = x + "px";
    no.style.top = y + "px";
  }
  addEventListener("resize", () => { if (no.classList.contains("loose")) placeNo(); });
  no.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") dodge(); });
  no.addEventListener("pointerdown", dodge);
  no.addEventListener("touchstart", dodge, { passive: false });
  no.addEventListener("click", dodge);
  no.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") dodge(e); });
  yes.addEventListener("click", sayYes);

  function sayYes() {
    no.classList.remove("loose");
    no.style.left = no.style.top = "";
    $("#answer-zone").appendChild(no);
    rain();
    setTimeout(() => go("s-choose"), reduceMotion ? 0 : 700);
  }

  // ---------- 6. выбор занятия ----------
  const chosen = new Set();
  let nagIndex = 0;
  C.activities.forEach((a) => {
    const b = document.createElement("button");
    b.className = "chip";
    b.setAttribute("aria-pressed", "false");
    b.innerHTML = `<span class="e" aria-hidden="true"></span><span class="l"></span>`;
    b.querySelector(".e").textContent = a.emoji;
    b.querySelector(".l").textContent = a.label;
    if (a.required) {
      chosen.add(a.label);
      b.setAttribute("aria-pressed", "true");
    }
    b.addEventListener("click", () => {
      if (a.required) {
        const nags = a.required_texts || ["Этот пункт обязательный 😏"];
        const fb = $("#act-feedback");
        fb.textContent = nags[nagIndex++ % nags.length];
        b.classList.remove("nope"); b.offsetWidth; b.classList.add("nope");
        burst(b, 6);
        return;
      }
      const on = !chosen.has(a.label);
      on ? chosen.add(a.label) : chosen.delete(a.label);
      b.setAttribute("aria-pressed", String(on));
      if (on) burst(b, 6);
      $("#to-ticket").disabled = chosen.size === 0;
    });
    $("#activities").appendChild(b);
  });
  $("#to-ticket").disabled = chosen.size === 0;
  $("#to-ticket").addEventListener("click", () => {
    fillTicket();
    go("s-ticket");
    rain();
  });

  // ---------- 7. билет ----------
  function fillTicket() {
    const what = [...chosen].join(", ");
    $("#t-names").textContent = `${C.her} + ${C.him}`;
    $("#t-day").textContent = C.date.day;
    $("#t-time").textContent = C.date.time;
    $("#t-what").textContent = what;
    $("#t-note").textContent = C.date.note;
    if (C.date.iso) {
      const left = Math.ceil((new Date(C.date.iso + "T00:00:00") - new Date().setHours(0, 0, 0, 0)) / 86400000);
      const cd = $("#t-countdown");
      if (left > 0) cd.textContent = `До свидания ${plural(left, "остался", "осталось", "осталось")} ${left} ${plural(left, "день", "дня", "дней")}`;
      else if (left === 0) cd.textContent = "Свидание уже сегодня!";
      cd.hidden = left < 0;
    }
    if (C.date.dress) $("#t-dress").textContent = C.date.dress;
    else $("#t-dress-row").hidden = true;
    const msg = fill(T.send_message || "Да! Я пойду с тобой на свидание 🤍") +
      `\n${C.date.day}, ${C.date.time}\nХочу: ${what}`;
    const t = encodeURIComponent(msg);
    let href;
    if (C.whatsapp) href = `https://wa.me/${C.whatsapp}?text=${t}`;
    else if (C.telegram) href = `https://t.me/${C.telegram}`;
    else href = `https://wa.me/?text=${t}`;
    $("#send").href = href;
    if (C.telegram && !C.whatsapp) {
      $("#send").addEventListener("click", () => navigator.clipboard?.writeText(msg).catch(() => {}));
    }
  }

  // ---------- сердечки ----------
  const cv = $("#confetti");
  const ctx = cv.getContext("2d");
  let parts = [];
  let running = false;
  function resize() {
    const d = devicePixelRatio || 1;
    cv.width = innerWidth * d;
    cv.height = innerHeight * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  addEventListener("resize", resize);
  resize();
  const glyphs = ["❤", "♥", "❤", "✿"];
  const colors = ["#d7263d", "#ff7a93", "#ffd86b", "#1f8a55", "#ff4f6d"];
  function spawn(x, y, vx, vy) {
    parts.push({
      x, y, vx, vy,
      g: glyphs[(Math.random() * glyphs.length) | 0],
      c: colors[(Math.random() * colors.length) | 0],
      s: 14 + Math.random() * 18,
      r: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 0.2,
      life: 1,
    });
  }
  function burst(el, n) {
    if (reduceMotion) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 4;
      spawn(r.left + r.width / 2, r.top + r.height / 2, Math.cos(a) * sp, Math.sin(a) * sp - 2);
    }
    loop();
  }
  function rain() {
    if (reduceMotion) return;
    for (let i = 0; i < 90; i++) {
      spawn(Math.random() * innerWidth, -20 - Math.random() * innerHeight * 0.6,
        (Math.random() - 0.5) * 2, 2 + Math.random() * 3);
    }
    loop();
  }
  function loop() {
    if (running) return;
    running = true;
    const tick = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.r += p.vr;
        if (p.y > innerHeight * 0.85) p.life -= 0.03;
        ctx.save();
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.font = `${p.s}px serif`;
        ctx.fillText(p.g, -p.s / 2, p.s / 2);
        ctx.restore();
      });
      parts = parts.filter((p) => p.life > 0 && p.y < innerHeight + 40);
      if (parts.length) requestAnimationFrame(tick);
      else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
    };
    requestAnimationFrame(tick);
  }

  // ---------- helpers ----------
  function plural(n, one, few, many) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  }
  function lowerFirst(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
})();
