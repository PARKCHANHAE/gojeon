/* 인당수 항해 — 반 전체 협동 + 숨은 물귀신 (시뮬레이션으로 맞춘 인원표) */
(function () {
  const { esc, shuffle } = APP;
  // 인원별 설정 — 500판×11가지 인원 시뮬레이션으로 맞춤 (선원 승률 45~57%, 일방적인 판 최소화)
  function setup(N) {
    let spies, sizes;
    if (N >= 20) { spies = Math.round(N * 0.2); sizes = [4, 4, 5, 5, 6]; }
    else if (N >= 12) { spies = Math.round(N * 0.22); sizes = [3, 4, 4, 5, 5]; }
    else if (N >= 10) { spies = 3; sizes = [3, 4, 4, 5, 5]; }      // 10~11명: 물귀신 3명 (1만 판 시뮬에서 2명이면 선원 쪽으로 57~61% 기울었음)
    else if (N >= 8) { spies = 2; sizes = [3, 4, 4, 5, 5]; }
    else { spies = 2; sizes = [2, 3, 3, 4, 4]; }
    const need = N >= 10 && N < 12 ? [1, 1, 2, 2, 2] : N >= 20 || (N >= 12 && spies / N >= 0.22) ? [1, 1, 1, 2, 2] : [1, 1, 1, 1, 2];
    return { spies, sizes, need };
  }
  const LEGS = ["남경 포구", "황해 바다", "안개 해협", "용궁 물길", "인당수"];
  const ROLE = { crew: { n: "선원", c: "var(--blue)" }, spy: { n: "물귀신", c: "var(--red)" }, simcheong: { n: "심청", c: "var(--gold)" } };

  const SUS_MAX = 2;
  // 의심 표시: 학생마다 수상한 사람을 익명으로 최대 2명 표시 → TV 탑승자 칸에 👁 개수
  function susCount(st) { const c = {}; for (const [k, arr] of Object.entries(st.sus || {})) if (st.players[k] && st.players[k].role) for (const t of arr) c[t] = (c[t] || 0) + 1; return c; }
  function init() { return { phase: "lobby", sus: {}, players: {}, kicked: {}, order: [], leg: 0, results: [], cap: -1, proposal: [], votes: {}, rejects: 0, cards: {}, last: null, storm: null, assassin: null, winner: null, cfg: null, log: [], deadline: 0 }; }
  const alive = (st) => st.order.filter((t) => st.players[t].alive);
  const voters = (st) => st.order.slice();      // 바다에 빠진 사람도 찬반 투표는 계속함
  const nm = (st, t) => (st.players[t] ? st.players[t].name : "?");
  const legNeed = (st) => st.cfg.need[st.leg];
  const legSize = (st) => Math.min(st.cfg.sizes[st.leg], alive(st).length);

  function start(st) {
    const toks = Object.keys(st.players).filter((t) => st.players[t].name && !st.players[t].needName);
    for (const t of Object.keys(st.players)) if (!toks.includes(t)) { st.players[t].late = true; st.players[t].alive = false; }   // 이름을 안 적은 폰은 구경
    const N = toks.length; st.cfg = setup(N);
    const sh = shuffle(toks);
    sh.forEach((t, i) => { st.players[t].role = i < st.cfg.spies ? "spy" : i === st.cfg.spies ? "simcheong" : "crew"; st.players[t].alive = true; });
    st.order = shuffle(toks); st.phase = "roles"; st.leg = 0; st.results = []; st.cap = Math.floor(Math.random() * N) - 1; st.log = [];
  }
  function nextCaptain(st) {
    const n = st.order.length;
    for (let k = 0; k < n; k++) { st.cap = (st.cap + 1) % n; if (st.players[st.order[st.cap]].alive) break; }
    st.proposal = []; st.votes = {}; st.phase = "propose";
  }
  const captain = (st) => st.order[st.cap];
  function forced(st) { return st.rejects >= 4; }
  function resolveVote(st) {
    const al = voters(st); const yes = al.filter((t) => st.votes[t] === true).length;
    const pass = yes * 2 > al.length;
    st.last = { type: "vote", yes: al.filter((t) => st.votes[t] === true), no: al.filter((t) => st.votes[t] !== true), pass, team: st.proposal.slice(), captain: captain(st) };
    st.phase = "voteResult";
    if (!pass) st.rejects++;
    else st.passInfo = { cap: nm(st, captain(st)), no: st.last.no.map((t) => nm(st, t)) };
  }
  function resolveMission(st) {
    const team = st.proposal; const sabs = team.filter((t) => st.cards[t] === "sab").length;
    const ok = sabs < legNeed(st);
    st.last = { type: "mission", team: team.slice(), sabs, oks: team.length - sabs, ok, need: legNeed(st), deck: shuffle(team.map((t) => st.cards[t] === "sab" ? "sab" : "ok")) };
    st.results.push(ok); st.log.push({ leg: st.leg, team: team.map((t) => nm(st, t)), ok, sabs, cap: (st.passInfo || {}).cap || nm(st, captain(st)), no: (st.passInfo || {}).no || [], forced: !st.passInfo });
    st.passInfo = null;
    st.phase = "missionResult";
  }
  function afterMission(st) {
    const s = st.results.filter((x) => x).length, f = st.results.filter((x) => !x).length;
    if (f >= 3) { st.winner = "spy"; st.phase = "end"; return; }
    if (s >= 3) { st.phase = "assassin"; st.assassin = { target: null, by: null }; return; }
    if (!st.last.ok) { st.phase = "storm"; st.storm = { votes: {} }; return; }
    st.leg++; st.rejects = 0; nextCaptain(st);
  }
  function resolveStorm(st) {
    const tally = {}; for (const [v, t] of Object.entries(st.storm.votes)) if (st.players[v] && st.players[v].alive && st.players[t] && st.players[t].alive) tally[t] = (tally[t] || 0) + 1;
    const max = Math.max(0, ...Object.values(tally));
    const top = Object.keys(tally).filter((t) => tally[t] === max);
    const out = top.length ? top[Math.floor(Math.random() * top.length)] : null;
    if (out) { st.players[out].alive = false; if (st.log.length) st.log[st.log.length - 1].thrown = nm(st, out); }
    st.storm.result = { out, tally, tie: top.length > 1 };
    st.phase = "stormResult";
  }

  /* ---------- 선생님 화면 ---------- */
  /* 뱃길 지도: 남경 포구 → 인당수. 지나온 구간은 순항(돛)·실패(파손)로, 배는 지금 구간에, 끝에는 인당수 소용돌이 */
  const WP = [[150, 92], [470, 62], [790, 94], [1110, 62], [1400, 90]];
  function route(st) {
    const big = !st.log || !st.log.length || st.phase === "roles" || st.phase === "end";
    const H = 160, leg = Math.min(st.leg, 4), stormy = st.phase === "storm" || st.phase === "stormResult";
    const sail = st.phase === "propose" && st.rejects === 0 && st.leg > 0;   // 새 구간에 들어설 때 배가 앞 구간에서 미끄러져 옴
    const path = `M${WP[0][0]} ${WP[0][1]} ` + WP.slice(1).map((p, k) => `Q${(WP[k][0] + p[0]) / 2} ${k % 2 ? 120 : 30} ${p[0]} ${p[1]}`).join(" ");
    let g = `<svg class="seamap ${big ? "big" : ""} ${stormy ? "stormy" : ""}" viewBox="0 0 1600 ${H}" role="img" aria-label="뱃길 지도">
      <defs><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${stormy ? "#5B6B82" : "#DCEBFF"}"/><stop offset="1" stop-color="${stormy ? "#34425A" : "#B9D4FB"}"/></linearGradient></defs>
      <rect width="1600" height="${H}" rx="20" fill="url(#sea)"/>
      ${[38, 98, 148].map((y, k) => `<path class="wv" d="M0 ${y} ${"q25 -8 50 0 ".repeat(1) + "t50 0 ".repeat(34)}" fill="none" stroke="${stormy ? "#7C8AA3" : "#C9DEFB"}" stroke-width="3" style="animation-delay:${-k}s"/>`).join("")}
      <path d="M0 160 L0 110 Q30 80 60 100 Q85 76 115 108 L125 160Z" fill="${stormy ? "#4A5568" : "#E8DCC4"}"/>
      <path d="${path}" fill="none" stroke="${stormy ? "#A0AEC0" : "#7FA6E8"}" stroke-width="4" stroke-dasharray="10 10"/>
      <g transform="translate(${WP[4][0]} ${WP[4][1]})"><circle r="40" fill="${stormy ? "#2D3748" : "#8DB3F0"}" opacity=".6"/><path class="whirl" d="M0 0 m-26 0 a26 26 0 1 1 26 26 a18 18 0 1 1 -18 -18 a10 10 0 1 1 10 10" fill="none" stroke="${stormy ? "#CBD5E0" : "#fff"}" stroke-width="4"/></g>`;
    WP.forEach((p, i) => {
      const r = st.results[i];
      g += `<g transform="translate(${p[0]} ${p[1]})">
        <circle r="17" fill="${r === true ? "#12B76A" : r === false ? "#E5484D" : i === leg && st.phase !== "end" ? "#FFC53D" : "#fff"}" stroke="#fff" stroke-width="4"/>
        <text y="7" class="sm-i">${r === true ? "✓" : r === false ? "✕" : i + 1}</text>
        <text x="26" y="${i % 2 ? -2 : 2}" class="sm-n" text-anchor="start">${LEGS[i]}</text>
        ${st.cfg ? `<text x="26" y="${i % 2 ? 18 : 22}" class="sm-s" text-anchor="start">${st.cfg.sizes[i]}명 출항 · 방해 ${st.cfg.need[i]}장↑ 실패</text>` : ""}</g>`;
    });
    if (st.phase !== "end") {
      const p = WP[leg], q = WP[Math.max(0, leg - 1)];
      g += `<g class="ship ${sail ? "sail" : ""}" style="--sx:${q[0] - p[0]}px;--sy:${q[1] - p[1]}px" transform="translate(${p[0]} ${p[1] - 32})"><g class="bob">
        <path d="M-26 6 L26 6 L18 18 L-18 18Z" fill="#8B5E3C"/><path d="M-2 -34 L-2 6 L-24 6Z" fill="#fff" stroke="#C9D3E0"/><path d="M2 -28 L2 6 L20 6Z" fill="#F4F6F9" stroke="#C9D3E0"/></g></g>`;
    }
    if (stormy) g += `<g class="cloud" transform="translate(${WP[leg][0]} 4)"><ellipse cx="-30" cy="10" rx="48" ry="22" fill="#2D3748"/><ellipse cx="28" cy="6" rx="56" ry="26" fill="#1F2937"/><path class="bolt" d="M6 26 L-8 58 L6 56 L-4 86" stroke="#FFD43B" stroke-width="6" fill="none"/></g>`;
    const fails = st.results.filter((x) => !x).length, oks = st.results.filter((x) => x).length;
    g += `<g transform="translate(1585 28)"><text text-anchor="end" class="sm-hud">순항 ${"●".repeat(oks)}${"○".repeat(3 - oks)}  ·  파손 ${"●".repeat(fails)}${"○".repeat(3 - fails)}</text></g>`;
    return `<div class="smwrap">${g}</svg></div>`;
  }
  function stepOf(st) {
    const P = st.phase, tail = `제안 거부 <b>${st.rejects}</b>/5`;
    if (P === "roles") return APP.stepper(["📜 폰으로 몰래 역할 확인"], 0);
    if (P === "storm" || P === "stormResult") return APP.stepper(["⛈️ 폭풍 — 한 사람을 바다에"], 0);
    if (P === "assassin") return APP.stepper(["🎯 물귀신들이 심청 찾기"], 0);
    const k = { propose: 0, vote: 1, voteResult: 1, mission: 2, missionResult: 3 }[P];
    return APP.stepper(["🧭 선장이 원정대 고르기", "🗳️ 모두 찬반 투표", "⚓ 원정 카드", "📜 결과"], k == null ? -1 : k, null, tail);
  }
  function header(st) {
    const s = st.results.filter((x) => x).length, f = st.results.filter((x) => !x).length;
    return `<div class="hhead"><div><span class="htitle serif">인당수 항해</span> <span class="muted" style="margin-left:1vw">이 배에는 물귀신 <b style="color:var(--red)">${st.cfg.spies}명</b>이 숨어 있소</span></div>
      ${stepOf(st)}</div>` + route(st);
  }
  const tkey = (st) => [st.phase, st.leg, st.cap, st.rejects].join("/");
  function timerHtml(st) { if (st.timerKey !== tkey(st)) return APP.timerBtn({ deadline: 0 }); return APP.timerBtn(st); }
  function capLine(st) {
    const al = st.order.filter((t) => st.players[t].alive); const n = st.order.length; const nx = [];
    for (let k = 1; k <= n && nx.length < 3; k++) { const t = st.order[(st.cap + k) % n]; if (st.players[t].alive && t !== captain(st)) nx.push(t); }
    return `<div class="muted" style="font-size:1.15vw;margin-top:.4vw">다음 선장: ${nx.map((t) => esc(nm(st, t))).join(" → ")} …</div>`;
  }
  function waitingOf(st, list, done, api) {
    const left = list.filter((t) => !done(t));
    if (!left.length) return "";
    if (left.length > 8) return `<div class="muted" style="font-size:1.1vw;margin-top:.3vw">아직 ${left.length}명 남음${left.some((t) => !api.online(t)) ? ` (⚠️ 연결 끊긴 폰 ${left.filter((t) => !api.online(t)).length}대)` : ""}</div>`;
    return `<div class="muted" style="font-size:1.1vw;margin-top:.3vw">아직: ${left.map((t) => esc(nm(st, t)) + (api.online(t) ? "" : "⚠️")).join(", ")}</div>`;
  }
  function board(st) {
    if (!st.log || !st.log.length) return "";
    return `<div class="card board" style="margin-top:1vw"><h3 style="margin-bottom:.3vw">📜 항해 기록판 <span class="muted" style="font-size:.95vw">— 누가 어느 원정대에 있었고, 누가 반대했는지 보며 물귀신을 추리하시오</span></h3>
      <table><tr><th>구간</th><th>결과</th><th>선장</th><th>원정대</th><th>출항에 반대한 사람</th><th>바다로</th></tr>
      ${st.log.map((l) => `<tr><td>${LEGS[l.leg]}</td><td>${l.ok ? "⛵ 순항" : `<b style="color:var(--red)">🌊 실패 (방해 ${l.sabs})</b>`}</td><td>${esc(l.cap || "")}</td><td>${l.team.map(esc).join(", ")}</td>
        <td class="muted">${l.forced ? "(투표 없이 출항)" : l.no && l.no.length ? l.no.map(esc).join(", ") : "없음"}</td><td>${l.thrown ? esc(l.thrown) : ""}</td></tr>`).join("")}</table></div>`;
  }
  function chipsOf(st, list, cls = "", hi, sus) { return `<div class="chips">${list.map((t) => `<span class="chip ${cls} ${st.players[t].alive ? "" : "dead"} ${t === hi ? "on" : ""}">${t === hi ? "🧭 " : ""}${esc(nm(st, t))}${sus && sus[t] ? ` <b class="eye" data-n="sus-${esc(t)}">👁${sus[t]}</b>` : ""}</span>`).join("")}</div>`; }
  function render(st, api) {
    let h = "";
    if (st.phase === "lobby") {
      const toks = Object.keys(st.players).filter((t) => st.players[t].name);
      const cfg = setup(Math.max(1, toks.length));
      h = `<div class="hhead"><div><div class="htitle serif">인당수 항해</div><div class="hsub"><span class="srctag">〈심청전〉</span> 남경 상선에 숨은 물귀신을 찾아 인당수를 건너라</div></div></div>
        <div class="hrow"><div class="card" style="text-align:center"><div class="qr">${APP.qrSvg(api.url)}</div><div class="muted" style="margin-top:.6vw">한 사람에 폰 하나 — QR을 찍고<br><b>자기 이름</b>을 적어 승선하세요</div><div class="code">${esc(api.code)}</div></div>
        <div style="flex:1"><div class="card"><h3>승선한 선원 ${toks.length}명 ${toks.length >= 5 ? `<span class="muted" style="font-size:1.1vw">→ 물귀신 ${cfg.spies}명 · 심청 1명 · 원정대 ${cfg.sizes.join("·")}명</span>` : ""}</h3>
          <div class="chips">${Object.keys(st.players).map((t) => APP.nameChip(t, st.players[t].needName ? "" : nm(st, t), api.online(t), true)).join("") || '<span class="muted">아직 아무도 없어요</span>'}</div>
          <div class="hint" style="margin-top:.5vw">이름 옆 ✎ = 이름 다시 쓰게 하기 · ✕ = 잘못 들어온 폰 내보내기 · 이름을 안 적은 폰은 구경만 해요</div></div>
        <div class="card" style="margin-top:1.2vw"><h3>규칙 한눈에</h3><p>• 폰으로 몰래 역할을 확인합니다. <b style="color:var(--red)">물귀신</b>는 서로를 알고, <b style="color:var(--gold)">심청</b>은 물귀신을 모두 알지만 들키면 안 됩니다.<br>
          • 항해 5구간. 선장이 원정대를 고르면 모두가 찬반 투표 → 원정대는 몰래 <b>순항</b> 또는 <b>방해</b>(물귀신만 가능)를 냅니다.<br>
          • 방해가 기준 이상 나오면 그 구간은 실패. 실패하면 폭풍이 일어 반 전체 투표로 한 명을 바다에 던집니다.<br>
          • 3구간을 무사히 건너면 선원 승리… 단, 마지막에 물귀신들이 심청을 알아맞히면 심청을 물속으로 끌고 갑니다.</p></div>
        <div class="actrow" style="text-align:right;margin-top:1.2vw"><button class="hbtn big red" data-act="start" ${toks.length >= 5 ? "" : "disabled"}>출항 준비 (역할 나누기)</button></div></div></div>`;
    } else if (st.phase === "roles") {
      const toks = st.order;
      h = header(st) + `<div class="card" style="text-align:center"><div class="big-msg" data-sfx="drum">📜 폰을 가리고 각자의 역할을 확인하시오</div><p style="font-size:1.5vw;margin-top:.6vw">물귀신은 동료 물귀신을, 심청은 물귀신들을 알게 됩니다. 확인했으면 아무 일 없다는 듯 고개를 드시오.</p></div>
        <div class="card" style="margin-top:1vw"><h3>선장 순서</h3>${chipsOf(st, toks)}</div>
        <div class="actrow" style="text-align:right;margin-top:1.2vw"><button class="hbtn big red" data-act="sail">닻을 올려라!</button></div>`;
    } else if (st.phase === "propose") {
      h = header(st) + `<div class="card" style="text-align:center"><div class="big-msg">🧭 ${LEGS[st.leg]} — 선장 <span style="color:var(--red)">${esc(nm(st, captain(st)))}</span>, 원정대 ${legSize(st)}명을 고르시오</div>
        <p style="font-size:1.4vw;margin-top:.5vw">${forced(st) ? "⚠️ 다섯 번째 제안입니다. 이번 원정대는 투표 없이 바로 출항합니다!" : "모두 선장에게 의견을 말해 보시오. 선장은 폰으로 원정대를 고릅니다."}</p>
        ${api.online(captain(st)) ? "" : `<p style="font-size:1.3vw;color:var(--red)">⚠️ 선장의 폰 연결이 끊겼소. 잠시 기다리거나 ‘이 선장 건너뛰기’를 누르시오.</p>`}${capLine(st)}</div>
        <div class="card ${st.log.length ? "tight" : ""}" style="margin-top:1vw"><h3>탑승자 (선장 순서) <span class="muted" style="font-size:1vw;font-weight:600">👁 = 반 친구들이 폰으로 몰래 '수상하다'고 표시한 수</span></h3>${chipsOf(st, st.order, "", captain(st), susCount(st))}</div>${board(st)}
        <div class="actrow" style="text-align:right;margin-top:1vw">${timerHtml(st)} <button class="hbtn ghost" data-act="skipCap">이 선장 건너뛰기</button></div>`;
    } else if (st.phase === "vote") {
      const al = voters(st), done = al.filter((t) => t in st.votes).length;
      h = header(st) + `<div class="card" style="text-align:center"><div class="big-msg">🗳️ 이 원정대로 출항할 것인가?</div><p style="font-size:1.4vw">선장 ${esc(nm(st, captain(st)))}의 원정대</p>
        <div style="margin:.8vw 0">${chipsOf(st, st.proposal, "on")}</div><p style="font-size:1.4vw">폰으로 찬성·반대를 누르시오 (${done}/${al.length}명 투표) — 모두 투표하면 저절로 공개돼요</p>${waitingOf(st, al, (t) => t in st.votes, api)}</div>${board(st)}
        <div class="actrow" style="text-align:right;margin-top:1vw">${timerHtml(st)} <button class="hbtn big red" data-act="closeVote">${done === al.length ? "투표 공개" : "투표 마감하고 공개 (안 한 사람은 반대)"}</button></div>`;
    } else if (st.phase === "voteResult") {
      const L = st.last;
      h = header(st) + `<div class="card pop" style="text-align:center"><div class="big-msg" data-sfx="${L.pass ? "good" : "bad"}" style="color:${L.pass ? "var(--green)" : "var(--red)"}">${L.forced ? "다섯 번째 제안 — 바로 출항!" : L.pass ? `찬성 ${L.yes.length} : 반대 ${L.no.length} — 출항!` : `찬성 ${L.yes.length} : 반대 ${L.no.length} — 부결`}</div></div>
        ${L.forced ? "" : `<div class="hrow" style="margin-top:1vw"><div class="card" style="flex:1"><h3 style="color:var(--green)">👍 찬성</h3>${chipsOf(st, L.yes)}</div><div class="card" style="flex:1"><h3 style="color:var(--red)">👎 반대</h3>${chipsOf(st, L.no)}</div></div>`}
        <div class="actrow" style="text-align:right;margin-top:1vw"><button class="hbtn big red" data-act="${L.pass ? "mission" : "nextCap"}">${L.pass ? "원정 시작" : "다음 선장"}</button></div>`;
    } else if (st.phase === "mission") {
      const done = st.proposal.filter((t) => t in st.cards).length;
      h = header(st) + `<div class="card" style="text-align:center"><div class="big-msg">⚓ 원정대는 폰으로 몰래 카드를 내시오</div><div style="margin:.8vw 0">${chipsOf(st, st.proposal, "on")}</div>
        <p style="font-size:1.4vw">선원과 심청은 <b>순항</b>만, 물귀신은 <b>순항</b> 또는 <b>방해</b>를 낼 수 있소. (${done}/${st.proposal.length}장)</p>${waitingOf(st, st.proposal, (t) => t in st.cards, api)}</div>
        <div class="actrow" style="text-align:right;margin-top:1vw">${done === st.proposal.length ? `<button class="hbtn big red" data-act="reveal">카드 공개</button>` : `<button class="hbtn ghost" data-act="reveal">폰이 꺼진 사람은 순항으로 치고 공개</button>`}</div>`;
    } else if (st.phase === "missionResult") {
      const L = st.last;
      h = header(st) + `<div class="card" style="text-align:center"><div style="display:flex;justify-content:center;gap:1vw">${L.deck.map((c, i) => `<div class="mc2 ${c}" data-sfx="flip" data-sfxd="${i * 0.7 + 0.35}"><div class="in" style="animation-delay:${i * 0.7}s">
          <div class="bk"><span class="seal">沈<br>淸</span></div>
          <div class="fc">${c === "sab" ? `<div class="ic">🕳️</div><b>방해</b><small>배 밑창에 구멍</small>` : `<div class="ic">⛵</div><b>순항</b><small>돛에 순풍</small>`}</div></div></div>`).join("")}</div>
        <div class="big-msg pop" data-sfx="${L.ok ? "good" : "bust"}" data-sfxd="${L.deck.length * 0.7 + 0.3}" style="animation-delay:${L.deck.length * 0.7 + 0.3}s;margin-top:1vw;color:${L.ok ? "var(--green)" : "var(--red)"}">${L.ok ? `${LEGS[st.leg]}${APP.josa(LEGS[st.leg], "을", "를")} 무사히 건넜소!` : `방해 ${L.sabs}장 — 배가 크게 부서졌소!`}${L.sabs && L.ok ? ` (방해 ${L.sabs}장이 있었지만 기준 ${L.need}장에 못 미쳤소)` : ""}</div></div>
        <div class="actrow" style="text-align:right;margin-top:1vw"><button class="hbtn big red" data-act="after">${L.ok ? "다음으로" : "폭풍이 몰려온다…"}</button></div>`;
    } else if (st.phase === "storm") {
      const al = alive(st), done = al.filter((t) => t in st.storm.votes).length;
      h = header(st) + `<div class="card stormcard" style="text-align:center"><div class="big-msg">⛈️ 폭풍이다! 바다의 노여움을 달래려면 누군가를 바다에 바쳐야 하오</div>
        <p style="font-size:1.4vw;margin-top:.5vw">의논한 뒤 폰으로 바다에 던질 사람을 고르시오. 가장 많이 지목된 사람이 배에서 내립니다 (역할은 공개되지 않소). (${done}/${al.length}명)</p></div>${board(st)}
        <div class="actrow" style="text-align:right;margin-top:1vw">${timerHtml(st)} <button class="hbtn ghost" data-act="skipStorm">폭풍 건너뛰기</button> <button class="hbtn big red" data-act="closeStorm">마감하고 공개</button></div>`;
    } else if (st.phase === "stormResult") {
      const R = st.storm.result; const tally = Object.entries(R.tally).sort((a, b) => b[1] - a[1]).slice(0, 6);
      h = header(st) + `<div class="card stormcard" style="text-align:center">${R.out ? `<div class="fall"><span class="who">${esc(nm(st, R.out))}</span><div class="splashline"></div></div>` : ""}<div class="big-msg" data-sfx="splash">${R.out ? `🌊 <span style="color:#FFD43B">${esc(nm(st, R.out))}</span>${APP.josa(nm(st, R.out), "이", "가")} 바다에 몸을 던졌소…` : "아무도 지목되지 않았소."}</div>
        <p class="muted" style="font-size:1.3vw">${R.tie ? "표가 같아 제비뽑기로 정했소. " : ""}그가 물귀신이었는지는 아무도 모르오.</p>
        <div style="margin-top:.6vw">${tally.map(([t, n]) => `<span class="chip">${esc(nm(st, t))} ${n}표</span>`).join(" ")}</div></div>
        <div class="actrow" style="text-align:right;margin-top:1vw"><button class="hbtn big red" data-act="nextLeg">다음 구간으로</button></div>`;
    } else if (st.phase === "assassin") {
      const spies = st.order.filter((t) => st.players[t].role === "spy");
      h = header(st) + `<div class="card pop" style="text-align:center"><div class="big-msg" data-sfx="drum">⛵ 세 구간을 무사히 건넜소! 그러나…</div>
        <p style="font-size:1.6vw;margin-top:.6vw">물귀신들은 자리에서 일어나 정체를 밝히시오. 1분 동안 의논해 <b>심청</b>이 누구인지 지목하시오.</p>
        <div style="margin:.8vw 0">${chipsOf(st, spies, "on")}</div><p style="font-size:1.4vw">${st.assassin.target ? "✔ 물귀신들이 지목을 마쳤소." : "물귀신 중 한 명이 폰으로 지목합니다."}</p></div>${board(st)}
        <details class="card" style="margin-top:1vw"><summary class="muted" style="cursor:pointer">물귀신들의 폰이 꺼졌다면: 물귀신들이 말로 정한 사람을 선생님이 여기서 누르세요</summary>
          <div class="chips" style="margin-top:.6vw">${st.order.filter((t) => st.players[t].role !== "spy").map((t) => `<button class="hbtn ${st.assassin.target === t ? "red" : "ghost"}" data-act="hostGuess" data-tok="${esc(t)}">${esc(nm(st, t))}</button>`).join(" ")}</div></details>
        <div class="actrow" style="text-align:right;margin-top:1vw">${timerHtml(st)} <button class="hbtn big red" data-act="assassinate" ${st.assassin.target ? "" : "disabled"}>지목 공개</button></div>`;
    } else if (st.phase === "end") {
      const crew = st.winner === "crew";
      const byRole = (r) => st.order.filter((t) => st.players[t].role === r);
      h = `<div class="hhead"><div class="htitle serif">인당수 항해 — 항해 끝</div></div>${st.cfg ? route(st) : ""}
        <div class="card pop" style="text-align:center"><div class="big-msg" style="font-size:3vw;color:${crew ? "var(--green)" : "var(--red)"}">${crew ? "⛵ 선원 승리! 배는 인당수를 건넜소" : "🌊 물귀신 승리!"}</div>
        <p style="font-size:1.5vw;margin-top:.5vw">${st.endNote || ""}</p></div>
        <div class="hrow" style="margin-top:1vw"><div class="card" style="flex:1"><h3 style="color:var(--red)">물귀신</h3>${chipsOf(st, byRole("spy"))}</div>
        <div class="card" style="flex:.6"><h3 style="color:var(--gold)">심청</h3>${chipsOf(st, byRole("simcheong"))}</div></div>
        ${board(st)}
        <div class="card" style="margin-top:1vw"><h3>이야기해 봅시다</h3><p>① 누구를 믿었고, 왜 믿었나요? 무엇이 거짓을 가려내는 단서가 되었나요?<br>② 폭풍 때 한 사람을 바다에 바치기로 한 결정은 옳았나요? 공동체를 위해 한 사람이 희생하는 것을 어떻게 생각하나요?<br>③ 『심청전』의 심청은 스스로 인당수에 몸을 던졌습니다. 오늘 바다에 던져진 친구의 경우와 무엇이 같고 무엇이 다른가요?</p></div>
        <div class="actrow" style="text-align:right;margin-top:1vw"><span class="muted" style="font-size:1.1vw">시간이 남았다면 → </span><button class="hbtn big red" data-act="again">🔁 같은 학생들로 한 판 더 (역할 새로 나눔)</button></div>`;
    }
    return h + `<div class="topbar"><button class="hbtn ghost" data-act="new">새 게임</button></div>`;
  }

  function hostAction(st, act, d, api) {
    if (act === "new") { api.newGame(); return false; }
    if (act === "timer") { const sec = Number(d.s) || 0; st.deadline = sec ? Date.now() + sec * 1000 : 0; st.timerKey = tkey(st); return; }
    if (st.phase === "lobby" && (act === "rename" || act === "kick")) return APP.lobbyAct(st, act, d) ? undefined : false;
    if (act === "hostGuess" && st.phase === "assassin") { const t = d.tok; if (st.players[t] && st.players[t].role !== "spy") { st.assassin.target = t; st.assassin.by = "teacher"; return; } return false; }
    if (act === "start" && st.phase === "lobby") { if (Object.values(st.players).filter((p) => p.name && !p.needName).length < 5) return false; start(st); return; }
    if (act === "sail" && st.phase === "roles") { st.rejects = 0; nextCaptain(st); return; }
    if (act === "skipCap" && st.phase === "propose") { nextCaptain(st); return; }
    if (act === "closeVote" && st.phase === "vote") { resolveVote(st); return; }
    if (act === "nextCap" && st.phase === "voteResult") { nextCaptain(st); return; }
    if (act === "mission" && st.phase === "voteResult") { st.cards = {}; st.phase = "mission"; return; }
    if (act === "reveal" && st.phase === "mission") { resolveMission(st); return; }
    if (act === "after" && st.phase === "missionResult") { afterMission(st); return; }
    if (act === "skipStorm" && st.phase === "storm") { st.leg++; st.rejects = 0; nextCaptain(st); return; }
    if (act === "closeStorm" && st.phase === "storm") { resolveStorm(st); return; }
    if (act === "nextLeg" && st.phase === "stormResult") { st.leg++; st.rejects = 0; nextCaptain(st); return; }
    if (act === "again" && st.phase === "end") {      // 같은 학생들로 역할만 새로 나눠 한 판 더
      for (const p of Object.values(st.players)) { if (p.name && !p.needName) { p.late = false; p.alive = true; } delete p.role; }
      Object.assign(st, { sus: {}, winner: null, endNote: "", assassin: null, last: null, passInfo: null, rejects: 0, proposal: [], votes: {}, cards: {}, storm: null, timerKey: null, deadline: 0 });
      st.round = (st.round || 1) + 1; start(st); return;
    }
    if (act === "assassinate" && st.phase === "assassin" && st.assassin.target) {
      const hit = st.players[st.assassin.target].role === "simcheong";
      st.winner = hit ? "spy" : "crew";
      st.endNote = hit ? `물귀신들이 ${esc(nm(st, st.assassin.target))}${APP.josa(nm(st, st.assassin.target), "을", "를")} 심청으로 지목했고… 정답이었소. 물귀신들이 심청을 물속으로 끌고 갔소.` : `물귀신들은 ${esc(nm(st, st.assassin.target))}${APP.josa(nm(st, st.assassin.target), "을", "를")} 지목했지만 틀렸소. 심청은 무사하오!`;
      st.phase = "end"; return;
    }
    return false;
  }
  function onMessage(st, tok, m, api) {
    const make = () => (st.phase === "lobby" ? { alive: true } : { late: true, alive: false });
    if (m.t === "rejoin") return APP.rejoin(st, tok, m, make) ? undefined : false;
    if (m.t === "hello") { const p = APP.hello(st, tok, m, make); return p === "kicked" ? false : undefined; }
    const p = st.players[tok]; if (!p || p.late || p.needName) return false;
    if (m.t === "propose" && st.phase === "propose" && captain(st) === tok) {
      const ids = (m.ids || []).filter((t) => st.players[t] && st.players[t].alive);
      if (new Set(ids).size !== legSize(st)) return false;
      st.proposal = [...new Set(ids)];
      if (forced(st)) { st.last = { type: "vote", yes: [], no: [], pass: true, forced: true, team: st.proposal.slice() }; st.phase = "voteResult"; return; }
      st.votes = {}; st.phase = "vote"; return;
    }
    if (m.t === "sus" && p.role && st.players[m.v] && m.v !== tok && !["lobby", "roles", "end"].includes(st.phase)) {
      const a = (st.sus[tok] || []).filter((x) => x !== m.v); if (a.length === (st.sus[tok] || []).length) { a.push(m.v); while (a.length > SUS_MAX) a.shift(); }
      st.sus[tok] = a; return;
    }
    if (m.t === "vote" && st.phase === "vote" && p.role) { st.votes[tok] = m.v === "yes"; if (voters(st).every((t) => t in st.votes)) resolveVote(st); return; }
    if (m.t === "card" && st.phase === "mission" && st.proposal.includes(tok) && !(tok in st.cards)) {
      st.cards[tok] = m.c === "sab" && p.role === "spy" ? "sab" : "ok"; return;
    }
    if (m.t === "throw" && st.phase === "storm" && p.alive) { const t = (m.ids || [])[0]; if (st.players[t] && st.players[t].alive && t !== tok) st.storm.votes[tok] = t; return; }
    if (m.t === "guess" && st.phase === "assassin" && p.role === "spy") { const t = (m.ids || [])[0]; if (st.players[t] && st.players[t].role !== "spy") { st.assassin.target = t; st.assassin.by = tok; } return; }
    return false;
  }
  function tokens(st) { return Object.keys(st.players).concat(Object.keys(st.kicked || {})); }

  /* ---------- 학생 폰 ---------- */
  function view(st, tok) {
    const b = APP.viewBase(st, tok); if (b) return b;
    const p = st.players[tok]; if (!p) return { s: "wait" };
    const v = { s: st.phase, name: p.name, alive: p.alive, voter: !!p.role, leg: st.leg, legName: LEGS[st.leg] };
    if (st.log && st.log.length && ["propose", "vote", "voteResult", "storm", "assassin"].includes(st.phase)) v.log = st.log;
    if (p.late) return { s: "late" };
    if (st.phase === "lobby") return v;
    v.role = p.role;
    if (p.role === "spy" || p.role === "simcheong") v.spies = st.order.filter((t) => st.players[t].role === "spy" && t !== tok).map((t) => nm(st, t));
    v.captain = st.order[st.cap] ? nm(st, st.order[st.cap]) : "";
    if (st.phase === "propose" && captain(st) !== tok && p.alive) { let k = 0, i = st.cap; do { i = (i + 1) % st.order.length; if (st.players[st.order[i]].alive) k++; } while (st.order[i] !== tok && k < 99); v.capIn = k; }
    if (st.phase === "propose" && captain(st) === tok) { v.isCap = true; v.size = legSize(st); v.forced = forced(st); v.cands = alive(st).map((t) => ({ id: t, n: nm(st, t) })); }
    if (st.phase === "vote") { v.team = st.proposal.map((t) => nm(st, t)); v.myVote = tok in st.votes ? (st.votes[tok] ? "yes" : "no") : null; }
    if (st.phase === "mission") { v.onTeam = st.proposal.includes(tok); v.played = tok in st.cards; }
    if (st.phase === "storm") { v.cands = alive(st).filter((t) => t !== tok).map((t) => ({ id: t, n: nm(st, t) })); v.myThrow = st.storm.votes[tok] ? nm(st, st.storm.votes[tok]) : null; }
    if (st.phase === "assassin" && p.role === "spy") { v.cands = st.order.filter((t) => st.players[t].role !== "spy").map((t) => ({ id: t, n: nm(st, t) })); v.guess = st.assassin.target ? nm(st, st.assassin.target) : null; }
    if (st.phase === "end") v.winner = st.winner;
    if (p.role && !["lobby", "roles", "end"].includes(st.phase)) { v.susList = st.order.filter((t) => t !== tok).map((t) => ({ id: t, n: nm(st, t), dead: !st.players[t].alive })); v.mySus = st.sus[tok] || []; }
    return v;
  }
  function roleCard(v) {
    if (!v.role) return "";
    const R = ROLE[v.role];
    const info = v.role === "spy" ? `<p>동료 물귀신: <b>${v.spies.map(esc).join(", ") || "없음"}</b></p><p>원정에서 <b>방해</b> 카드를 낼 수 있어요. 들키지 않게 선원인 척하세요.</p>`
      : v.role === "simcheong" ? `<p>당신은 물귀신을 모두 알아요: <b>${v.spies.map(esc).join(", ")}</b></p><p>선원들을 돕되, 너무 티 나면 마지막에 물귀신들에게 지목당해요.</p>`
      : `<p>배를 인당수 너머로 이끄세요. 누가 물귀신인지 행동과 투표로 알아내야 해요.</p>`;
    return `<div class="pcard role peek"><div class="peek-hide">🔒 <b>내 역할 보기</b><br><span class="muted" style="font-size:14px">손가락으로 <b>꾹 누르고 있는 동안</b>만 보여요 · 옆 사람이 못 보게 폰을 가리고</span></div>
      <div class="peek-show"><div class="rn" style="color:${R.c}">${R.n}</div>${info}</div></div>`;
  }
  function pickList(cands, need, label, act, cls = "red") {
    cands = cands.slice().sort((a, b) => String(a.n).localeCompare(String(b.n), "ko", { numeric: true }));
    return `<div class="sel" data-max="${need}">${cands.map((c) => `<div data-sel="${esc(c.id)}">${esc(c.n)}</div>`).join("")}</div>
      <button class="pbtn ${cls}" data-send="${act}" data-pick="1" data-need="${need}" disabled>${label} (<span id="selcount">0</span>/${need})</button>`;
  }
  function phone(v) {
    if (v.s === "wait") return `<div class="ph"><div class="wait">연결 중…</div></div>`;
    if (v.s === "late") return `<div class="ph"><h1>이미 출항했어요</h1><p>게임이 시작된 뒤라 탈 수 없어요. 다음 판에 함께해요!</p></div>`;
    if (v.s === "lobby" && !v.name) return `<div class="ph"><div class="wait">잠시만요…</div></div>`;
    if (v.s === "lobby") return `<div class="ph"><h1>승선 완료!</h1><p><b>${esc(v.name)}</b> 님, 선생님이 출항할 때까지 기다려 주세요.</p><p class="muted">곧 이 폰으로 비밀 역할을 받게 돼요. 다른 사람이 보지 않게 조심하세요.</p></div>`;
    const logHtml = v.log ? `<details class="pcard"><summary style="font-weight:700;cursor:pointer">📜 항해 기록 보기 (추리용)</summary>${v.log.map((l) => `<div style="margin-top:8px;font-size:14px"><b>${["남경 포구", "황해 바다", "안개 해협", "용궁 물길", "인당수"][l.leg]}</b> ${l.ok ? "⛵ 순항" : `<b style="color:var(--red)">🌊 실패(방해 ${l.sabs})</b>`}<br>선장 ${esc(l.cap || "")} · 원정대 ${l.team.map(esc).join(", ")}<br><span class="muted">반대: ${l.forced ? "투표 없이 출항" : l.no && l.no.length ? l.no.map(esc).join(", ") : "없음"}${l.thrown ? ` · 바다로: ${esc(l.thrown)}` : ""}</span></div>`).join("")}</details>` : "";
    const top = roleCard(v) + (v.alive ? "" : `<div class="pcard" style="text-align:center;background:var(--soft)">🌊 바다에 던져졌어요. 선장·원정대·폭풍 투표에는 못 나가지만, <b>찬반 투표는 계속</b>할 수 있어요. 역할은 끝까지 비밀!</div>`);
    let body = "";
    if (v.s === "roles") body = `<div class="wait">위의 ‘내 역할 보기’를 <b>꾹 누르고 있는 동안</b> 몰래 확인하세요.</div>`;
    else if (v.s === "propose") body = v.isCap ? `<h2>🧭 당신이 선장! 원정대 ${v.size}명을 고르세요</h2><p class="muted">${v.forced ? "다섯 번째 제안이라 투표 없이 바로 출항해요." : "자기 자신도 고를 수 있어요."}</p>${pickList(v.cands, v.size, "원정대 확정", "propose")}`
      : `<div class="wait">선장 <b>${esc(v.captain)}</b>${APP.josa(v.captain, "이", "가")} 원정대를 고르는 중… 의견을 말해 보세요!${v.capIn ? `<br><span class="muted" style="font-size:14px">${v.capIn === 1 ? "다음 선장은 나예요! 누구를 데려갈지 생각해 두세요." : `내 차례까지 선장 ${v.capIn - 1}명 남았어요`}</span>` : ""}</div>`;
    else if (v.s === "vote") body = v.voter ? `<h2>🗳️ 이 원정대로 출항할까요?</h2><div class="pcard">${v.team.map(esc).join(", ")}</div>${v.myVote ? `<p style="text-align:center">내 투표: <b>${v.myVote === "yes" ? "👍 찬성" : "👎 반대"}</b> (마감 전까지 바꿀 수 있어요)</p>` : ""}
        <button class="pbtn green" data-send="vote" data-v="yes">👍 찬성</button><button class="pbtn red" data-send="vote" data-v="no">👎 반대</button>` : `<div class="wait">투표 진행 중…</div>`;
    else if (v.s === "mission") body = v.onTeam ? (v.played ? `<div class="wait">카드를 냈어요. 화면을 보세요.</div>` : `<h2>⚓ 원정 카드를 내세요</h2><p class="muted">아무도 보지 않게 하세요.</p><button class="pbtn green" data-send="card" data-c="ok">⛵ 순항</button><button class="pbtn red" data-send="card" data-c="sab">🌊 방해</button><p class="muted" style="font-size:14px">방해는 물귀신만 할 수 있어요. 선원·심청이 방해를 누르면 자동으로 순항이 됩니다.</p>`)
      : `<div class="wait">원정대가 카드를 내는 중…</div>`;
    else if (v.s === "storm") body = v.alive ? `<h2>⛈️ 바다에 바칠 사람</h2>${v.myThrow ? `<p style="text-align:center">지금 지목: <b>${esc(v.myThrow)}</b></p>` : ""}${pickList(v.cands, 1, "이 사람을 지목", "throw")}` : `<div class="wait">폭풍 투표 중…</div>`;
    else if (v.s === "assassin") body = v.role === "spy" ? `<h2>🎯 심청은 누구일까?</h2><p class="muted">물귀신들과 의논한 뒤 한 명이 고르세요.</p>${v.guess ? `<p style="text-align:center">현재 지목: <b>${esc(v.guess)}</b></p>` : ""}${pickList(v.cands, 1, "심청으로 지목", "guess")}` : `<div class="wait">물귀신들이 심청을 찾는 중… 들키지 마세요!</div>`;
    else if (v.s === "end") { const mine = (v.winner === "spy") === (v.role === "spy"); body = `<div class="pcard role"><div class="rn">${mine ? "🎉 승리!" : "😢 패배"}</div><p>${v.winner === "crew" ? "선원 편이 이겼어요." : "물귀신 편이 이겼어요."}</p></div><p class="muted" style="text-align:center">선생님이 ‘한 판 더’를 누르면 이 폰으로 새 역할을 받아요.</p>`; }
    else body = `<div class="wait">화면을 보세요.</div>`;
    const susHtml = v.susList ? `<details class="pcard sus"><summary style="font-weight:700;cursor:pointer">👁 수상한 사람 몰래 표시 <span class="muted" style="font-size:13px">(${v.mySus.length}/2 · 이름은 안 밝혀짐)</span></summary>
      <div class="muted" style="font-size:13px;margin:6px 0">누른 사람 옆에 TV에서 👁 숫자가 올라가요. 다시 누르면 취소, 두 명까지.</div>
      <div class="susgrid">${v.susList.slice().sort((a, b) => String(a.n).localeCompare(String(b.n), "ko")).map((c) => `<button class="pbtn sm2 ${v.mySus.includes(c.id) ? "on" : ""}" data-send="sus" data-v="${esc(c.id)}">${v.mySus.includes(c.id) ? "👁 " : ""}${esc(c.n)}${c.dead ? " 🌊" : ""}</button>`).join("")}</div></details>` : "";
    return `<div class="ph"><div class="muted" style="text-align:center">⛵ ${esc(v.legName || "")}</div>${top}${body}${susHtml}${logHtml}</div>`;
  }

  function rules(st) {
    const N = st.order && st.order.length ? st.order.length : Math.max(5, Object.values(st.players).filter((p) => p.name).length);
    const c = st.cfg || setup(N);
    return [
      { t: "⛵ 인당수 항해 — 두 편의 싸움", b: `<table>
        <tr><td style="width:24%"><b style="color:var(--blue)">⛵ 선원</b></td><td>대부분. 배를 인당수 너머로 이끌어야 합니다. 누가 물귀신인지 <b>모릅니다.</b></td></tr>
        <tr><td><b style="color:var(--red)">👻 물귀신</b> (${c.spies}명)</td><td>배를 침몰시키려 합니다. <b>물귀신끼리는 서로 압니다.</b> 거짓말을 해도 됩니다.</td></tr>
        <tr><td><b style="color:var(--gold)">🌸 심청</b> (1명)</td><td>선원 편. <b>물귀신을 모두 알지만</b>, 물귀신들에게 들키면 마지막에 잡혀갑니다.</td></tr></table>
        <div class="ex">역할은 각자 폰의 <b>‘내 역할 보기’</b>를 <b>꾹 누르고 있는 동안</b>만 보입니다. 누구에게도 폰 화면을 보여 주면 안 됩니다.</div>` },
      { t: "🧭 한 구간은 이렇게 진행됩니다", b: `<div class="flow"><div><b>①</b>선장(돌아가며)이<br>원정대를 고름<br><span class="muted">${c.sizes.join("·")}명</span></div><div><b>②</b>모두 폰으로<br>👍찬성 / 👎반대<br><span class="muted">과반 찬성이면 출항</span></div>
        <div><b>③</b>원정대만 몰래<br>카드 내기<br><span class="muted">⛵순항 / 🌊방해</span></div><div><b>④</b>카드 공개<br>방해가 기준 이상이면<br><b style="font-size:1.4vw;display:inline;color:var(--red)">실패</b></div></div>
        <div class="ex">· 선원과 심청은 <b>순항</b>만 낼 수 있습니다 (방해를 눌러도 순항으로 바뀜). 물귀신은 둘 중 고를 수 있습니다.<br>· 원정대가 부결되면 다음 선장이 다시 고릅니다. <b>다섯 번째 제안</b>은 투표 없이 출항합니다.<br>· 실패 기준: 구간마다 방해 <b>${c.need.join("·")}장</b></div>` },
      { t: "⛈️ 실패하면 폭풍이 옵니다", b: `<p class="big">원정이 실패하면 반 전체가 의논해 <b>한 사람을 바다에 바칩니다.</b></p>
        <p>폰으로 가장 많이 지목된 사람이 배에서 내립니다. <b>그 사람의 역할은 공개되지 않습니다.</b></p>
        <div class="ex">바다에 빠진 사람은 선장·원정대·폭풍 투표에서 빠지지만 <b>찬반 투표는 계속</b>할 수 있습니다.<br>물귀신을 잘못 짚어 선원을 바치면 선원 편만 손해!</div>` },
      { t: "🏆 누가 이기나", b: `<table><tr><td style="width:30%"><b>⛵ 순항 3번</b></td><td>배가 인당수를 건넙니다… 그러나 마지막에 <b>물귀신들이 일어나 심청을 지목</b>합니다.<br>맞히면 <b style="color:var(--red)">물귀신 역전승</b>, 틀리면 <b style="color:#2f5a73">선원 승리</b>.</td></tr>
        <tr><td><b>🌊 실패 3번</b></td><td><b style="color:var(--red)">물귀신 승리</b> — 배가 가라앉습니다.</td></tr></table>
        <div class="ex">그래서 심청은 아는 것을 너무 티 내면 안 되고, 물귀신은 심청이 누구인지 끝까지 살펴야 합니다.</div>` },
      { t: "🔍 물귀신을 찾는 법", b: `<p>물귀신은 말로는 얼마든지 속일 수 있습니다. <b>말보다 기록을 보세요.</b></p>
        <table><tr><td>📜 항해 기록판</td><td>실패한 원정대에 <b>누가</b> 있었나? 두 번 실패한 원정대에 <b>겹치는 사람</b>은?</td></tr>
        <tr><td>🗳️ 찬반 투표</td><td>수상한 원정대에 <b>찬성한 사람</b>은 누구인가? 물귀신은 물귀신이 낀 원정대를 밀어줍니다.</td></tr>
        <tr><td>🧭 선장의 선택</td><td>선장이 <b>누구를 데려가고 누구를 뺐는지</b> 보세요.</td></tr></table>
        <div class="ex">기록판은 선생님 화면과 각자 폰의 <b>‘📜 항해 기록 보기’</b>에 있습니다.</div>` },
    ];
  }
  // 폰: 역할 카드는 누르고 있는 동안만 보이게
  function afterPhone(root) {
    root.querySelectorAll(".peek").forEach((el) => {
      const on = (e) => { e.preventDefault(); el.classList.add("show"); }, off = () => el.classList.remove("show");
      el.onpointerdown = on; el.onpointerup = off; el.onpointerleave = off; el.onpointercancel = off; el.oncontextmenu = (e) => e.preventDefault();
    });
  }
  APP.games.indang = { title: "인당수 항해", init, render, hostAction, onMessage, tokens, view, phone, rules, setup, afterPhone };
})();
