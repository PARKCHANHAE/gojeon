/* 공통 틀: 선생님 화면 부팅, 학생 폰 부팅, 도우미 */
(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a, rnd = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function qrSvg(text, cell = 8) {
    const q = qrcode(0, "M"); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
  }
  function joinUrl(code) {
    const base = location.href.replace(/[^/]*$/, "");
    const ps = NET.params.get("ps");
    return base + "play.html?room=" + code + (ps ? "&ps=" + encodeURIComponent(ps) : "");
  }
  // 받침에 따라 조사 고르기: josa("가을", "은", "는") → "은"
  function josa(w, a, b) { const c = String(w || "").charCodeAt(String(w || "").length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b; }
  function fmtTime(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

  /* 이름(닉네임) 다루기: 공백 정리, 8글자, 같은 이름은 뒤에 숫자 */
  function cleanName(s) { return String(s || "").replace(/[<>&"'`]/g, "").replace(/\s+/g, " ").trim().slice(0, 8); }
  function uniqName(players, tok, name) {
    const taken = new Set(Object.entries(players).filter(([t]) => t !== tok).map(([, p]) => p.name));
    let n = name, k = 2; while (taken.has(n)) n = name.slice(0, 7) + k++; return n;
  }
  /* 입장 공통 처리 — 반환: "kicked"(무시), 또는 player 객체 */
  function hello(st, tok, m, make) {
    st.kicked = st.kicked || {};
    if (st.kicked[tok]) return "kicked";
    const name = cleanName(m.name);
    let p = st.players[tok];
    if (!p) { p = st.players[tok] = make(); p.name = ""; }
    if (name && (p.needName || !p.name)) { p.name = uniqName(st.players, tok, name); p.needName = false; }
    return p;
  }
  /* 선생님 대기실: 이름 다시 쓰게 하기 / 내보내기 */
  function lobbyAct(st, act, d) {
    st.kicked = st.kicked || {};
    const p = st.players[d.tok];
    if (act === "rename" && p) { p.needName = true; p.renameId = (p.renameId || 0) + 1; p.name = ""; return true; }
    if (act === "kick" && p) { delete st.players[d.tok]; st.kicked[d.tok] = 1; return true; }
    return false;
  }
  function rejoin(st, tok, m, make) {
    st.kicked = st.kicked || {};
    if (m.t !== "rejoin" || !st.kicked[tok]) return false;
    delete st.kicked[tok];
    if (st.phase !== "lobby") return false;
    const p = st.players[tok] = make(); p.name = ""; p.needName = true; p.renameId = Date.now() % 100000; return true;
  }
  /* 이름표(대기실용: 연필=다시 쓰게, ✕=내보내기) */
  function nameChip(tok, name, online, editable) {
    return `<span class="chip ${online ? "" : "off"}">${name ? esc(name) : '<i class="muted">이름 쓰는 중…</i>'}${editable ? `<button class="cx" title="이름 다시 쓰게 하기" data-act="rename" data-tok="${esc(tok)}">✎</button><button class="cx" title="내보내기" data-act="kick" data-tok="${esc(tok)}">✕</button>` : ""}</span>`;
  }
  function timerBtn(st) {
    const on = st.deadline && st.deadline > Date.now();
    return on ? `<span class="timer small" data-deadline="${st.deadline}">${fmtTime(st.deadline - Date.now())}</span> <button class="hbtn ghost" data-act="timer" data-s="0">⏱ 끄기</button>`
      : `<button class="hbtn ghost" data-act="timer" data-s="60">⏱ 1분</button> <button class="hbtn ghost" data-act="timer" data-s="120">⏱ 2분</button>`;
  }
  function viewBase(st, tok) {
    st.kicked = st.kicked || {};
    if (st.kicked[tok]) return { s: "kicked" };
    const p = st.players[tok];
    if (p && p.needName) return { s: "needName", forgetName: p.renameId || 1 };
    return null;
  }

  /* 화면을 다시 그려도 입력 중인 글자·커서가 남도록 */
  function keepInputs(root, fn) {
    const vals = {}; root.querySelectorAll("input[id],select[id],textarea[id]").forEach((x) => { vals[x.id] = x.value; });
    const act = document.activeElement && root.contains(document.activeElement) && document.activeElement.id ? document.activeElement.id : null;
    const opened = [...root.querySelectorAll("details")].map((d) => d.open);
    fn();
    root.querySelectorAll("details").forEach((d, i) => { if (opened[i]) d.open = true; });
    for (const [id, v] of Object.entries(vals)) { const x = document.getElementById(id); if (x && x.dataset.keep !== "0" && v !== "") x.value = v; }
    if (act) { const x = document.getElementById(act); if (x) { try { x.focus(); const n = x.value.length; x.setSelectionRange && x.setSelectionRange(n, n); } catch (e) {} } }
  }
  // 지금 단계 표시: stepper(["📣 부르기", "🐚 공개"], 0, [지금 판, 전체 판], "뒤에 붙일 말")
  function stepper(steps, cur, dots, tail) {
    const d = dots ? `<span class="gyr">${Array.from({ length: dots[1] }, (_, i) => `<i class="${i < dots[0] - 1 ? "done" : i === dots[0] - 1 ? "on" : ""}"></i>`).join("")}</span>` : "";
    return `<div class="gstep">${d}${steps.map((x, i) => `<div class="gs ${i === cur ? "on" : i < cur ? "done" : ""}">${x}</div>`).join('<span class="gsa">▸</span>')}${tail ? `<span class="gtail">${tail}</span>` : ""}</div>`;
  }
  const APP = { games: {}, stepper, josa, esc, shuffle, qrSvg, joinUrl, fmtTime, cleanName, uniqName, hello, lobbyAct, rejoin, nameChip, timerBtn, viewBase };

  /* ---------------- 선생님 화면 ---------------- */
  APP.hostBoot = function (gameId) {
    const G = APP.games[gameId];
    const KEY = "gojeon_host_" + gameId;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    if (NET.params.get("new") === "1") {             // 새 게임은 한 번만: 주소에서 표시를 지워 새로 고침해도 이어지게
      saved = null; localStorage.removeItem(KEY);
      const u = new URL(location.href); u.searchParams.delete("new"); history.replaceState(null, "", u.toString());
    }
    const code = (saved && saved.code) || NET.makeCode();
    let st = (saved && saved.st) || G.init();
    const root = document.getElementById("app");
    let status = "connecting";

    const api = {
      code, url: joinUrl(code), now: () => Date.now(),
      online: (t) => host.isOnline(t),
      commit, rerender: render,
      newGame() { if (confirm("지금 게임을 끝내고 새로 시작할까요?")) { localStorage.removeItem(KEY); location.href = location.pathname + "?game=" + gameId + "&new=1" + (NET.params.get("ps") ? "&ps=" + NET.params.get("ps") : ""); } },
    };
    function save() { try { localStorage.setItem(KEY, JSON.stringify({ code, st })); } catch (e) {} }
    /* 폰으로 보내기: 내용이 바뀐 폰에만 보냄 (반 전체가 한꺼번에 누를 때 학교 와이파이 부담을 줄임)
       남은 시간(left)은 '같은 타이머인지'만 비교 → 초가 줄어드는 것만으로는 다시 보내지 않음 */
    const sent = {};
    const sameKey = (v) => JSON.stringify(v, (k, x) => (k === "left" ? (x > 0 ? Math.round((Date.now() + x) / 1000) : 0) : x));
    function push() { for (const t of G.tokens(st)) { const v = Object.assign({ game: gameId }, G.view(st, t, api)); const k = sameKey(v); if (sent[t] === k) continue; sent[t] = k; host.send(t, v); } }
    function render() {
      keepInputs(root, () => { root.innerHTML = G.render(st, api) + statusBadge() + (G.rules ? `<button class="rulesbtn" data-rules="open">📖 규칙 설명</button>` : "")
        + (document.fullscreenElement ? "" : `<button class="rulesbtn fsbtn" data-fs="1">⛶ 전체 화면</button>`) + (window.APP_FX ? `<button class="rulesbtn sndbtn" data-snd="1">${APP_FX.label()}</button>` : "") + `<div class="maker">© made by 짜내쌤</div>`; });
      G.afterRender && G.afterRender(st, api, root);
      fit();
      window.APP_FX && APP_FX.afterHost(G, st, root, gameId);
    }
    /* TV 화면 맞춤: 내용이 화면 높이를 넘치면 전체를 살짝 줄여 한 화면에 담음 (최소 72%) */
    function fit() {
      root.style.zoom = 1; root.style.minHeight = "";
      const h = root.scrollHeight;
      const z = Math.max(0.72, Math.min(1, window.innerHeight / h));
      if (z < 0.995) { root.style.zoom = z; root.style.minHeight = window.innerHeight / z + "px"; }
    }
    function statusBadge() {
      const m = { online: ["연결됨", "ok"], connecting: ["연결 중…", "wait"], reconnecting: ["다시 연결 중…", "wait"], "waiting-id": ["방 다시 여는 중…", "wait"], "id-taken": ["방 번호가 이미 쓰이는 중 — 새 게임을 눌러 주세요", "bad"] }[status] || [status, "wait"];
      const f = window.__host && __host.net && __host.net.iceFail ? ` · <span title="폰↔선생님 PC 직접 연결이 막힌 횟수">📵 막힌 연결 ${__host.net.iceFail}건</span>` : "";
      return `<div class="netbadge ${m[1]}">● ${m[0]} · 방 ${esc(code)}${f}</div>`;
    }
    function commit() { save(); push(); render(); }
    const host = new NET.Host(code, {
      message: (tok, msg) => { delete sent[tok];                // 폰이 말을 걸면 그 폰에는 늘 최신 화면을 다시 보냄
        const changed = G.onMessage(st, tok, msg, api); if (changed !== false) commit(); else { const v = Object.assign({ game: gameId }, G.view(st, tok, api)); sent[tok] = sameKey(v); host.send(tok, v); } },
      left: (tok) => { delete sent[tok]; render(); },
      status: (s) => { status = s; render(); },
    });
    window.__host = { get st() { return st; }, api, G, net: host };      // 시험용
    /* 규칙 설명 슬라이드 (선생님 화면에만, 게임 진행과 무관) */
    const rulesOf = () => { const s0 = window.APP_CH && APP_CH.sourceSlide(gameId); return (s0 ? [s0] : []).concat(G.rules(st)); };
    let slide = -1; const ov = document.createElement("div"); ov.id = "slides"; document.body.appendChild(ov);
    function drawSlides() {
      if (slide < 0) { ov.innerHTML = ""; ov.className = ""; return; }
      const S = rulesOf(); const k = Math.min(slide, S.length - 1); const x = S[k];
      ov.className = "on";
      ov.innerHTML = `<div class="sl"><div class="slh"><span class="muted">${esc(G.title)} · ${S[0] && window.APP_CH && APP_CH.sourceSlide(gameId) ? (k ? "규칙 " + k + "/" + (S.length - 1) : "원작 속으로") : "규칙 " + (k + 1) + "/" + S.length}</span><button class="hbtn ghost" data-sl="close">✕ 닫기</button></div>
        <h2 class="serif">${x.t}</h2><div class="slb">${x.b}</div>
        <div class="slf"><button class="hbtn ghost" data-sl="prev" ${k ? "" : "disabled"}>◀ 이전</button><span>${S.map((_, i) => `<i class="${i === k ? "on" : ""}"></i>`).join("")}</span>
        ${k < S.length - 1 ? `<button class="hbtn big red" data-sl="next">다음 ▶</button>` : `<button class="hbtn big red" data-sl="close">설명 끝 — 게임으로</button>`}</div></div>`;
    }
    ov.addEventListener("click", (e) => { const b = e.target.closest("[data-sl]"); if (!b || b.disabled) return; const a = b.dataset.sl;
      if (a === "close") slide = -1; if (a === "next") slide++; if (a === "prev") slide = Math.max(0, slide - 1); drawSlides(); });
    document.addEventListener("keydown", (e) => { if (slide < 0) return; if (e.key === "ArrowRight" || e.key === " ") slide = Math.min(slide + 1, rulesOf().length - 1); else if (e.key === "ArrowLeft") slide = Math.max(0, slide - 1); else if (e.key === "Escape") slide = -1; else return; e.preventDefault(); drawSlides(); });
    root.addEventListener("click", (e) => {
      if (e.target.closest("[data-rules]")) { slide = 0; drawSlides(); return; }
      if (e.target.closest("[data-fs]")) { try { document.documentElement.requestFullscreen(); } catch (err) {} return; }
      const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
      const d = Object.assign({}, b.dataset);
      if (b.dataset.inputs) for (const id of b.dataset.inputs.split(",")) { const x = document.getElementById(id); if (x) d[id] = x.value; }
      const changed = G.hostAction(st, b.dataset.act, d, api);
      if (changed !== false) commit();
    });
    setInterval(() => {
      document.querySelectorAll("[data-deadline]").forEach((el) => { el.textContent = fmtTime(Number(el.dataset.deadline) - Date.now()); });
      if (G.tick && G.tick(st, api)) commit();
    }, 500);
    window.addEventListener("resize", () => render());
    document.addEventListener("fullscreenchange", () => render());
    render(); host.start();
    setTimeout(push, 1500);
  };

  /* ---------------- 학생 폰 ---------------- */
  APP.phoneBoot = function () {
    const root = document.getElementById("app");
    let code = (NET.params.get("room") || "").toUpperCase();
    let last = null, status = "connecting", client = null;
    function bar() {
      const m = { online: "", connecting: "연결 중…", retry: "반 친구들이 한꺼번에 들어오는 중이라 조금 걸려요. 그대로 기다려 주세요…", lost: "연결이 끊겼어요. 다시 잇는 중…", "no-host": "선생님 화면을 찾는 중… (선생님 화면이 켜져 있어야 해요)", error: "연결 오류, 다시 시도 중…",
        "server-blocked": "📵 지금 연결된 와이파이에서는 게임 서버에 닿지 못해요. <b>와이파이를 끄고 데이터(LTE·5G)로</b> 바꿔 주세요. 바꾸면 저절로 다시 이어져요. (데이터였다면 반대로 와이파이로)",
        blocked: "📵 이 와이파이에서는 선생님 화면과 직접 연결이 막히는 것 같아요. <b>와이파이를 끄고 데이터로</b> 바꿔 보세요. (데이터였다면 반대로 학교 와이파이로) 바꾸면 저절로 다시 이어져요." }[status] || "";
      return m ? `<div class="pbar">${m}</div>` : "";
    }
    function draw() {
      root.__html = root.__html || "";
      if (!code) { root.__html = ""; root.innerHTML = `<div class="ph"><h1>방 번호 입력</h1><input id="rc" maxlength="4" placeholder="예: AB12" autocapitalize="characters"><button class="pbtn" id="go">들어가기</button></div>`;
        document.getElementById("go").onclick = () => { code = document.getElementById("rc").value.trim().toUpperCase(); if (code) { history.replaceState(null, "", "?room=" + code + (NET.params.get("ps") ? "&ps=" + NET.params.get("ps") : "")); boot(); } }; return; }
      if (!client.name) {
        if (document.getElementById("nm")) return;          // 입력 중인 이름창은 다시 그리지 않음
        root.__html = "";
        const again = last && last.s === "needName";
        root.innerHTML = `<div class="ph"><div class="muted" style="text-align:center">방 ${esc(code)}</div><h1>${again ? "이름을 다시 적어 주세요" : "내 이름(닉네임)"}</h1>
          <p class="muted">${again ? "선생님이 이름을 다시 적어 달라고 했어요." : "선생님 화면에 이 이름으로 나와요. 친구들이 알아볼 수 있게 <b>실제 이름</b>으로 적어 주세요."}</p>
          <input id="nm" maxlength="8" placeholder="예: 성춘향" autocomplete="off" enterkeyhint="go"><p class="muted" style="font-size:13px;margin:4px 0 0">8글자까지 · 같은 이름이 있으면 뒤에 숫자가 붙어요</p>
          <button class="pbtn" id="ok">입장하기</button></div>`;
        const go = () => { const v = cleanName(document.getElementById("nm").value); if (!v) { document.getElementById("nm").focus(); return; } client.setName(v); client.send({ t: "hello", name: v }); draw(); };
        document.getElementById("ok").onclick = go; document.getElementById("nm").onkeydown = (e) => { if (e.key === "Enter") go(); };
        try { document.getElementById("nm").focus(); } catch (e) {}
        return;
      }
      if (!last) { root.__html = ""; root.innerHTML = bar() + `<div class="ph"><h1>연결 중…</h1><p class="muted">반 전체가 한꺼번에 들어올 때는 30초쯤 걸릴 수 있어요.<br>화면을 끄거나 새로 고치지 말고 기다려 주세요.</p><p id="diag" style="margin-top:28px;font-size:12px;color:#8B95A1;word-break:keep-all">${esc(client.diag())}</p></div>`;
        if (!window.__diagT) window.__diagT = setInterval(() => { const d = document.getElementById("diag"); if (d && client) d.textContent = client.diag(); }, 1000);
        return; }
      const G = APP.games[last.game];
      if (!document.body.classList.contains("t-" + last.game)) { document.body.className = document.body.className.replace(/\bt-\w+/g, "").trim() + " t-" + last.game + (document.body.classList.contains("dirB") ? "" : " dirB"); }
      const html = bar() + (last.s === "kicked" ? `<div class="ph"><h1>입장이 취소됐어요</h1><p>선생님이 이 폰의 입장을 취소했어요. 다시 들어가려면 아래를 누르세요.</p><button class="pbtn" data-send="rejoin">다시 입장하기</button></div>`
        : last.s === "needName" ? `<div class="ph"><div class="wait">잠시만요…</div></div>` : `<div class="me">👤 ${esc(client.name)}</div>` + G.phone(last, client.name));
      if (html === root.__html) return;                     // 바뀐 게 없으면 다시 그리지 않음
      const keep = new Set([...root.querySelectorAll("[data-sel].on")].map((x) => x.dataset.sel));
      const open = [...root.querySelectorAll("details")].map((d) => d.open);
      keepInputs(root, () => { root.innerHTML = html; }); root.__html = html;
      window.APP_FX && APP_FX.afterPhone(last, root);
      G.afterPhone && G.afterPhone(root, last);
      root.querySelectorAll("details").forEach((d, i) => { if (open[i]) d.open = true; });
      if (keep.size) {
        root.querySelectorAll("[data-sel]").forEach((x) => { if (keep.has(x.dataset.sel)) x.classList.add("on"); });
        const n = root.querySelectorAll("[data-sel].on").length;
        const c = document.getElementById("selcount"); if (c) c.textContent = n;
        const sb = root.querySelector("[data-pick]"); if (sb) sb.disabled = n !== Number(sb.dataset.need || n);
      }
    }
    setInterval(() => { root.querySelectorAll("[data-deadline]").forEach((el) => { el.textContent = fmtTime(Number(el.dataset.deadline) - Date.now()); }); }, 500);
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-send]"); if (!b || b.disabled) return;
      const msg = Object.assign({}, b.dataset); const t = msg.send; delete msg.send; msg.t = t;
      if (b.dataset.inputs) { for (const id of b.dataset.inputs.split(",")) { const x = document.getElementById(id); if (x) msg[id] = x.value; } delete msg.inputs; }
      if (b.dataset.pick) {                         // 여러 명 고르기
        const ids = [...document.querySelectorAll("[data-sel].on")].map((x) => x.dataset.sel); msg.ids = ids;
      }
      if (client.send(msg)) { b.classList.add("sent"); }
      if (navigator.vibrate) navigator.vibrate(20);
    });
    root.addEventListener("click", (e) => {
      const s = e.target.closest("[data-sel]"); if (!s) return;
      const max = Number(s.closest("[data-max]")?.dataset.max || 99);
      if (!s.classList.contains("on") && document.querySelectorAll("[data-sel].on").length >= max) {
        if (max === 1) document.querySelectorAll("[data-sel].on").forEach((x) => x.classList.remove("on")); else return;
      }
      s.classList.toggle("on");
      const n = document.querySelectorAll("[data-sel].on").length;
      const c = document.getElementById("selcount"); if (c) c.textContent = n;
      const sb = document.querySelector("[data-pick]"); if (sb) sb.disabled = n !== Number(sb.dataset.need || n);
    });
    function boot() {
      client = new NET.Client(code, {
        view: (v) => {
          last = v; status = "online";
          const k = "gojeon_renamed_" + code;
          if (v.forgetName && String(v.forgetName) !== localStorage.getItem(k)) { localStorage.setItem(k, String(v.forgetName)); client.setName(""); }
          else if (v.s === "needName" && client.name) client.send({ t: "hello", name: client.name });   // 이미 새 이름을 적었으면 다시 보냄
          draw();
        },
        status: (s) => { status = s; draw(); },
      });
      window.__client = client;
      draw(); client.start();
      document.addEventListener("click", async () => { try { if ("wakeLock" in navigator && !window.__wl) window.__wl = await navigator.wakeLock.request("screen"); } catch (e) {} }, { once: true });
    }
    if (code) boot(); else draw();
  };

  window.APP = APP;
})();
