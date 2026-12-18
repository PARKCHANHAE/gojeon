/* 토끼의 간 — 무리 대항 허세·간파 (라이어 다이스형)
   · 학생마다 조개 몇 개를 받음. 조개 속: 새우·물고기·문어·게·소라 / 🫀 토끼 간(아무것으로나 셈)
   · 같은 무리끼리는 서로의 조개를 폰으로 볼 수 있음. 다른 무리 것은 모름.
   · 차례가 된 무리의 대표가 "용궁 전체에 ○가 N개 이상 있소!"를 올려 부르거나 "거짓말이오!"를 외침
   · 거짓말이오 → 모두 공개. 틀린 쪽 무리가 '틀린 만큼' 조개를 잃음(최대 R.maxLoss). 조개가 다 떨어진 무리는 탈락
   · 정해진 판 수가 끝나면 조개가 가장 많은 무리가 이김
*/
(function () {
  const { esc } = APP;
  const FACES = [
    { i: "🦐", n: "새우" }, { i: "🐟", n: "물고기" }, { i: "🐙", n: "문어" }, { i: "🦀", n: "게" }, { i: "🐚", n: "소라" },
    { i: "🫀", n: "토끼 간" },
  ];
  const WILD = 5;
  const TEAMS = [
    { n: "자라네", i: "🐢" }, { n: "문어네", i: "🐙" }, { n: "잉어네", i: "🎏" }, { n: "메기네", i: "🐡" }, { n: "도미네", i: "🐠" }, { n: "가자미네", i: "🪸" },
  ];
  const R = { maxLoss: 3, turnSec: 40, exactBack: 1 };

  function init() {
    return { phase: "lobby", players: {}, kicked: {}, nTeams: 0, rounds: 6, teams: [], round: 0, bid: null, turn: 0, rep: {}, log: [], deadline: 0, last: null, history: [], start: 0 };
  }
  const named = (st) => Object.entries(st.players).filter(([, p]) => p.name && !p.needName);
  const members = (st, ti) => named(st).filter(([, p]) => p.team === ti).map(([k]) => k);
  const alive = (st) => st.teams.map((t, i) => i).filter((i) => st.teams[i].shells > 0 && members(st, i).length);
  const autoTeams = (n) => (n <= 9 ? 3 : n <= 16 ? 4 : n <= 24 ? 5 : 6);
  const fname = (f) => `${FACES[f].i} ${FACES[f].n}`;
  const totalShells = (st) => alive(st).reduce((a, i) => a + st.teams[i].shells, 0);

  function startGame(st) {
    const ps = APP.shuffle(named(st).map(([k]) => k));
    const nT = st.nTeams || autoTeams(ps.length);
    const per = ps.length / nT;
    const start = Math.max(4, Math.min(12, Math.round(Math.max(2, 60 / ps.length) * per)));   // 반 전체 조개가 50~60개쯤 되게
    st.teams = TEAMS.slice(0, nT).map((t) => ({ n: t.n, i: t.i, shells: 0, lost: 0, calls: 0, good: 0, exact: 0 }));
    ps.forEach((k, i) => { st.players[k].team = i % nT; });
    for (let i = 0; i < nT; i++) st.teams[i].shells = Math.max(4, Math.round(start * members(st, i).length / per));
    st.startShells = st.teams.map((t) => t.shells);
    st.round = 0; st.history = []; st.rep = {}; st.turn = Math.floor(Math.random() * nT);
    newRound(st, st.turn);
  }
  function deal(st) {
    for (const [k, p] of named(st)) p.shells = [];
    for (const i of alive(st)) {
      const ms = APP.shuffle(members(st, i));
      for (let s = 0; s < st.teams[i].shells; s++) st.players[ms[s % ms.length]].shells.push(Math.floor(Math.random() * 6));
    }
  }
  function seatLate(st) {            // 늦게 온 학생은 사람이 가장 적은 무리로
    for (const [k, p] of named(st)) if (p.team == null || !st.teams[p.team]) {
      const A = st.teams.map((t, i) => i).filter((i) => st.teams[i].shells > 0); if (!A.length) return;
      p.team = A.sort((a, b) => members(st, a).length - members(st, b).length)[0];
    }
  }
  function newRound(st, first) {
    st.round++; st.bid = null; st.log = []; st.last = null; seatLate(st);
    deal(st);
    st.turn = alive(st).includes(first) ? first : nextTeam(st, first);
    beginTurn(st);
  }
  function nextTeam(st, from) {
    const A = alive(st); if (!A.length) return from;
    for (let k = 1; k <= st.teams.length; k++) { const j = (from + k) % st.teams.length; if (A.includes(j)) return j; }
    return A[0];
  }
  function beginTurn(st) {
    const ms = members(st, st.turn);
    const r = (st.rep[st.turn] || 0); st.repTok = ms.length ? ms[r % ms.length] : null; st.rep[st.turn] = r + 1;
    st.phase = "turn"; st.sug = {};
    st.deadline = Date.now() + R.turnSec * 1000 + (st.log.length ? 0 : 3000);   // 판 첫 차례는 장면 표지(3초)만큼 더 줌
  }
  // 같은 무리 학생들의 의견: "call" 또는 물건 번호 0~4
  function sugTally(st) { const c = {}; for (const [k, x] of Object.entries(st.sug || {})) if (st.players[k] && st.players[k].team === st.turn) c[x] = (c[x] || 0) + 1; return c; }
  const sugText = (c) => Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k === "call" ? "🙅 거짓말" : FACES[k].i}${n}`).join(" · ");
  const canRaise = (b, cnt, face) => face >= 0 && face < WILD && cnt >= 1 && (!b || cnt > b.cnt || (cnt === b.cnt && face > b.face));
  function minRaise(st, face) { const b = st.bid; if (!b) return 1; return face > b.face ? b.cnt : b.cnt + 1; }
  function raise(st, cnt, face) {
    if (!canRaise(st.bid, cnt, face) || cnt > totalShells(st)) return false;
    st.bid = { cnt, face, team: st.turn, by: st.players[st.repTok] ? st.players[st.repTok].name : "" };
    st.log.push(st.bid); st.turn = nextTeam(st, st.turn); beginTurn(st); return true;
  }
  function count(st, f) { let c = 0; for (const [, p] of named(st)) for (const s of p.shells || []) if (s === f || s === WILD) c++; return c; }
  function call(st) {
    const b = st.bid; if (!b) return false;
    const caller = st.turn, actual = count(st, b.face), ok = actual >= b.cnt;     // ok: 부른 쪽이 맞음
    const loser = ok ? caller : b.team;
    const lossFinal = ok ? 1 : Math.min(R.maxLoss, b.cnt - actual);         // 거짓말이오가 틀리면 1개, 허세가 들키면 모자란 만큼(최대 R.maxLoss)
    const T = st.teams[loser]; const before = T.shells; T.shells = Math.max(0, T.shells - lossFinal); T.lost += before - T.shells;
    st.teams[caller].calls++; if (!ok) st.teams[caller].good++;
    let back = 0;
    if (ok && actual === b.cnt) { const B = st.teams[b.team]; const cap = st.startShells[b.team]; if (B.shells < cap) { B.shells += R.exactBack; back = R.exactBack; } B.exact++; }
    st.last = { bid: b, caller, actual, ok, loser, loss: before - T.shells, back, out: T.shells === 0 };
    st.history.push({ round: st.round, bid: b, caller, actual, ok, loser, loss: before - T.shells });
    st.phase = "reveal"; st.deadline = 0; return true;
  }
  function ranking(st) {
    const rows = st.teams.map((t, i) => ({ i, t, s: t.shells, g: t.good })).sort((a, b) => b.s - a.s || b.g - a.g);
    rows.forEach((r) => { r.rank = 1 + rows.filter((x) => x.s > r.s || (x.s === r.s && x.g > r.g)).length; });
    return rows;
  }

  /* ---------- 선생님 화면 ---------- */
  const shellRow = (arr, f) => arr.map((s) => `<span class="sh ${f != null && (s === f || s === WILD) ? "hit" : f != null ? "miss" : ""}">${FACES[s].i}</span>`).join("");
  function teamBar(st) {
    return `<div class="tbar">${st.teams.map((t, i) => { const out = t.shells === 0, on = st.phase === "turn" && st.turn === i, bidder = st.bid && st.bid.team === i;
      return `<div class="tb ${on ? "on" : ""} ${out ? "out" : ""}"><div class="ti">${t.i}</div><div class="tn">${esc(t.n)}${bidder ? ' <small class="muted">부른 무리</small>' : ""}</div>
        <div class="ts" data-n="ts-${i}">${out ? "탈락" : `🐚 ${t.shells}`}</div><div class="muted" style="font-size:.9vw">${members(st, i).length}명</div></div>`; }).join("")}</div>`;
  }
  function bidBig(b, st) {
    if (!b) return `<div class="muted" style="font-size:1.1vw;font-weight:700">지금 부른 말</div><div class="big-msg">아직 아무도 부르지 않았소</div><p style="font-size:1.3vw;margin:.2vw 0 0">"용궁 전체에 ○가 몇 개 이상 있소!" 하고 불러 주시오.</p>`;
    return `<div class="muted" style="font-size:1.1vw;font-weight:700">지금 부른 말</div><div class="bidline" data-k="bid${st.round}-${st.log.length}" data-sfx="pop"><span class="bidn">${b.cnt}</span><span class="bidf">${FACES[b.face].i}</span></div>
      <div style="font-size:1.6vw;font-weight:800">"용궁 전체에 <b>${FACES[b.face].n}</b>가 <b>${b.cnt}개</b> 이상 있소!" <span class="muted" style="font-weight:600">— ${esc(st.teams[b.team].n)}</span></div>`;
  }
  function render(st, api) {
    let h = "";
    if (st.phase === "lobby") {
      const ps = Object.entries(st.players), n = named(st).length, nT = st.nTeams || autoTeams(n);
      h = `<div class="hhead"><div><div class="htitle serif">토끼의 간</div><div class="hsub"><span class="srctag">〈토끼전〉</span> "간은 육지에 두고 왔소" — 누가 허세를 부리고 누가 간파할까?</div></div>
        <div style="text-align:right;line-height:2.4"><span class="muted">무리 수 </span>${[0, 3, 4, 5, 6].map((k) => `<button class="hbtn ${st.nTeams === k ? "red" : "ghost"}" data-act="nteams" data-n="${k}">${k ? k + "무리" : "자동(" + autoTeams(n) + ")"}</button>`).join(" ")}
          &nbsp;<span class="muted">판 수 </span>${[6, 8].map((k) => `<button class="hbtn ${st.rounds === k ? "red" : "ghost"}" data-act="rounds" data-n="${k}">${k}판</button>`).join(" ")}
          <div class="hint">예상 진행 약 ${st.rounds === 6 ? 21 : 28}분 (규칙 설명 제외) · 무리는 시작할 때 자동으로 나뉩니다</div></div></div>
        <div class="hrow"><div class="card" style="text-align:center"><div class="qr">${APP.qrSvg(api.url)}</div><div class="muted" style="margin-top:.6vw">한 사람에 폰 하나 — QR을 찍고<br><b>자기 이름</b>을 적어 들어오세요</div><div class="code">${esc(api.code)}</div></div>
        <div style="flex:1"><div class="card"><h3>용궁에 모인 사람 ${n}명 <span class="muted" style="font-size:1.1vw">→ ${nT}무리</span></h3><div class="chips">${ps.map(([t, p]) => APP.nameChip(t, p.needName ? "" : p.name, api.online(t), true)).join("") || '<span class="muted">아직 아무도 없어요</span>'}</div>
          <div class="hint" style="margin-top:.5vw">이름 옆 ✎ = 이름 다시 쓰게 하기 · ✕ = 내보내기</div></div>
          <div class="card" style="margin-top:1.2vw"><h3>규칙 한눈에</h3><p>• 무리마다 조개를 받습니다. 조개 속에는 🦐🐟🐙🦀🐚 가운데 하나, 가끔 <b>🫀 토끼 간</b>(아무것으로나 셈)이 들어 있습니다.<br>
            • <b>우리 무리 조개만</b> 폰으로 볼 수 있습니다. 차례가 되면 대표가 <b>"용궁 전체에 🦀가 N개 이상 있소!"</b>처럼 더 크게 부르거나 <b>"거짓말이오!"</b>를 외칩니다.<br>
            • 공개해서 틀린 쪽 무리가 조개를 잃습니다. ${st.rounds}판 뒤 조개가 가장 많은 무리가 이깁니다.</p></div>
          <div class="actrow" style="text-align:right;margin-top:1.2vw"><button class="hbtn big red" data-act="start" ${n >= 6 ? "" : "disabled"}>용궁 잔치 시작</button>${n < 6 ? '<div class="hint">6명 이상 모이면 시작할 수 있어요</div>' : ""}</div></div></div>`;
    } else if (st.phase === "end") {
      const rows = ranking(st); const top = rows.filter((r) => r.rank <= 3);
      h = `<div class="hhead"><div class="htitle serif">토끼의 간 — 잔치가 끝났소</div></div>
        <div class="hrow"><div class="card" style="flex:1.2;text-align:center"><div class="podium">${[2, 1, 3].map((k) => { const ws = top.filter((r) => r.rank === k); return ws.length ? `<div class="pd p${k}"><div class="pn">${ws.map((r) => `${r.t.i} ${esc(r.t.n)}`).join("<br>")}</div><div class="pb">${k}위<br><small>🐚 ${ws[0].s}</small></div></div>` : ""; }).join("")}</div></div>
          <div class="card" style="flex:1"><h3>무리별 기록</h3>${rows.map((r) => `<div class="lr"><b>${r.rank}</b><span>${r.t.i} ${esc(r.t.n)}</span><span>🐚 ${r.s} <small class="muted">간파 ${r.t.good}/${r.t.calls} · 딱 맞힘 ${r.t.exact}</small></span></div>`).join("")}</div></div>
        <div class="card" style="margin-top:1vw"><h3>이야기해 봅시다</h3><p>① 우리 무리는 언제 허세를 부렸고, 언제 "거짓말이오!"를 외쳤나요? 무엇을 보고 판단했나요?<br>② 토끼는 "간을 육지에 두고 왔다"는 거짓말로 용궁을 빠져나옵니다. 토끼의 말이 통한 까닭은 무엇일까요?<br>③ 자라와 용왕은 왜 토끼의 말을 믿었을까요? 오늘 게임에서 사람들이 '믿고 싶은 말'을 믿은 순간이 있었나요?</p></div>
        <div class="actrow" style="text-align:right;margin-top:1vw"><button class="hbtn big red" data-act="again">🔁 한 판 더</button></div>`;
    } else {
      const T = st.teams, L = st.last;
      let main = "", btn = "";
      if (st.phase === "turn") {
        const t = T[st.turn], rep = st.repTok && st.players[st.repTok] ? st.players[st.repTok].name : "?";
        main = bidBig(st.bid, st) + `<div class="decbox"><div style="font-size:1.6vw;font-weight:900">지금 ${t.i} <b>${esc(t.n)}</b> 차례 <span class="muted" style="font-weight:600;font-size:1.2vw">— 대표 ${esc(rep)}의 폰으로</span></div>
          <div class="timer" data-deadline="${st.deadline}">${APP.fmtTime(st.deadline - Date.now())}</div>
          ${(() => { const c = sugTally(st), n = Object.values(c).reduce((a, b) => a + b, 0); return `<div style="font-size:1.2vw;margin:.3vw 0">무리 의견 ${n}/${Math.max(0, members(st, st.turn).length - 1)}명${n ? " — " + sugText(c) : ""}</div>`; })()}
          <div class="muted">${st.bid ? "더 크게 부를까, <b>거짓말이오!</b>를 외칠까? · 시간이 다 되면 거짓말이오로 칩니다" : "첫 말을 부르시오 · 시간이 다 되면 가장 작은 수로 부릅니다"}</div></div>`;
        btn = `<details class="tdetail"><summary>대표 폰이 안 될 때 (선생님이 대신)</summary><div style="margin-top:.6vw">
            ${FACES.slice(0, WILD).map((f, i) => `<button class="hbtn ghost" data-act="traise" data-f="${i}" data-c="${minRaise(st, i)}">${f.i}${minRaise(st, i)}</button>`).join(" ")}
            ${st.bid ? `<button class="hbtn red" data-act="tcall">거짓말이오!</button>` : ""} <button class="hbtn ghost" data-act="passrep">대표 바꾸기</button> <button class="hbtn ghost" data-act="more">시간 +20초</button></div></details>`;
      } else if (st.phase === "reveal" && L) {
        const b = L.bid;
        main = `<div class="big-msg" data-sfx="drum">"거짓말이오!" — ${T[L.caller].i} ${esc(T[L.caller].n)}</div>
          <p style="font-size:1.5vw">${T[b.team].i} ${esc(T[b.team].n)}가 부른 것: <b>${FACES[b.face].i} ${FACES[b.face].n} ${b.cnt}개 이상</b></p>
          <div class="reveal">${alive(st).concat(L.out ? [L.loser] : []).filter((v, i, a) => a.indexOf(v) === i).map((i) => `<div class="rv"><div class="rvn">${T[i].i} ${esc(T[i].n)}</div><div>${shellRow(members(st, i).flatMap((k) => st.players[k].shells || []), b.face)}</div></div>`).join("")}</div>
          <div class="count pop" style="animation-delay:1.2s" data-sfx="${L.ok ? "good" : "bust"}" data-sfxd="1.2">세어 보니 <b>${FACES[b.face].i} ${L.actual}개</b> <span class="muted">(🫀 토끼 간 포함)</span></div>
          <div class="big-msg pop" style="animation-delay:1.9s;color:${L.ok ? "var(--green)" : "var(--red)"}">${L.ok ? `${esc(T[b.team].n)}의 말이 참이었소! ${esc(T[L.caller].n)} 조개 −${L.loss}` : `허세가 들통났소! ${esc(T[b.team].n)} 조개 −${L.loss}`}${L.back ? ` · 딱 맞혀서 ${esc(T[b.team].n)} 조개 +${L.back}` : ""}</div>
          ${L.out ? `<p class="pop" style="animation-delay:2.4s;font-size:1.4vw">${T[L.loser].i} ${esc(T[L.loser].n)}는 조개가 다 떨어져 잔치에서 물러나오. 남은 판은 응원으로 함께해요.</p>` : ""}`;
        btn = st.round >= st.rounds || alive(st).length < 2 ? `<button class="hbtn big red" data-act="end">🏆 최종 결과</button>` : `<button class="hbtn big red" data-act="next">🐚 다음 판 (${st.round + 1}/${st.rounds})</button>`;
      }
      const tot = totalShells(st);
      const foot = `<div class="foot-info">용궁 전체 조개 <b>${tot}</b>개 · 한 가지가 나올 몫은 대략 <b>${Math.round(tot / 3)}</b>개 (🫀 토끼 간 포함)</div>`;
      h = `<div class="hhead"><div><span class="phase">${st.round}/${st.rounds}판</span> <span class="htitle serif" style="margin-left:1vw">토끼의 간</span></div>
          ${APP.stepper(["📣 차례대로 더 크게 부르기", "❗ 거짓말이오! · 조개 공개"], st.phase === "turn" ? 0 : 1, [st.round, st.rounds])}</div>
        ${teamBar(st)}
        <div class="hrow" style="margin-top:.8vw"><div style="flex:3"><div class="card" style="text-align:center">${main}${foot}</div></div>
          <div style="flex:1"><div class="card lead"><h3>이번 판 부른 말</h3>${st.log.slice().reverse().slice(0, 7).map((b) => `<div class="lr"><span>${st.teams[b.team].i}</span><span>${esc(st.teams[b.team].n)}</span><span><b>${FACES[b.face].i} ${b.cnt}</b></span></div>`).join("") || '<div class="muted">아직 없음</div>'}</div></div></div>
        <div class="actrow" style="text-align:right;margin-top:1vw">${btn}</div>`;
    }
    return h + `<div class="topbar"><button class="hbtn ghost" data-act="new">새 게임</button></div>`;
  }

  function tick(st) {
    if (st.phase === "turn" && st.deadline && Date.now() > st.deadline) {
      if (st.bid) call(st); else raise(st, 1 + Math.floor(totalShells(st) / 6), Math.floor(Math.random() * WILD));
      return true;
    }
    return false;
  }
  function hostAction(st, act, d, api) {
    if (act === "new") { api.newGame(); return false; }
    if (st.phase === "lobby") {
      if (act === "nteams") { st.nTeams = [0, 3, 4, 5, 6].includes(Number(d.n)) ? Number(d.n) : 0; return; }
      if (act === "rounds") { st.rounds = Number(d.n) === 8 ? 8 : 6; return; }
      if (act === "rename" || act === "kick") return APP.lobbyAct(st, act, d) ? undefined : false;
      if (act === "start" && named(st).length >= 6) { startGame(st); return; }
      return false;
    }
    if (st.phase === "turn") {
      if (act === "traise") return raise(st, Number(d.c), Number(d.f)) ? undefined : false;
      if (act === "tcall") return call(st) ? undefined : false;
      if (act === "passrep") { beginTurn(st); return; }
      if (act === "more") { st.deadline = Math.max(st.deadline, Date.now()) + 20000; return; }
    }
    if (act === "next" && st.phase === "reveal" && st.round < st.rounds && alive(st).length >= 2) { newRound(st, st.last.loser); return; }
    if (act === "end" && st.phase === "reveal") { st.phase = "end"; return; }
    if (act === "again" && st.phase === "end") { startGame(st); return; }
    return false;
  }
  const make = () => ({ name: "", team: null, shells: [] });
  function onMessage(st, tok, m, api) {
    if (m.t === "rejoin") return APP.rejoin(st, tok, m, make) ? undefined : false;
    if (m.t === "hello") { const p = APP.hello(st, tok, m, make); return p === "kicked" ? false : undefined; }
    const p = st.players[tok]; if (!p || !p.name || p.needName) return false;
    if (st.phase === "turn" && m.t === "sug" && p.team === st.turn && tok !== st.repTok) {
      const x = m.v === "call" ? (st.bid ? "call" : null) : Number.isInteger(Number(m.v)) && Number(m.v) >= 0 && Number(m.v) < WILD ? String(Number(m.v)) : null;
      if (x == null) return false; st.sug[tok] = x; return;
    }
    if (st.phase === "turn" && tok === st.repTok) {
      if (m.t === "raise") return raise(st, Number(m.tc), Number(m.tf)) ? undefined : false;
      if (m.t === "call") return call(st) ? undefined : false;
    }
    return false;
  }
  function tokens(st) { return Object.keys(st.players).concat(Object.keys(st.kicked || {})); }

  /* ---------- 학생 폰 ---------- */
  function view(st, tok) {
    const b = APP.viewBase(st, tok); if (b) return b;
    const p = st.players[tok]; if (!p) return { s: "wait" };
    const v = { s: st.phase, round: st.round, rounds: st.rounds, tot: st.teams.length ? totalShells(st) : 0, bid: st.bid, team: p.team };
    if (p.team == null || !st.teams[p.team]) return Object.assign(v, { s: st.phase === "lobby" ? "lobby" : "late" });
    const T = st.teams[p.team];
    v.tn = `${T.i} ${T.n}`; v.tshells = T.shells; v.mine = p.shells || [];
    v.mates = members(st, p.team).filter((k) => k !== tok).map((k) => ({ n: st.players[k].name, s: st.players[k].shells || [] }));
    v.myTurn = st.phase === "turn" && st.turn === p.team; v.isRep = st.phase === "turn" && st.repTok === tok;
    if (st.phase === "turn" && (st.turn === p.team)) { v.sugs = sugText(sugTally(st)); v.mySug = (st.sug || {})[tok] || null; }
    if (st.phase === "turn") { v.turnTeam = `${st.teams[st.turn].i} ${st.teams[st.turn].n}`; v.rep = st.players[st.repTok] ? st.players[st.repTok].name : ""; v.left = st.deadline ? st.deadline - Date.now() : 0; v.minR = FACES.slice(0, WILD).map((f, i) => minRaise(st, i)); }
    if (st.bid) v.bidT = `${st.teams[st.bid.team].i} ${st.teams[st.bid.team].n}`;
    if (st.phase === "reveal" && st.last) { const L = st.last; v.res = { ok: L.ok, actual: L.actual, loser: L.loser === p.team, loss: L.loss, mine: L.loser === p.team, wasCaller: L.caller === p.team, wasBidder: L.bid.team === p.team }; }
    if (st.phase === "end") { const r = ranking(st).find((x) => x.i === p.team); v.rank = r.rank; v.of = st.teams.length; }
    return v;
  }
  const sh = (s, f) => `<span class="sh ${f != null && (s === f || s === WILD) ? "hit" : ""}">${FACES[s].i}</span>`;
  function phone(v) {
    if (!v || ["wait", "kicked", "needName"].includes(v.s)) return `<div class="ph"><div class="wait">연결 중…</div></div>`;
    if (v.s === "lobby") return `<div class="ph"><h1>입장 완료!</h1><p>선생님이 시작하면 무리가 나뉘고, 이 폰에 <b>우리 무리 조개</b>가 보여요.</p><p class="muted">다른 무리에게 폰 화면을 보여 주면 안 돼요!</p></div>`;
    if (v.s === "late") return `<div class="ph"><div class="wait">게임이 이미 시작됐어요. 다음 판부터 함께해요.<br><span class="muted">화면을 보며 응원하세요!</span></div></div>`;
    const f = v.bid ? v.bid.face : null;
    const mine = `<div class="pcard"><div class="muted">${esc(v.tn)} · 우리 무리 조개 ${v.tshells}개</div><div class="shells">${v.mine.map((s) => sh(s, f)).join("") || '<span class="muted">이번 판에는 조개가 없어요</span>'}</div>
      ${v.mates.length ? `<div class="mates">${v.mates.map((m) => `<div><span>${esc(m.n)}</span>${m.s.map((s) => sh(s, f)).join("")}</div>`).join("")}</div>` : ""}
      <div class="muted" style="font-size:13px;margin-top:6px">🫀 토끼 간은 아무것으로나 셈 · 이번 판 용궁 전체 조개 ${v.tot}개</div></div>`;
    const bidTxt = v.bid ? `<div class="pcard" style="text-align:center"><div class="muted">${esc(v.bidT)}가 부른 말</div><div style="font-size:30px;font-weight:900">${FACES[v.bid.face].i} ${v.bid.cnt}개 이상</div></div>` : "";
    if (v.s === "end") return `<div class="ph"><div class="pcard role"><div class="muted">${esc(v.tn)} 최종</div><div class="rn">${v.rank}위 <small>/ ${v.of}무리</small></div><p>조개 ${v.tshells}개</p></div><p class="muted" style="text-align:center">화면을 보며 이야기해 보세요.</p></div>`;
    if (v.s === "reveal" && v.res) {
      const R2 = v.res; const msg = R2.mine ? `😣 우리 무리가 조개 ${R2.loss}개를 잃었어요` : R2.wasCaller || R2.wasBidder ? "🎉 우리 무리가 이겼어요!" : "화면에서 결과를 보세요";
      return `<div class="ph"><div class="muted" style="text-align:center">🐚 ${v.round}/${v.rounds}판 · 공개!</div>${bidTxt}<div class="wait">실제로는 <b>${v.res.actual}개</b><br>${msg}</div>${mine}</div>`;
    }
    if (v.isRep) {
      return `<div class="ph"><div class="muted" style="text-align:center">🐚 ${v.round}/${v.rounds}판 · <b>내가 대표!</b> 무리와 의논해서 정하세요</div>${bidTxt}
        ${v.sugs ? `<div class="pcard" style="text-align:center;background:var(--kp)"><div class="muted">우리 무리 의견</div><div style="font-size:20px;font-weight:800">${v.sugs}</div></div>` : ""}${mine}
        <div class="pcard"><b>더 크게 부르기</b><div class="muted" style="font-size:13px">물건을 고르고 개수를 정하세요 (앞보다 많게, 또는 같은 수면 오른쪽 물건)</div>
          <div class="fsel">${FACES.slice(0, WILD).map((F, i) => `<button class="pbtn fb" data-face="${i}">${F.i}<small>${v.minR[i]}+</small></button>`).join("")}</div>
          <div class="cnt"><button class="pbtn" data-step="-1">−</button><input id="tc" type="number" inputmode="numeric" min="1" max="${v.tot}" value=""><button class="pbtn" data-step="1">+</button></div>
          <input id="tf" type="hidden" value="">
          <button class="pbtn green" style="font-size:20px;padding:16px" data-send="raise" data-inputs="tc,tf">📣 이렇게 부르기</button></div>
        ${v.bid ? `<button class="pbtn red" style="font-size:24px;padding:20px" data-send="call">🙅 거짓말이오!</button>` : ""}
        ${v.left > 0 ? `<p class="muted" style="text-align:center">남은 시간 <span class="timer small" data-deadline="${Date.now() + v.left}">${APP.fmtTime(v.left)}</span></p>` : ""}</div>`;
    }
    if (v.myTurn) return `<div class="ph"><div class="muted" style="text-align:center">🐚 ${v.round}/${v.rounds}판 · 우리 무리 차례!</div>${bidTxt}${mine}
      <div class="pcard"><b>대표 ${esc(v.rep)}에게 의견 보내기</b><div class="muted" style="font-size:13px">대표가 마지막에 정해요. 의견은 대표 폰과 TV에 개수만 보여요.</div>
        <div class="fsel">${FACES.slice(0, WILD).map((F, i) => `<button class="pbtn fb ${v.mySug === String(i) ? "on" : ""}" data-send="sug" data-v="${i}">${F.i}<small>더 부르자</small></button>`).join("")}</div>
        ${v.bid ? `<button class="pbtn red ${v.mySug === "call" ? "sent" : ""}" data-send="sug" data-v="call">🙅 거짓말 같아요</button>` : ""}
        ${v.sugs ? `<div class="muted" style="text-align:center;margin-top:6px">지금까지 의견: ${v.sugs}</div>` : ""}</div></div>`;
    return `<div class="ph"><div class="muted" style="text-align:center">🐚 ${v.round}/${v.rounds}판 · ${esc(v.turnTeam || "")} 차례</div>${bidTxt}${mine}</div>`;
  }
  /* 폰: 물건 고르기·개수 올리고 내리기 (화면을 다시 그려도 값 유지) */
  function afterPhone(root) {
    const tc = root.querySelector("#tc"), tf = root.querySelector("#tf"); if (!tc || !tf) return;
    root.querySelectorAll("[data-face]").forEach((b) => { b.classList.toggle("on", b.dataset.face === tf.value);
      b.onclick = () => { tf.value = b.dataset.face; const min = Number(b.querySelector("small").textContent.replace("+", "")); if (!(Number(tc.value) >= min)) tc.value = min; root.querySelectorAll("[data-face]").forEach((x) => x.classList.toggle("on", x === b)); }; });
    root.querySelectorAll("[data-step]").forEach((b) => { b.onclick = () => { tc.value = Math.max(1, Math.min(Number(tc.max), (Number(tc.value) || 0) + Number(b.dataset.step))); }; });
  }

  function rules(st) {
    return [
      { t: "🐢 토끼의 간 — 무엇을 겨루나", b: `<p class="big">용왕의 병을 고칠 약은 토끼의 간뿐! 용궁 사람들이 무리를 지어 잔치판에서 눈치 싸움을 벌입니다.</p>
        <div class="ex">무리마다 <b>조개</b>를 받습니다. 판이 끝날 때마다 틀린 쪽이 조개를 잃습니다. <b>${st.rounds || 6}판</b> 뒤 조개가 가장 많이 남은 무리가 이깁니다.</div>` },
      { t: "🐚 조개 속에는", b: `<p>${FACES.slice(0, WILD).map((f) => `${f.i} ${f.n}`).join(" · ")} 가운데 하나가 들어 있습니다.</p>
        <div class="ex">가끔 <b>🫀 토끼 간</b>이 나옵니다. 토끼 간은 <b>아무것으로나</b> 셉니다. (게를 셀 때도, 소라를 셀 때도 하나로 침)</div>
        <p style="margin-top:1vw">폰에는 <b>우리 무리 조개</b>만 보입니다. 다른 무리 것은 아무도 모릅니다. 용궁 전체 조개 수는 TV 위쪽에 나옵니다.</p>` },
      { t: "📣 차례가 오면 둘 중 하나", b: `<table><tr><td style="width:32%"><b>더 크게 부르기</b></td><td>"용궁 전체에 🦀 게가 <b>12개 이상</b> 있소!"<br><span class="muted">앞 무리보다 개수를 늘리거나, 같은 개수면 더 오른쪽 물건(${FACES.slice(0, WILD).map((f) => f.i).join("→")})으로</span></td></tr>
        <tr><td><b style="color:var(--red)">거짓말이오!</b></td><td>앞 무리가 부른 말이 거짓이라고 외칩니다. 그러면 모든 조개를 공개해서 셉니다.</td></tr></table>
        <div class="ex">무리의 <b>대표</b>(차례마다 돌아가며 바뀜)가 폰으로 누릅니다. 나머지 무리원은 폰으로 <b>의견</b>(이 물건으로 더 부르자 / 거짓말 같아요)을 보내면 대표 폰에 모입니다. 제한 시간 ${R.turnSec}초.</div>` },
      { t: "⚖️ 공개하면", b: `<table><tr><td style="width:36%">부른 만큼 <b>있으면</b></td><td>"거짓말이오"를 외친 무리가 조개 <b>1개</b>를 잃습니다.<br><span class="muted">딱 그 개수였다면 부른 무리가 조개 1개를 되찾습니다.</span></td></tr>
        <tr><td>부른 만큼 <b>없으면</b></td><td>허세를 부린 무리가 <b>모자란 만큼</b> 조개를 잃습니다 (최대 ${R.maxLoss}개).</td></tr></table>
        <div class="ex">조개를 잃은 무리가 다음 판을 먼저 시작합니다. 조개가 다 떨어진 무리는 잔치에서 물러납니다.</div>` },
    ];
  }

  APP.games.tokki = { title: "토끼의 간", init, render, hostAction, onMessage, tokens, view, phone, tick, rules, afterPhone, R, FACES };
})();
