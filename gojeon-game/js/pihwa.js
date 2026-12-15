/* 피화당 싸움 — 두 편 병력 나누기 대결 (블로토형)
   · 반을 두 편으로 나눔. 판마다 한 편은 피화당을 지키는 '박씨 부인 편', 다른 편은 쳐들어오는 '용골대 편' (판마다 바꿈)
   · 학생마다 병사를 받아 다섯 자리(문)에 몰래 나눠 보냄. 우리 편 합계는 폰에 실시간으로 보이고, 상대 편 것은 모름
   · 자리마다 병사 합이 많은 쪽이 차지. 같으면 지키는 쪽(피화당의 진법)이 차지
   · 자리마다 점수(1~3)가 다르고, 판이 끝나면 차지한 점수를 모두 더해 많은 편이 이김
*/
(function () {
  const { esc } = APP;
  const TEAM = [{ n: "매화대", i: "🌸" }, { n: "대나무대", i: "🎋" }];
  const FIELDS = ["동문", "서문", "남문", "북문", "뒤뜰"];
  const R = { att: 6, def: 6, vals: [1, 1, 2, 2, 3] };   // 1만 판 시뮬: 공격 6·수비 5면 공격 66%, 같게 두고 같은 수는 수비 차지 → 공격 44%

  function init() {
    return { phase: "lobby", rounds: 6, sec: 90, players: {}, kicked: {}, round: 0, att: 0, vals: [], score: [0, 0], deadline: 0, res: null, history: [] };
  }
  const named = (st) => Object.entries(st.players).filter(([, p]) => p.name && !p.needName);
  const members = (st, t) => named(st).filter(([, p]) => p.team === t).map(([k]) => k);
  const role = (st, t) => (t === st.att ? "att" : "def");
  const per = (st, t) => (role(st, t) === "att" ? R.att : R.def);

  function startGame(st) {
    const ps = APP.shuffle(named(st).map(([k]) => k));
    ps.forEach((k, i) => { st.players[k].team = i % 2; });
    st.round = 0; st.score = [0, 0]; st.won = [0, 0]; st.history = []; st.att = Math.random() < 0.5 ? 0 : 1;
    newRound(st);
  }
  function newRound(st) {
    st.round++; if (st.round > 1) st.att = 1 - st.att;
    for (const [, p] of named(st)) if (p.team == null) p.team = members(st, 0).length <= members(st, 1).length ? 0 : 1;   // 늦게 온 학생은 사람이 적은 편으로
    st.vals = APP.shuffle(R.vals.slice());
    for (const [, p] of named(st)) p.place = null;
    st.phase = "deploy"; st.deadline = 0; st.res = null;
  }
  function spread(n, start) { const a = [0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) a[(start + i) % 5]++; return a; }
  function sums(st, t, withDefault) {
    const s = [0, 0, 0, 0, 0];
    members(st, t).forEach((k, idx) => { const p = st.players[k]; const a = p.place || (withDefault ? spread(per(st, t), idx % 5) : null); if (a) for (let f = 0; f < 5; f++) s[f] += a[f]; });
    return s;
  }
  function settle(st) {
    const A = st.att, D = 1 - A, sa = sums(st, A, true), sd = sums(st, D, true);
    const win = sa.map((x, f) => (x > sd[f] ? A : D));
    const pts = [0, 0]; win.forEach((w, f) => (pts[w] += st.vals[f]));
    st.score[0] += pts[0]; st.score[1] += pts[1];
    st.won[pts[A] > pts[D] ? A : D]++;
    const idle = [A, D].map((t) => members(st, t).filter((k) => !st.players[k].place).length);
    st.res = { sa, sd, win, pts, idle, roundWin: pts[A] > pts[D] ? A : D };
    st.history.push({ round: st.round, att: A, vals: st.vals.slice(), sa, sd, pts });
    st.phase = "result"; st.deadline = 0;
  }

  // 점수 → 같으면 이긴 판 수 → 그래도 같으면 무승부(-1)
  function winner(st) { const W = st.won || [0, 0]; if (st.score[0] !== st.score[1]) return st.score[0] > st.score[1] ? 0 : 1; if (W[0] !== W[1]) return W[0] > W[1] ? 0 : 1; return -1; }
  /* ---------- 선생님 화면 ---------- */
  const tname = (t) => `${TEAM[t].i} ${TEAM[t].n}`;
  const side = (st, t) => (role(st, t) === "att" ? "⚔️ 용골대 편 (쳐들어감)" : "🌳 박씨 부인 편 (지킴)");
  function scoreBar(st) {
    return `<div class="sbar">${[0, 1].map((t) => `<div class="sb ${t === 0 ? "l" : "r"}"><div class="sbn">${tname(t)}</div><div class="sbr">${st.phase === "lobby" ? "" : side(st, t)}</div><div class="sbs" data-n="sc${t}">${st.score[t]}</div></div>`).join('<div class="sbvs">점</div>')}</div>`;
  }
  function fieldsHtml(st, reveal) {
    const R2 = st.res, A = st.att, D = 1 - A;
    return `<div class="fields">${FIELDS.map((F, f) => {
      if (!reveal) return `<div class="fd"><div class="fdv">${"★".repeat(st.vals[f])}</div><div class="fdn serif">${F}</div><div class="muted">${st.vals[f]}점</div></div>`;
      const a = R2.sa[f], d = R2.sd[f], mx = Math.max(1, ...R2.sa, ...R2.sd), w = R2.win[f];
      return `<div class="fd pop ${w === A ? "wa" : "wd"}" style="animation-delay:${0.4 + f * 0.7}s" data-sfx="${w === A ? "hazard" : "good"}" data-sfxd="${0.4 + f * 0.7}">
        <div class="fdv">${"★".repeat(st.vals[f])}</div><div class="fdn serif">${F}</div>
        <div class="fb2"><div class="col"><i style="height:${(a / mx) * 100}%;background:#4E5968"></i><b>${a}</b><small>⚔️</small></div><div class="col"><i style="height:${(d / mx) * 100}%;background:var(--k)"></i><b>${d}</b><small>🌳</small></div></div>
        <div class="fdw">${w === A ? "⚔️ 뚫림" : a === d ? "🌳 막음 (같은 수)" : "🌳 막음"}</div></div>`;
    }).join("")}</div>`;
  }
  function render(st, api) {
    let h = "";
    if (st.phase === "lobby") {
      const ps = Object.entries(st.players);
      h = `<div class="hhead"><div><div class="htitle serif">피화당 싸움</div><div class="hsub"><span class="srctag">〈박씨전〉</span> 나무로 진을 친 피화당 — 어느 문을 지키고, 어느 문을 칠 것인가?</div></div>
        <div style="text-align:right;line-height:2.4"><span class="muted">판 수 </span>${[4, 6].map((n) => `<button class="hbtn ${st.rounds === n ? "red" : "ghost"}" data-act="rounds" data-n="${n}">${n}판</button>`).join(" ")}
          &nbsp;<span class="muted">작전 시간 </span>${[60, 90, 120].map((n) => `<button class="hbtn ${st.sec === n ? "red" : "ghost"}" data-act="sec" data-n="${n}">${n}초</button>`).join(" ")}
          <div class="hint">예상 진행 약 ${st.rounds === 4 ? 10 : 15}분 (규칙 설명 제외) · 편은 시작할 때 자동으로 나뉩니다</div></div></div>
        <div class="hrow"><div class="card" style="text-align:center"><div class="qr">${APP.qrSvg(api.url)}</div><div class="muted" style="margin-top:.6vw">한 사람에 폰 하나 — QR을 찍고<br><b>자기 이름</b>을 적어 들어오세요</div><div class="code">${esc(api.code)}</div></div>
        <div style="flex:1"><div class="card"><h3>모인 군사 ${named(st).length}명 <span class="muted" style="font-size:1.1vw">→ 두 편</span></h3><div class="chips">${ps.map(([t, p]) => APP.nameChip(t, p.needName ? "" : p.name, api.online(t), true)).join("") || '<span class="muted">아직 아무도 없어요</span>'}</div>
          <div class="hint" style="margin-top:.5vw">이름 옆 ✎ = 이름 다시 쓰게 하기 · ✕ = 내보내기</div></div>
          <div class="card" style="margin-top:1.2vw"><h3>규칙 한눈에</h3><p>• 판마다 한 편은 <b>🌳 박씨 부인 편</b>(지킴), 다른 편은 <b>⚔️ 용골대 편</b>(쳐들어감). 판마다 바꿉니다. 한 사람 병사는 <b>${R.att}명</b>.<br>
            • 각자 병사를 <b>동문·서문·남문·북문·뒤뜰</b>에 몰래 나눠 보냅니다. 우리 편 합계는 폰에 실시간으로 보입니다.<br>
            • 자리마다 병사가 많은 편이 차지 — <b>같으면 지키는 편</b>이 차지. 자리마다 점수(★)가 다릅니다. ${st.rounds}판 점수를 모두 더해 많은 편이 이깁니다 (같으면 이긴 판 수).</p></div>
          <div class="actrow" style="text-align:right;margin-top:1.2vw"><button class="hbtn big red" data-act="start" ${named(st).length >= 4 ? "" : "disabled"}>싸움 시작</button></div></div></div>`;
    } else if (st.phase === "end") {
      const w = winner(st);
      h = `<div class="hhead"><div class="htitle serif">피화당 싸움 — ${st.rounds}판이 끝났소</div></div>
        ${scoreBar(st)}
        <div class="card" style="text-align:center;margin-top:1vw"><div class="big-msg">${w < 0 ? "🤝 비겼소! 두 편 모두 잘 싸웠소" : `🏆 ${tname(w)}의 승리!`}</div>${st.score[0] === st.score[1] && w >= 0 ? `<p style="font-size:1.4vw">점수가 같아 이긴 판 수로 가렸소 (${st.won[w]}판 : ${st.won[1 - w]}판)</p>` : ""}</div>
        <div class="card" style="margin-top:1vw"><h3>판마다 있었던 일</h3>${st.history.map((x) => `<span class="chip">${x.round}판: ⚔️${TEAM[x.att].i} ${x.pts[x.att]}점 : 🌳${TEAM[1 - x.att].i} ${x.pts[1 - x.att]}점</span>`).join(" ")}</div>
        <div class="card" style="margin-top:1vw"><h3>이야기해 봅시다</h3><p>① 우리 편은 어떻게 작전을 짰나요? 모든 문을 고르게 지켰나요, 몇 곳에 몰았나요? 상대의 지난 판 배치를 보고 무엇을 바꿨나요?<br>② 박씨 부인은 피화당에 나무를 심어 진을 치고 용골대를 물리칩니다. 박씨 부인이 이길 수 있었던 까닭을 작품에서 찾아봅시다.<br>③ 실제 병자호란은 조선이 졌습니다. 그런데도 〈박씨전〉이 박씨 부인의 승리를 그린 까닭은 무엇일까요?</p></div>
        <div class="actrow" style="text-align:right;margin-top:1vw"><button class="hbtn big red" data-act="again">🔁 한 판 더</button></div>`;
    } else {
      const A = st.att, D = 1 - A;
      let main = "", btn = "";
      if (st.phase === "deploy") {
        const done = [A, D].map((t) => members(st, t).filter((k) => st.players[k].place).length);
        main = `<div class="big-msg">${st.round}판 — ${tname(A)}가 쳐들어가고, ${tname(D)}가 피화당을 지키오</div>
          ${fieldsHtml(st, false)}
          <div class="decbox"><div style="font-size:1.5vw;font-weight:900">🤫 폰으로 병사를 나눠 보내시오 · 같은 편끼리 작전 회의!</div>
          ${st.deadline ? `<div class="timer" data-deadline="${st.deadline}">${APP.fmtTime(st.deadline - Date.now())}</div>` : ""}
          <div class="muted">⚔️ ${TEAM[A].i} ${done[0]}/${members(st, A).length}명 · 🌳 ${TEAM[D].i} ${done[1]}/${members(st, D).length}명 보냄 · 안 보낸 병사는 고르게 흩어집니다</div></div>`;
        btn = st.deadline ? `${done[0] + done[1] < members(st, A).length + members(st, D).length ? `<button class="hbtn ghost" data-act="more">⏱ 시간 +30초</button> ` : ""}<button class="hbtn ghost" data-act="settle">지금 공개</button>` : `<button class="hbtn big red" data-act="timer">⏱ 작전 ${st.sec}초 시작</button> <button class="hbtn ghost" data-act="settle">바로 공개</button>`;
      } else if (st.phase === "result") {
        const R2 = st.res;
        main = `<div class="big-msg">${st.round}판 결과</div>${fieldsHtml(st, true)}
          <div class="big-msg pop" style="animation-delay:4.2s" data-sfx="${R2.roundWin === A ? "bust" : "fanfare"}" data-sfxd="4.2">${R2.roundWin === A ? `⚔️ ${tname(A)}가 피화당을 뚫었소! (${R2.pts[A]} : ${R2.pts[D]})` : `🌳 ${tname(D)}가 피화당을 지켜 냈소! (${R2.pts[D]} : ${R2.pts[A]})`}</div>`;
        btn = st.round >= st.rounds ? `<button class="hbtn big red" data-act="end">🏆 최종 결과</button>` : `<button class="hbtn big red" data-act="next">⚔️ ${st.round + 1}판 (편 바꾸기)</button>`;
      }
      const prev = st.history.length && st.phase === "deploy" ? st.history[st.history.length - 1] : null;
      h = `<div class="hhead"><div><span class="phase">${st.round}/${st.rounds}판</span> <span class="htitle serif" style="margin-left:1vw">피화당 싸움</span></div></div>
        ${scoreBar(st)}
        <div class="card" style="text-align:center;margin-top:.8vw">${main}</div>
        ${prev ? `<div class="card" style="margin-top:.8vw"><h3>지난 판 배치 (참고하시오)</h3><div class="prev">${FIELDS.map((F, f) => `<span class="chip">${F}: ⚔️${TEAM[prev.att].i}${prev.sa[f]} · 🌳${TEAM[1 - prev.att].i}${prev.sd[f]}</span>`).join(" ")}</div></div>` : ""}
        <div class="actrow" style="text-align:right;margin-top:1vw">${btn}</div>`;
    }
    return h + `<div class="topbar"><button class="hbtn ghost" data-act="new">새 게임</button></div>`;
  }

  function tick(st) {
    if (st.phase === "deploy") {
      const P = named(st).filter(([, p]) => p.team != null);
      if ((st.deadline && Date.now() > st.deadline) || (P.length && P.every(([, p]) => p.place))) { settle(st); return true; }
    }
    return false;
  }
  function hostAction(st, act, d, api) {
    if (act === "new") { api.newGame(); return false; }
    if (st.phase === "lobby") {
      if (act === "rounds") { st.rounds = Number(d.n) === 4 ? 4 : 6; return; }
      if (act === "sec") { st.sec = [60, 90, 120].includes(Number(d.n)) ? Number(d.n) : 90; return; }
      if (act === "rename" || act === "kick") return APP.lobbyAct(st, act, d) ? undefined : false;
      if (act === "start" && named(st).length >= 4) { startGame(st); return; }
      return false;
    }
    if (act === "timer" && st.phase === "deploy" && !st.deadline) { st.deadline = Date.now() + st.sec * 1000; return; }
    if (act === "settle" && st.phase === "deploy") { settle(st); return; }
    if (act === "more" && st.phase === "deploy" && st.deadline) { st.deadline = Math.max(st.deadline, Date.now()) + 30000; return; }
    if (act === "next" && st.phase === "result" && st.round < st.rounds) { newRound(st); return; }
    if (act === "end" && st.phase === "result" && st.round >= st.rounds) { st.phase = "end"; return; }
    if (act === "again" && st.phase === "end") { startGame(st); return; }
    return false;
  }
  const make = () => ({ name: "", team: null, place: null });
  function onMessage(st, tok, m, api) {
    if (m.t === "rejoin") return APP.rejoin(st, tok, m, make) ? undefined : false;
    if (m.t === "hello") { const p = APP.hello(st, tok, m, make); return p === "kicked" ? false : undefined; }
    const p = st.players[tok]; if (!p || !p.name || p.needName) return false;
    if (m.t === "place" && st.phase === "deploy" && p.team != null) {
      const a = [0, 1, 2, 3, 4].map((f) => Math.max(0, Math.floor(Number(m["f" + f]) || 0)));
      if (a.reduce((x, y) => x + y, 0) !== per(st, p.team)) return false;
      p.place = a; return;
    }
    return false;
  }
  function tokens(st) { return Object.keys(st.players).concat(Object.keys(st.kicked || {})); }

  /* ---------- 학생 폰 ---------- */
  function view(st, tok) {
    const b = APP.viewBase(st, tok); if (b) return b;
    const p = st.players[tok]; if (!p) return { s: "wait" };
    const v = { s: st.phase, round: st.round, rounds: st.rounds, score: st.score };
    if (p.team == null) return Object.assign(v, { s: st.phase === "lobby" ? "lobby" : "late" });
    v.team = p.team; v.tn = tname(p.team); v.role = role(st, p.team); v.n = per(st, p.team);
    if (st.phase === "deploy") { v.vals = st.vals; v.place = p.place; v.sum = sums(st, p.team, false); v.sent = members(st, p.team).filter((k) => st.players[k].place).length; v.of = members(st, p.team).length; v.left = st.deadline ? st.deadline - Date.now() : 0; }
    if (st.phase === "end") v.win = winner(st);
    if (st.phase === "result" && st.res) { v.res = { mine: p.team === st.att ? st.res.sa : st.res.sd, theirs: p.team === st.att ? st.res.sd : st.res.sa, win: st.res.win.map((w) => w === p.team), pts: st.res.pts[p.team], opp: st.res.pts[1 - p.team] }; v.vals = st.vals; }
    return v;
  }
  function phone(v) {
    if (!v || ["wait", "kicked", "needName"].includes(v.s)) return `<div class="ph"><div class="wait">연결 중…</div></div>`;
    if (v.s === "lobby") return `<div class="ph"><h1>입장 완료!</h1><p>시작하면 두 편으로 나뉘어요. 판마다 이 폰으로 <b>병사를 다섯 문에 나눠</b> 보내요.</p></div>`;
    if (v.s === "late") return `<div class="ph"><div class="wait">싸움이 이미 시작됐어요. 다음 판부터 함께해요.</div></div>`;
    const head = `<div class="pcard" style="text-align:center"><div style="font-size:20px;font-weight:900">${esc(v.tn)}</div><div>${v.role === "att" ? "⚔️ 용골대 편 — 쳐들어가요" : "🌳 박씨 부인 편 — 지켜요"} · ${v.round}/${v.rounds}판</div><div class="muted">점수 ${v.score[v.team]} : ${v.score[1 - v.team]}</div></div>`;
    if (v.s === "end") return `<div class="ph">${head}<div class="wait">${v.win === v.team ? "🏆 우리 편 승리!" : v.win < 0 ? "🤝 비겼어요" : "아쉽게 졌어요"}<br><span class="muted">화면을 보며 이야기해 보세요.</span></div></div>`;
    if (v.s === "deploy") {
      const a = v.place || [0, 0, 0, 0, 0];
      return `<div class="ph">${head}
        <div class="pcard"><div style="display:flex;justify-content:space-between"><b>내 병사 ${v.n}명 나누기</b><span>남은 병사 <b id="left">${v.n - a.reduce((x, y) => x + y, 0)}</b></span></div>
          ${["동문", "서문", "남문", "북문", "뒤뜰"].map((F, f) => `<div class="gr"><span class="gn">${F} <small style="color:var(--gold)">${"★".repeat(v.vals[f])}</small></span><button class="pbtn sm" data-f="${f}" data-d="-1">−</button><input id="f${f}" type="number" readonly value="${a[f]}"><button class="pbtn sm" data-f="${f}" data-d="1">+</button><span class="tsum" title="우리 편 지금 합계">편 ${v.sum[f]}</span></div>`).join("")}
          <button class="pbtn green" style="font-size:20px;padding:16px;margin-top:8px" data-send="place" data-inputs="f0,f1,f2,f3,f4" data-need="${v.n}">${v.place ? "✅ 보냈어요 · 다시 보내기" : "🚩 이대로 보내기"}</button>
          <div class="muted" style="font-size:13px;text-align:center">'편'은 우리 편이 지금까지 보낸 병사 합계예요 (${v.sent}/${v.of}명 보냄)</div></div>
        ${v.left > 0 ? `<p class="muted" style="text-align:center">남은 시간 <span class="timer small" data-deadline="${Date.now() + v.left}">${APP.fmtTime(v.left)}</span></p>` : ""}</div>`;
    }
    if (v.s === "result" && v.res) {
      const R2 = v.res;
      return `<div class="ph">${head}<div class="pcard">${["동문", "서문", "남문", "북문", "뒤뜰"].map((F, f) => `<div class="stat"><span>${F} ${"★".repeat(v.vals[f])}</span><b style="color:${R2.win[f] ? "var(--green)" : "var(--red)"}">${R2.mine[f]} : ${R2.theirs[f]} ${R2.win[f] ? "차지" : "놓침"}</b></div>`).join("")}</div>
        <div class="wait">이번 판 ${R2.pts} : ${R2.opp}</div></div>`;
    }
    return `<div class="ph">${head}<div class="wait">화면을 보세요</div></div>`;
  }
  function afterPhone(root) {
    const ins = [0, 1, 2, 3, 4].map((f) => root.querySelector("#f" + f)); if (!ins[0]) return;
    const send = root.querySelector("[data-send=place]"), n = Number(send.dataset.need), left = root.querySelector("#left");
    const sum = () => ins.reduce((a, x) => a + (Number(x.value) || 0), 0);
    const upd = () => { const l = n - sum(); if (left) left.textContent = l; send.disabled = l !== 0; };
    root.querySelectorAll("[data-f]").forEach((b) => { b.onclick = () => { const x = ins[Number(b.dataset.f)], cur = Number(x.value) || 0; const free = n - sum();
      x.value = Math.max(0, Math.min(cur + free, cur + Number(b.dataset.d))); upd(); send.classList.remove("sent"); }; });
    upd();
  }

  function rules(st) {
    return [
      { t: "🌳 피화당 싸움 — 무엇을 겨루나", b: `<p class="big">병자호란 때 박씨 부인은 피화당에 나무를 심어 진을 치고, 쳐들어온 청나라 장수 용골대를 물리칩니다.</p>
        <div class="ex">반이 <b>두 편</b>으로 나뉩니다. 판마다 한 편은 <b>🌳 박씨 부인 편</b>(지킴), 다른 편은 <b>⚔️ 용골대 편</b>(쳐들어감)이 되고, 판마다 바꿉니다. <b>${st.rounds || 6}판</b> 점수를 모두 더해 많은 편이 이깁니다. (같으면 이긴 판 수로)</div>` },
      { t: "🚩 병사 나눠 보내기", b: `<p>한 사람이 받는 병사: ${R.att === R.def ? `누구나 <b>${R.att}명</b>` : `<b>⚔️ 쳐들어가는 편 ${R.att}명</b> · <b>🌳 지키는 편 ${R.def}명</b>`}</p>
        <div class="ex">각자 폰으로 병사를 <b>동문 · 서문 · 남문 · 북문 · 뒤뜰</b>에 나눠 보냅니다. 한 곳에 몰아도, 고르게 나눠도 됩니다. 폰에는 <b>우리 편 합계</b>가 실시간으로 보입니다. 상대 편 것은 모릅니다.</div>
        <p style="margin-top:1vw">⏱ 작전 시간 ${st.sec || 90}초. 같은 편끼리 작전을 짜세요 — 하지만 상대 편이 듣고 있을지도!</p>` },
      { t: "⚖️ 자리마다 승부", b: `<table><tr><td style="width:36%">병사 합이 <b>많은 편</b></td><td>그 자리를 차지하고 자리 점수(★1~3)를 얻습니다.</td></tr>
        <tr><td>병사 합이 <b>같으면</b></td><td><b>지키는 편</b>이 차지합니다. (피화당의 진법)</td></tr></table>
        <div class="ex">자리 점수는 판마다 섞입니다(★ 3·2·2·1·1, 모두 9점). 판이 끝나면 지난 판 배치가 공개됩니다. 상대의 버릇을 읽으세요!</div>` },
    ];
  }

  APP.games.pihwa = { title: "피화당 싸움", init, render, hostAction, onMessage, tokens, view, phone, tick, rules, afterPhone, R, FIELDS };
})();
