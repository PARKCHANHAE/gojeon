/* 게임 연출: 효과음(직접 합성, 파일 없음) · 장면 전환 움직임 · 새로 나온 카드 뒤집기 · 숫자 튕김 · 시간 촉박 · 꽃가루 */
(function () {
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let on = true; try { on = localStorage.getItem("gojeon_snd") !== "0"; } catch (e) {}
  let ac = null;
  function ctx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  document.addEventListener("pointerdown", () => { if (on) ctx(); }, { capture: true });

  function tone(f, t, d, type = "triangle", g = 0.12, f2) {
    const a = ctx(); if (!a) return; const T = a.currentTime + t;
    const o = a.createOscillator(), v = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, T); if (f2) o.frequency.exponentialRampToValueAtTime(f2, T + d);
    v.gain.setValueAtTime(0.0001, T); v.gain.exponentialRampToValueAtTime(g, T + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, T + d);
    o.connect(v).connect(a.destination); o.start(T); o.stop(T + d + 0.05);
  }
  function noise(t, d, g = 0.1, f1 = 800, f2 = 3000, q = 0.8) {
    const a = ctx(); if (!a) return; const T = a.currentTime + t;
    const b = a.createBuffer(1, Math.ceil(a.sampleRate * d), a.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = b;
    const fl = a.createBiquadFilter(); fl.type = "bandpass"; fl.Q.value = q; fl.frequency.setValueAtTime(f1, T); fl.frequency.exponentialRampToValueAtTime(f2, T + d);
    const v = a.createGain(); v.gain.setValueAtTime(0.0001, T); v.gain.exponentialRampToValueAtTime(g, T + d * 0.25); v.gain.exponentialRampToValueAtTime(0.0001, T + d);
    s.connect(fl).connect(v).connect(a.destination); s.start(T); s.stop(T + d + 0.05);
  }
  const N = { C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, B5: 987.8, C6: 1046.5, E6: 1318.5, G6: 1568 };
  const SFX = {
    whoosh: () => noise(0, 0.35, 0.07, 500, 2600),
    saw: () => { for (let i = 0; i < 4; i++) noise(i * 0.4, 0.34, 0.08, i % 2 ? 1400 : 900, i % 2 ? 900 : 1500, 1.4); },
    pop: () => tone(620, 0, 0.09, "sine", 0.12, 980),
    flip: () => { noise(0, 0.08, 0.08, 1800, 3500, 1.2); tone(880, 0.03, 0.06, "sine", 0.05); },
    coin: () => { tone(N.B5, 0, 0.07, "square", 0.06); tone(N.E6, 0.07, 0.3, "square", 0.06); },
    jar: () => [N.C6, N.E6, N.G6, N.E6 * 2].forEach((f, i) => tone(f, i * 0.06, 0.25, "triangle", 0.07)),
    good: () => [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone(f, i * 0.08, 0.3, "triangle", 0.1)),
    bad: () => { tone(330, 0, 0.45, "sawtooth", 0.06, 150); tone(220, 0.05, 0.5, "triangle", 0.08, 110); },
    hazard: () => { tone(440, 0, 0.12, "square", 0.05); tone(370, 0.13, 0.25, "square", 0.05); },
    bust: () => { noise(0, 0.9, 0.18, 120, 60, 0.5); tone(300, 0, 0.8, "sawtooth", 0.07, 70); },
    splash: () => { noise(0, 0.7, 0.14, 300, 1200, 0.6); tone(500, 0, 0.5, "sine", 0.05, 120); },
    reveal: () => { tone(N.G5, 0, 0.12, "triangle", 0.09); tone(N.C6, 0.11, 0.35, "triangle", 0.1); },
    drum: () => { for (let i = 0; i < 6; i++) noise(i * 0.09, 0.08, 0.06 + i * 0.012, 150, 90, 0.7); tone(98, 0.55, 0.4, "sine", 0.18, 60); },
    stamp: () => { noise(0, 0.12, 0.16, 180, 90, 0.7); tone(90, 0, 0.18, "sine", 0.2, 55); },
    tick: () => tone(1250, 0, 0.04, "square", 0.04),
    tock: () => tone(1650, 0, 0.09, "square", 0.06),
    fanfare: () => { const m = [[N.G5, 0, 0.14], [N.G5, 0.15, 0.14], [N.G5, 0.3, 0.14], [N.C6, 0.45, 0.7]];
      m.forEach(([f, t, d]) => { tone(f, t, d, "triangle", 0.11); tone(f / 2, t, d, "square", 0.03); }); tone(N.E6, 0.45, 0.7, "triangle", 0.06); },
  };
  function play(n) { if (!on || !n || !SFX[n]) return; try { SFX[n](); } catch (e) {} }

  /* 꽃가루 */
  function confetti(colors) {
    if (reduce) return;
    const c = document.createElement("canvas"); c.className = "confetti"; document.body.appendChild(c);
    const W = (c.width = innerWidth), H = (c.height = innerHeight), g = c.getContext("2d");
    const P = Array.from({ length: 170 }, (_, i) => ({ x: W * (i % 2 ? 0.15 : 0.85), y: H * 0.75, vx: (Math.random() - 0.5) * W * 0.012 + (i % 2 ? 1 : -1) * W * 0.004, vy: -H * (0.018 + Math.random() * 0.014),
      r: 5 + Math.random() * 7, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3, col: colors[i % colors.length] }));
    let t0 = performance.now();
    (function step(t) {
      const k = t - t0; g.clearRect(0, 0, W, H);
      for (const p of P) { p.vy += H * 0.0006; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.col; g.globalAlpha = Math.max(0, 1 - k / 3600); g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); g.restore(); }
      if (k < 3600) requestAnimationFrame(step); else c.remove();
    })(t0);
  }

  /* 화면을 새로 그릴 때마다: 장면이 바뀌었는지, 새로 나온 것이 있는지 비교 */
  function mk(root, key, prev, isHost) {
    const st = { key, ks: new Set(), ns: {} };
    root.querySelectorAll("[data-k]").forEach((el) => st.ks.add(el.dataset.k));
    root.querySelectorAll("[data-n]").forEach((el) => { st.ns[el.dataset.n] = el.textContent; });
    if (!prev) return st;
    const scene = prev.key !== key;
    if (scene && !reduce) { root.classList.remove("enter", "enter2"); void root.offsetWidth; root.classList.add("enter", "enter2"); clearTimeout(root.__ent); clearTimeout(root.__ent2);
      root.__ent = setTimeout(() => root.classList.remove("enter"), 900); root.__ent2 = setTimeout(() => root.classList.remove("enter2"), 5000); }
    let snd = [];
    root.querySelectorAll("[data-k]").forEach((el) => { if (!prev.ks.has(el.dataset.k)) { if (!reduce) el.classList.add("fresh"); if (el.dataset.sfx) snd.push([el.dataset.sfx, +el.dataset.sfxd || 0]); if (el.dataset.fx === "shake" && !reduce) { root.classList.remove("shake"); void root.offsetWidth; root.classList.add("shake"); } } });
    if (scene) root.querySelectorAll("[data-sfx]:not([data-k])").forEach((el) => snd.push([el.dataset.sfx, +el.dataset.sfxd || 0]));
    root.querySelectorAll("[data-n]").forEach((el) => { const o = prev.ns[el.dataset.n]; if (o != null && o !== el.textContent && !reduce) el.classList.add("bump"); });
    if (isHost) {
      if (scene && /^end\b/.test(key)) { const cs = getComputedStyle(document.body); confetti([cs.getPropertyValue("--k").trim() || "#FF7A2F", "#FFC53D", "#3182F6", "#12B76A", "#F0567A", "#7B5CFA"]); snd = [["fanfare", 0]]; }
      if (!snd.length && scene) snd.push(["whoosh", 0]);
      const seen = new Set(); snd.forEach(([n, d]) => { if (d) setTimeout(() => play(n), d * 1000); else if (!seen.has(n)) { seen.add(n); play(n); } });
    } else if (scene && navigator.vibrate) navigator.vibrate(35);
    return st;
  }
  let hostPrev = null, phonePrev = null, lastCount = null, lastCh;
  /* 장면 표지: 고소설 장회 제목처럼 잠깐 띄웠다가 사라짐 (누르면 바로 닫힘) */
  function showChapter(c, gid) {
    let ov = document.getElementById("chapter");
    if (!ov) { ov = document.createElement("div"); ov.id = "chapter"; document.body.appendChild(ov); ov.addEventListener("click", () => ov.classList.remove("on")); }
    const C = window.APP_CH.CH[gid] || {}, e = (x) => String(x || "").replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[m]));
    ov.innerHTML = `<div class="chp"><div class="seal big${(C.seal || "").length === 1 ? " one" : ""}">${(C.seal || "").split("").join("<br>")}</div><div class="chsup">${e(c.sup)}</div><div class="chtitle">${e(c.title)}</div>
      ${c.quote ? `<div class="chquote">「${e(c.quote)}」<small>${e(c.from)}</small></div>` : ""}${c.note ? `<div class="chnote">${e(c.note)}</div>` : ""}</div>`;
    ov.classList.remove("on"); void ov.offsetWidth; ov.classList.add("on");
    setTimeout(() => play("stamp"), 350);
    clearTimeout(ov.__t); ov.__t = setTimeout(() => ov.classList.remove("on"), c.key === "end" || /^e\d/.test(c.key) ? 3400 : 3000);
  }
  const FX = {
    get on() { return on; },
    label() { return on ? "🔊 효과음" : "🔇 효과음"; },
    toggle() { on = !on; try { localStorage.setItem("gojeon_snd", on ? "1" : "0"); } catch (e) {} if (on) { ctx(); play("pop"); } document.querySelectorAll("[data-snd]").forEach((b) => (b.textContent = FX.label())); },
    play, showChapter: (c, g) => showChapter(c, g),
    afterHost(G, st, root, gid) {
      const ch = window.APP_CH && APP_CH.chapter(gid, st);
      if (ch && ch.key !== lastCh && lastCh !== undefined) showChapter(ch, gid);
      if (ch) lastCh = ch.key; else if (lastCh === undefined) lastCh = null;
      const key = G.sceneKey ? G.sceneKey(st) : [st.phase, st.step, st.year, st.leg, st.day, st.round].filter((x) => x != null).join(" ");
      hostPrev = mk(root, key, hostPrev, true);
      const n = Object.values(st.players || {}).filter((p) => p.name).length;
      if (st.phase === "lobby" && lastCount != null && n > lastCount) play("pop");
      lastCount = n;
    },
    afterPhone(v, root) {
      const key = [v.game, v.s, v.phase, v.step, v.year, v.leg, v.day, v.round].filter((x) => x != null).join(" ");
      phonePrev = mk(root, key, phonePrev, false);
    },
  };
  document.addEventListener("click", (e) => { if (e.target.closest("[data-snd]")) FX.toggle(); });
  /* 남은 시간 10초부터 빨갛게, 5초부터 째깍 */
  /* 남은 시간이 짧아지면 빨갛게 두근, 마지막 몇 초는 째깍 — 짧은 타이머(박타기 10초 등)는 마지막 3초만 */
  let lastSec = {}, total = {};
  setInterval(() => {
    document.querySelectorAll(".timer[data-deadline]").forEach((el) => {
      const d = el.dataset.deadline, ms = Number(d) - Date.now(), s = Math.ceil(ms / 1000);
      if (!(d in total)) total[d] = s;
      const hurry = total[d] >= 30 ? 10 : 3, tick = Math.min(5, hurry);
      el.classList.toggle("hurry", ms > 0 && s <= hurry);
      if (document.querySelector(".host") && ms > 0 && s <= tick && lastSec[d] !== s) { lastSec[d] = s; play(s <= 1 ? "tock" : "tick"); }
    });
  }, 200);
  window.APP_FX = FX;
})();
