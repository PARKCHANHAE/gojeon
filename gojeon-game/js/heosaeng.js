/* 허생의 장사 — 개인전 '소문과 귀띔을 듣고 어디에 돈을 걸까' (몰린 돈끼리 수요를 나누는 시장)
   · 장날마다 변씨에게 빌린 밑천 100냥을 과일·말총·소금·비단에 10냥 단위로 나눠 겁니다(안 건 돈은 그대로 돌아옴)
   · 물건마다 그날의 '수요(팔린 값)'를 그 물건에 건 사람들이 건 돈에 비례해 나눠 가짐 → 남들이 안 몰린 곳이 남는 장사
   · 한 물건에 몰린 돈의 40% 이상을 혼자 댄 사람은 '매점' — 그 물건 이익이 1.5배 (허생처럼)
   · TV의 소문(누구나 앎)과 폰에 오는 귀띔(나만 앎, 가끔 틀림)이 판단 재료
*/
(function () {
  const { esc } = APP;
  const GOODS = [
    { n: "과일", i: "🍐", at: "안성" }, { n: "말총", i: "🐴", at: "제주" }, { n: "소금", i: "🧂", at: "염전" }, { n: "비단", i: "🧵", at: "한양" },
  ];
  const R = { stake: 100, unit: 10, grow: 1.05, cap: 5, corner: 0.4, cornerMul: 1.5, rumorTrue: 0.65, tipTrue: 0.75, minCornerPot: 3 };
  const EVENTS = [
    { g: 0, t: "제사철이 다가오오. 집집마다 제사상에 올릴 과일을 찾을 것이오." },
    { g: 0, t: "올해 과일 농사가 흉작이라는 말이 돌고 있소." },
    { g: 1, t: "양반들 사이에 새 망건 바람이 불었다 하오. 망건은 말총으로 짜지요." },
    { g: 1, t: "제주에서 오는 배가 풍랑에 묶였다는 소문이 있소." },
    { g: 2, t: "김장철이 코앞이오. 소금이 없으면 김치도 없지요." },
    { g: 2, t: "서해 염전에 큰비가 내렸다 하오." },
    { g: 3, t: "청나라 사신이 온다 하오. 비단옷을 지어 입을 사람이 늘 것이오." },
    { g: 3, t: "한양 혼례철이라 비단을 찾는 집이 많다 하오." },
  ];

  function init() {
    return { phase: "lobby", days: 6, sec: 60, players: {}, kicked: {}, day: 0, deadline: 0, ev: null, share: [], pot: [], inv: [], res: null, history: [] };
  }
  const named = (st) => Object.entries(st.players).filter(([, p]) => p.name && !p.needName);
  const fmt = (n) => `${n < 0 ? "−" : ""}${Math.abs(Math.round(n))}냥`;
  const sgn = (n) => (n > 0 ? "+" : n < 0 ? "−" : "±") + Math.abs(Math.round(n));

  function startGame(st) {
    for (const [, p] of Object.entries(st.players)) { p.score = 0; p.best = 0; p.corners = 0; p.bet = null; p.tip = null; }
    st.day = 0; st.history = []; st.lastHot = -1; newDay(st);
  }
  function newDay(st) {
    st.day++;
    // 그날의 수요: 잘 팔리는 물건 하나(큰 몫), 안 팔리는 물건 하나(작은 몫), 나머지는 보통
    let hot = Math.floor(Math.random() * 4); if (hot === st.lastHot && Math.random() < 0.6) hot = (hot + 1 + Math.floor(Math.random() * 3)) % 4;
    st.lastHot = hot;
    const others = [0, 1, 2, 3].filter((g) => g !== hot); const cold = others[Math.floor(Math.random() * 3)];
    const sh = [0, 0, 0, 0]; sh[hot] = 0.38 + Math.random() * 0.2; sh[cold] = 0.04 + Math.random() * 0.08;
    const rest = 1 - sh[hot] - sh[cold], mid = others.filter((g) => g !== cold), a = 0.3 + Math.random() * 0.4;
    sh[mid[0]] = rest * a; sh[mid[1]] = rest * (1 - a);
    st.share = sh;
    // 소문: 맞을 때가 많지만 늘 맞지는 않음
    const rg = Math.random() < R.rumorTrue ? hot : others[Math.floor(Math.random() * 3)];
    const cands = EVENTS.filter((e) => e.g === rg); st.ev = { g: rg, t: cands[Math.floor(Math.random() * cands.length)].t };
    // 귀띔: 사람마다 물건 하나에 대해 '오른다/내린다' (가끔 틀림)
    for (const [, p] of named(st)) {
      const g = Math.floor(Math.random() * 4), up = sh[g] >= 0.25, truth = Math.random() < R.tipTrue;
      p.tip = { g, up: truth ? up : !up }; p.bet = null;
    }
    st.phase = "buy"; st.deadline = 0; st.res = null;
  }
  function parseBet(m) {
    const b = [0, 1, 2, 3].map((g) => Math.max(0, Math.floor(Number(m["g" + g]) / R.unit) * R.unit || 0));
    if (b.reduce((x, y) => x + y, 0) > R.stake) return null;
    return b;
  }
  function settle(st) {
    const P = named(st), M = P.length * R.stake;
    const inv = [0, 1, 2, 3].map((g) => P.reduce((a, [, p]) => a + ((p.bet || [0, 0, 0, 0])[g] || 0), 0));
    const pot = st.share.map((s) => Math.round(M * s * R.grow));
    const mul = inv.map((I, g) => (I ? Math.min(R.cap, pot[g] / I) : 0));
    const corner = [null, null, null, null];
    for (let g = 0; g < 4; g++) {
      if (!inv[g]) continue;
      const top = P.map(([k, p]) => [k, (p.bet || [])[g] || 0]).sort((a, b) => b[1] - a[1])[0];
      if (top && top[1] >= R.corner * inv[g] && top[1] >= R.minCornerPot * R.unit && mul[g] > 1) corner[g] = top[0];
    }
    const rows = [];
    for (const [k, p] of P) {
      const b = p.bet || [0, 0, 0, 0]; let gain = 0;
      for (let g = 0; g < 4; g++) { if (!b[g]) continue; let pr = b[g] * mul[g] - b[g]; if (corner[g] === k && pr > 0) { pr *= R.cornerMul; p.corners++; } gain += pr; }
      gain = Math.round(gain); p.score += gain; p.last = gain; if (gain > p.best) p.best = gain; rows.push({ k, n: p.name, gain, bet: b });
    }
    rows.sort((a, b) => b.gain - a.gain);
    const hot = st.share.indexOf(Math.max(...st.share));
    st.res = { inv, pot, mul, corner: corner.map((k) => (k && st.players[k] ? st.players[k].name : null)), rows, hot, none: P.filter(([, p]) => !p.bet).length };
    st.history.push({ day: st.day, hot, rumor: st.ev.g, inv, mul: mul.map((x) => +x.toFixed(2)) });
    st.phase = "result"; st.deadline = 0;
  }
  function ranking(st) {
    const rows = named(st).map(([t, p]) => ({ t, n: p.name, s: p.score || 0, b: p.best || 0 })).sort((x, y) => y.s - x.s || y.b - x.b);
    rows.forEach((r) => { r.rank = 1 + rows.filter((x) => x.s > r.s || (x.s === r.s && x.b > r.b)).length; });
    return rows;
  }

  /* ---------- 선생님 화면 ---------- */
  function board(st, n) {
    const rows = ranking(st).slice(0, n || 8);
    return `<div class="card lead"><h3>💰 남긴 이익 순위</h3>${rows.map((r) => `<div class="lr"><b>${r.rank}</b><span>${esc(r.n)}</span><span data-n="hs-${esc(r.n)}">${fmt(r.s)}</span></div>`).join("") || '<div class="muted">아직 없음</div>'}</div>`;
  }
  /* 장터 가게 네 곳: 돈 거는 동안엔 '?', 장이 파하면 몰린 돈 → 팔린 값과 배수 */
  function stalls(st) {
    const R2 = st.phase === "result" ? st.res : null;
    return `<div class="stalls">${GOODS.map((G, g) => {
      const d = 0.3 + g * 0.6;
      let body = `<div class="sq">?</div><div class="sl muted">장이 파하면 값이 드러나오</div>`;
      if (R2) body = `<div class="mul ${R2.mul[g] >= 1 ? "up" : "down"}">${R2.inv[g] ? `× ${R2.mul[g].toFixed(1)}` : "–"}</div>
          <div class="sl">${R2.inv[g] ? `몰린 돈 <b>${R2.inv[g]}</b>냥 → 팔린 값 <b>${R2.pot[g]}</b>냥` : `아무도 안 삼 · 팔린 값 ${R2.pot[g]}냥`}</div>
          ${R2.hot === g ? `<span class="chip on">오늘 가장 잘 팔림</span>` : ""}${R2.corner[g] ? `<span class="chip corner2">👑 ${esc(R2.corner[g])} 매점!</span>` : ""}`;
      return `<div class="stall ${R2 && R2.hot === g ? "hot" : ""} ${R2 ? "pop" : ""}" ${R2 ? `style="animation-delay:${d}s" data-sfx="${R2.mul[g] >= 1.5 ? "coin" : R2.mul[g] < 1 && R2.inv[g] ? "bad" : "flip"}" data-sfxd="${d}"` : ""}>
        <div class="aw"></div><div class="si">${G.i}</div><div class="sn">${G.at} ${G.n}</div>${body}</div>`;
    }).join("")}</div>`;
  }
  function render(st, api) {
    let h = "";
    if (st.phase === "lobby") {
      const ps = Object.entries(st.players);
      h = `<div class="hhead"><div><div class="htitle serif">허생의 장사</div><div class="hsub"><span class="srctag">〈허생전〉</span> 만 냥으로 나라의 장을 흔들다 — 어디에 돈을 걸 것인가?</div></div>
        <div style="text-align:right;line-height:2.4"><span class="muted">장날 </span>${[4, 6].map((n) => `<button class="hbtn ${st.days === n ? "red" : "ghost"}" data-act="days" data-n="${n}">${n}번</button>`).join(" ")}
          &nbsp;<span class="muted">고민 시간 </span>${[45, 60, 90].map((n) => `<button class="hbtn ${st.sec === n ? "red" : "ghost"}" data-act="sec" data-n="${n}">${n}초</button>`).join(" ")}
          <div class="hint">예상 진행 약 ${st.days === 4 ? 9 : 13}분 (규칙 설명 제외)</div></div></div>
        <div class="hrow"><div class="card" style="text-align:center"><div class="qr">${APP.qrSvg(api.url)}</div><div class="muted" style="margin-top:.6vw">한 사람에 폰 하나 — QR을 찍고<br><b>자기 이름</b>을 적어 들어오세요</div><div class="code">${esc(api.code)}</div></div>
        <div style="flex:1"><div class="card"><h3>장터에 모인 장사꾼 ${named(st).length}명</h3><div class="chips">${ps.map(([t, p]) => APP.nameChip(t, p.needName ? "" : p.name, api.online(t), true)).join("") || '<span class="muted">아직 아무도 없어요</span>'}</div>
          <div class="hint" style="margin-top:.5vw">이름 옆 ✎ = 이름 다시 쓰게 하기 · ✕ = 내보내기 · 늦게 온 사람은 다음 장날부터 함께해요</div></div>
          <div class="card" style="margin-top:1.2vw"><h3>규칙 한눈에</h3><p>• 장날마다 밑천 <b>100냥</b>을 ${GOODS.map((G) => G.i + G.n).join("·")}에 나눠 겁니다. 안 건 돈은 그대로 돌아옵니다.<br>
            • 물건마다 그날 <b>팔린 값</b>을 그 물건에 돈을 건 사람들이 건 만큼 나눠 가집니다. <b>남들이 몰리면 몫이 줄고, 안 몰린 곳에 수요가 터지면 대박</b>.<br>
            • TV의 <b>소문</b>은 모두가 알고, 폰의 <b>귀띔</b>은 나만 압니다. 둘 다 가끔 틀립니다. 한 물건에 몰린 돈의 40% 이상을 혼자 대면 <b>👑 매점</b> — 이익 1.5배.</p></div>
          <div class="actrow" style="text-align:right;margin-top:1.2vw"><button class="hbtn big red" data-act="start" ${named(st).length >= 3 ? "" : "disabled"}>장 열기</button></div></div></div>`;
    } else if (st.phase === "end") {
      const rows = ranking(st); const top = rows.filter((r) => r.rank <= 3);
      const H = st.history;
      h = `<div class="hhead"><div class="htitle serif">허생의 장사 — 장이 모두 파했소</div></div>
        <div class="hrow"><div class="card" style="flex:1.2;text-align:center"><div class="podium">${[2, 1, 3].map((k) => { const ws = top.filter((r) => r.rank === k); return ws.length ? `<div class="pd p${k}"><div class="pn">${ws.map((r) => esc(r.n)).join("<br>")}</div><div class="pb">${k}위<br><small>${fmt(ws[0].s)}</small></div></div>` : ""; }).join("")}</div></div>
          <div style="flex:1">${board(st, 10)}</div></div>
        <div class="card" style="margin-top:1vw"><h3>장날마다 있었던 일</h3>${H.map((x) => `<span class="chip">${x.day}번째 장: 소문 ${GOODS[x.rumor].i} → 실제로 잘 팔린 것 ${GOODS[x.hot].i} · 가장 많이 몰린 곳 ${GOODS[x.inv.indexOf(Math.max(...x.inv))].i}</span>`).join(" ")}</div>
        <div class="card" style="margin-top:1vw"><h3>이야기해 봅시다</h3><p>① 소문이 돈 물건에 사람들이 몰리면 어떤 일이 생겼나요? 귀띔과 소문 가운데 무엇을 더 믿었나요?<br>② 허생은 만 냥으로 과일과 말총을 모두 사들여 값을 열 배로 올립니다. 오늘 '매점'에 성공한 사람은 어떻게 했나요?<br>③ 허생은 "만 냥으로 나라 경제가 흔들린다"며 탄식합니다. 작가 박지원이 이 장면으로 비판하려 한 것은 무엇일까요?</p></div>
        <div class="actrow" style="text-align:right;margin-top:1vw"><button class="hbtn big red" data-act="again">🔁 한 판 더</button></div>`;
    } else {
      const n = named(st).length, done = named(st).filter(([, p]) => p.bet).length;
      let main = "", btn = "";
      if (st.phase === "buy") {
        main = `<div class="rumor" data-sfx="whoosh"><div class="muted" style="font-size:1.1vw">📢 장터에 도는 소문</div><div class="rtxt serif">"${esc(st.ev.t)}"</div><div class="muted" style="font-size:1vw">소문은 맞을 때가 많지만, 늘 맞지는 않소</div></div>
          <div class="decbox"><div style="font-size:1.6vw;font-weight:900">🤫 폰으로 100냥을 네 가게에 나눠 거시오 <span class="muted" style="font-size:1.1vw;font-weight:600">(폰에는 나만 아는 귀띔이 와 있소)</span></div>
          ${st.deadline ? `<div class="timer" data-deadline="${st.deadline}">${APP.fmtTime(st.deadline - Date.now())}</div>` : ""}<div class="muted">${done}/${n}명 냄 · 안 내면 100냥을 그대로 쥐고 있는 것으로 칩니다</div></div>`;
        btn = st.deadline ? `${done < n ? `<button class="hbtn ghost" data-act="more">⏱ 시간 +30초</button> ` : ""}<button class="hbtn ghost" data-act="settle">지금 장 마감</button>` : `<button class="hbtn big red" data-act="timer">⏱ ${st.sec}초 시작</button> <button class="hbtn ghost" data-act="settle">바로 마감</button>`;
      } else if (st.phase === "result") {
        const R2 = st.res;
        main = `<div class="big-msg" style="font-size:2.4vw">🏪 ${st.day}번째 장이 파했소</div>
          <p style="font-size:1.3vw;margin:.3vw 0 0">소문은 "${esc(st.ev.t)}" — 실제로 가장 잘 팔린 것은 <b>${GOODS[R2.hot].i} ${GOODS[R2.hot].n}</b></p>
          <p class="pop" style="animation-delay:2.8s;font-size:1.3vw;margin:.3vw 0 0">오늘 가장 많이 남긴 사람: ${R2.rows.slice(0, 3).filter((r) => r.gain > 0).map((r) => `<b>${esc(r.n)}</b> ${sgn(r.gain)}냥`).join(" · ") || "없음"}</p>`;
        btn = st.day >= st.days ? `<button class="hbtn big red" data-act="end">🏆 최종 결과</button>` : `<button class="hbtn big red" data-act="next">🏪 ${st.day + 1}번째 장 열기</button>`;
      }
      h = `<div class="hhead"><div><span class="phase">${st.day}/${st.days}번째 장</span> <span class="htitle serif" style="margin-left:1vw">허생의 장사</span></div>
          ${APP.stepper(["📢 소문 듣고 몰래 돈 걸기", "🏪 장 파함 · 값 공개"], st.phase === "buy" ? 0 : 1, [st.day, st.days], `장사꾼 ${n}명`)}</div>
        <div class="hrow" style="margin-top:.8vw"><div style="flex:3;min-width:0"><div class="card" style="text-align:center">${main}</div>${stalls(st)}</div>
          <div style="flex:1">${board(st)}</div></div>
        <div class="actrow" style="text-align:right;margin-top:1vw">${btn}</div>`;
    }
    return h + `<div class="topbar"><button class="hbtn ghost" data-act="new">새 게임</button></div>`;
  }

  function tick(st) {
    if (st.phase === "buy") {
      const P = named(st);
      if ((st.deadline && Date.now() > st.deadline) || (P.length && P.every(([, p]) => p.bet))) { settle(st); return true; }
    }
    return false;
  }
  function hostAction(st, act, d, api) {
    if (act === "new") { api.newGame(); return false; }
    if (st.phase === "lobby") {
      if (act === "days") { st.days = Number(d.n) === 4 ? 4 : 6; return; }
      if (act === "sec") { st.sec = [45, 60, 90].includes(Number(d.n)) ? Number(d.n) : 60; return; }
      if (act === "rename" || act === "kick") return APP.lobbyAct(st, act, d) ? undefined : false;
      if (act === "start" && named(st).length >= 3) { startGame(st); return; }
      return false;
    }
    if (act === "timer" && st.phase === "buy" && !st.deadline) { st.deadline = Date.now() + st.sec * 1000; return; }
    if (act === "settle" && st.phase === "buy") { settle(st); return; }
    if (act === "more" && st.phase === "buy" && st.deadline) { st.deadline = Math.max(st.deadline, Date.now()) + 30000; return; }
    if (act === "next" && st.phase === "result" && st.day < st.days) { newDay(st); return; }
    if (act === "end" && st.phase === "result" && st.day >= st.days) { st.phase = "end"; return; }
    if (act === "again" && st.phase === "end") { startGame(st); return; }
    return false;
  }
  const make = () => ({ name: "", score: 0, best: 0, corners: 0, bet: null, tip: null });
  function onMessage(st, tok, m, api) {
    if (m.t === "rejoin") return APP.rejoin(st, tok, m, make) ? undefined : false;
    if (m.t === "hello") { const p = APP.hello(st, tok, m, make); return p === "kicked" ? false : undefined; }
    const p = st.players[tok]; if (!p || !p.name || p.needName) return false;
    if (m.t === "bet" && st.phase === "buy" && p.tip) { const b = parseBet(m); if (!b) return false; p.bet = b; return; }
    return false;
  }
  function tokens(st) { return Object.keys(st.players).concat(Object.keys(st.kicked || {})); }

  /* ---------- 학생 폰 ---------- */
  function view(st, tok) {
    const b = APP.viewBase(st, tok); if (b) return b;
    const p = st.players[tok]; if (!p) return { s: "wait" };
    const v = { s: st.phase, day: st.day, days: st.days, score: p.score || 0, left: st.deadline ? st.deadline - Date.now() : 0, joined: !!p.tip };
    if (st.phase === "buy" && p.tip) { v.tip = p.tip; v.bet = p.bet; v.ev = st.ev ? st.ev.t : ""; }
    if (st.phase === "result" && st.res) { const r = st.res.rows.find((x) => x.k === tok); if (r) { v.gain = r.gain; v.bet = r.bet; v.mul = st.res.mul.map((x) => +x.toFixed(1)); } }
    if (st.phase === "result" || st.phase === "end") { const r = ranking(st).find((x) => x.t === tok); if (r) { v.rank = r.rank; v.of = named(st).length; } }
    return v;
  }
  function phone(v) {
    if (!v || ["wait", "kicked", "needName"].includes(v.s)) return `<div class="ph"><div class="wait">연결 중…</div></div>`;
    if (v.s === "lobby") return `<div class="ph"><h1>입장 완료!</h1><p>장날마다 이 폰으로 <b>100냥을 어디에 걸지</b> 정해요.</p><p class="muted">폰에 오는 귀띔은 나만 아는 정보예요. 보여 주든 숨기든 자유!</p></div>`;
    const top = `<div class="pcard"><div class="stat"><span>💰 지금까지 남긴 이익</span><b>${fmt(v.score)}</b></div></div>`;
    if (v.s === "end" && !v.rank) return `<div class="ph"><div class="wait">장이 모두 파했어요. 화면을 보세요.</div></div>`;
    if (v.s === "end") return `<div class="ph">${top}<div class="pcard role"><div class="muted">최종 순위</div><div class="rn">${v.rank}위 <small>/ ${v.of}명</small></div></div><p class="muted" style="text-align:center">화면을 보며 이야기해 보세요.</p></div>`;
    const head = `<div class="muted" style="text-align:center">🏪 ${v.day}/${v.days}번째 장</div>`;
    if (v.s === "buy" && v.tip) {
      const T = v.tip, G = GOODS[T.g], b = v.bet || [0, 0, 0, 0];
      return `<div class="ph">${head}
        <div class="pcard tip"><div class="muted">🤫 나만 아는 귀띔</div><div style="font-size:19px;font-weight:800;margin-top:4px">"${G.i} ${G.n} 값이 ${T.up ? "<span style='color:var(--red)'>크게 오른다</span>" : "<span style='color:var(--blue)'>바닥이란다</span>"}더라"</div><div class="muted" style="font-size:13px">귀띔은 네 번에 세 번쯤 맞아요</div></div>
        <div class="pcard"><div style="display:flex;justify-content:space-between"><b>100냥 나눠 걸기</b><span>남은 돈 <b id="left">${100 - b.reduce((x, y) => x + y, 0)}</b>냥</span></div>
          ${GOODS.map((G2, g) => `<div class="gr"><span class="gn">${G2.i} ${G2.n}</span><button class="pbtn sm" data-g="${g}" data-d="-10">−</button><input id="g${g}" type="number" readonly value="${b[g]}"><button class="pbtn sm" data-g="${g}" data-d="10">+</button><button class="pbtn sm" data-g="${g}" data-d="all">다</button></div>`).join("")}
          <button class="pbtn green" style="font-size:20px;padding:16px;margin-top:8px" data-send="bet" data-inputs="g0,g1,g2,g3">${v.bet ? "✅ 냈어요 · 다시 내기" : "📦 이대로 걸기"}</button>
          <div class="muted" style="font-size:13px;text-align:center">${v.bet ? `낸 것: ${GOODS.map((G2, g) => (v.bet[g] ? `${G2.i}${v.bet[g]}` : "")).filter(Boolean).join(" ") || "아무것도 안 걺"} · 마감 전엔 바꿀 수 있어요` : "안 건 돈은 그대로 돌아와요 (이익 0)"}</div></div>
        ${v.left > 0 ? `<p class="muted" style="text-align:center">남은 시간 <span class="timer small" data-deadline="${Date.now() + v.left}">${APP.fmtTime(v.left)}</span></p>` : ""}</div>`;
    }
    if (v.s === "buy") return `<div class="ph">${head}${top}<div class="wait">이번 장은 구경만! 다음 장날부터 함께해요.</div></div>`;
    if (v.s === "result" && v.gain != null) {
      return `<div class="ph">${head}${top}<div class="pcard" style="text-align:center"><div class="muted">이번 장 결과</div><div style="font-size:34px;font-weight:900;color:${v.gain >= 0 ? "var(--green)" : "var(--red)"}">${sgn(v.gain)}냥</div>
        <div class="muted">${GOODS.map((G2, g) => (v.bet[g] ? `${G2.i}${v.bet[g]}냥 × ${v.mul[g]}` : "")).filter(Boolean).join(" · ") || "아무것도 안 걸었어요"}</div></div>
        ${v.rank ? `<div class="wait">지금 <b>${v.rank}위</b> / ${v.of}명</div>` : ""}</div>`;
    }
    return `<div class="ph">${head}${top}<div class="wait">화면을 보세요</div></div>`;
  }
  function afterPhone(root) {
    const ins = [0, 1, 2, 3].map((g) => root.querySelector("#g" + g)); if (!ins[0]) return;
    const left = root.querySelector("#left");
    const sum = () => ins.reduce((a, x) => a + (Number(x.value) || 0), 0);
    const upd = () => { if (left) left.textContent = 100 - sum(); };
    root.querySelectorAll("[data-g]").forEach((b) => { b.onclick = () => {
      const x = ins[Number(b.dataset.g)], cur = Number(x.value) || 0, free = 100 - sum();
      x.value = b.dataset.d === "all" ? cur + free : Math.max(0, Math.min(cur + free, cur + Number(b.dataset.d)));
      upd(); const s = root.querySelector("[data-send=bet]"); if (s) s.classList.remove("sent");
    }; });
    upd();
  }

  function rules(st) {
    return [
      { t: "🏪 허생의 장사 — 무엇을 겨루나", b: `<p class="big">가난한 선비 허생은 부자 변씨에게 만 냥을 빌려 장사에 나섭니다.</p>
        <div class="ex">장날은 <b>${st.days || 6}번</b>. 장날마다 밑천 <b>100냥</b>을 새로 받아 물건에 겁니다. 장날마다 <b>남긴 이익</b>을 모두 더해 가장 많은 사람이 이깁니다. (밑천은 갚으니 점수에 안 들어감)</div>` },
      { t: "📦 돈을 걸면 어떻게 되나", b: `<p>물건: ${GOODS.map((G) => `${G.i} ${G.n}`).join(" · ")}. 10냥 단위로 나눠 걸고, 안 건 돈은 그대로 돌아옵니다.</p>
        <div class="ex">장이 파하면 물건마다 그날 <b>팔린 값</b>이 공개됩니다. 그 돈을 <b>그 물건에 건 사람들이 건 만큼 나눠</b> 가집니다.</div>
        <table style="margin-top:1vw"><tr><td style="width:40%">과일에 몰린 돈 200냥, 팔린 값 600냥</td><td>→ 건 돈의 <b>3배</b>를 돌려받음 (10냥 걸었으면 30냥, 이익 +20)</td></tr>
        <tr><td>소금에 몰린 돈 800냥, 팔린 값 400냥</td><td>→ 건 돈의 <b>절반</b>만 돌려받음 (10냥 걸었으면 5냥, 이익 −5)</td></tr></table>
        <p class="muted" style="margin-top:.6vw">한 물건에서 돌려받는 돈은 건 돈의 최대 ${R.cap}배까지입니다.</p>` },
      { t: "📢 소문과 🤫 귀띔", b: `<table><tr><td style="width:24%"><b>소문</b></td><td>TV에 뜹니다. 모두가 압니다. 맞을 때가 많지만 늘 맞지는 않습니다.</td></tr>
        <tr><td><b>귀띔</b></td><td>내 폰에만 옵니다. 물건 하나가 "크게 오른다 / 바닥이다". <b>네 번에 세 번쯤</b> 맞습니다.</td></tr></table>
        <div class="ex">모두가 소문을 믿고 한 물건에 몰리면, 그 물건이 잘 팔려도 나눠 가질 몫이 줄어듭니다. <b>남들이 어디로 몰릴지</b>까지 생각하세요.</div>` },
      { t: "👑 매점 — 허생처럼", b: `<p class="big">허생은 안성에서 과일을 몽땅 사들여 값을 열 배로 올렸습니다.</p>
        <div class="ex">어떤 물건에 몰린 돈의 <b>40% 이상</b>을 혼자 댄 사람은 '매점'에 성공합니다. 그 물건에서 이익이 나면 이익이 <b>1.5배</b>가 됩니다.</div>
        <p style="margin-top:1vw">⏱ 고민 시간은 <b>${st.sec || 60}초</b>. 안 내면 100냥을 그대로 쥐고 있는 것(이익 0)으로 칩니다.</p>` },
    ];
  }

  APP.games.heosaeng = { title: "허생의 장사", init, render, hostAction, onMessage, tokens, view, phone, tick, rules, afterPhone, R, GOODS };
})();
