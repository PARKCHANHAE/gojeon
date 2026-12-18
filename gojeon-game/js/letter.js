/* 운영의 비밀 편지 — 두 편 낱말 연상 대결 (코드네임형, 시뮬레이션 10,000판으로 맞춘 구성)
   선공 9장 · 후공 8장 · 빈 종이 7장 · 안평대군의 눈 1장, 판마다 선공을 번갈아 줌 */
(function () {
  const { esc } = APP;
  const TEAM = [
    { n: "운영 편", i: "🌸", c: "#E5484D", bg: "#FFEBEC", who: "궁녀들" },
    { n: "김진사 편", i: "🎋", c: "#3182F6", bg: "#E8F3FF", who: "선비들" },
  ];
  const KN = { N: { n: "빈 종이", i: "📜", c: "#8B95A1", bg: "#EEF0F3" }, X: { n: "안평대군의 눈", i: "👁️", c: "#191F28", bg: "#333D4B" } };
  const R = { first: 9, second: 8, neutral: 7, assassin: 1, maxN: 5 };

  function init() {
    return { phase: "lobby", players: {}, kicked: {}, words: [], key: [], open: [], turn: 0, startTeam: Math.random() < 0.5 ? 0 : 1, round: 0, score: [0, 0],
      clue: null, guessesLeft: 0, votes: {}, spy: [null, null], rot: [0, 0], left: [0, 0], log: [], clueErr: {}, winner: null, reason: "", deadline: 0 };
  }
  const named = (st) => Object.entries(st.players).filter(([, p]) => p.name && !p.needName);
  const members = (st, t) => named(st).filter(([, p]) => p.team === t).map(([k]) => k);
  const nm = (st, t) => (st.players[t] ? st.players[t].name : "?");

  function pickWords() {
    const bank = APP.shuffle(window.LETTER_WORDS || []); const out = [];
    for (const w of bank) {
      if (out.some((x) => x.includes(w) || w.includes(x))) continue;     // '달'과 '달빛'처럼 겹치는 낱말은 함께 안 나옴
      out.push(w); if (out.length === 25) break;
    }
    return out;
  }
  function newRound(st) {
    st.round++; if (st.round > 1) st.startTeam = 1 - st.startTeam;
    st.words = pickWords();
    const S = st.startTeam;
    const key = [].concat(Array(R.first).fill(S ? "B" : "A"), Array(R.second).fill(S ? "A" : "B"), Array(R.neutral).fill("N"), Array(R.assassin).fill("X"));
    st.key = APP.shuffle(key); st.open = Array(25).fill(false);
    st.left = [st.key.filter((k) => k === "A").length, st.key.filter((k) => k === "B").length];
    for (const t of [0, 1]) { const ms = members(st, t); st.spy[t] = ms.length ? ms[st.rot[t] % ms.length] : null; st.rot[t]++; }
    st.turn = S; st.phase = "clue"; st.clue = null; st.votes = {}; st.log = []; st.clueErr = {}; st.winner = null; st.reason = ""; st.deadline = 0;
  }
  // 시작 가능: 편을 안 고른 학생까지 적은 편에 넣었을 때 두 편 모두 2명 이상
  function canStart(st) { let a = members(st, 0).length, b = members(st, 1).length; for (const [, p] of named(st)) if (p.team == null) { if (a <= b) a++; else b++; } return a >= 2 && b >= 2; }
  const teamOfKey = (k) => (k === "A" ? 0 : k === "B" ? 1 : null);
  function checkClue(st, w, n) {
    w = String(w || "").replace(/\s+/g, "").replace(/[<>&"'`]/g, "").slice(0, 10); n = Number(n);
    if (!w) return ["힌트 낱말을 적어 주세요."];
    if (!(Number.isInteger(n) && n >= 1 && n <= R.maxN)) return ["숫자는 1~5 가운데 골라 주세요."];
    for (let i = 0; i < 25; i++) {
      if (st.open[i]) continue; const x = st.words[i];
      if (x === w) return [`‘${w}’${APP.josa(w, "은", "는")} 판 위에 있는 낱말이라 쓸 수 없어요.`];
      if ((x.length >= 2 && w.includes(x)) || (w.length >= 2 && x.includes(w))) return [`‘${w}’에 판 위 낱말 ‘${x}’${APP.josa(x, "이", "가")} 겹쳐 있어 쓸 수 없어요.`];
    }
    return [null, w, n];
  }
  function giveClue(st, w, n, by) { st.clue = { w, n, by }; st.guessesLeft = n + 1; st.phase = "guess"; st.votes = {}; st.deadline = 0; }
  function switchTurn(st) { st.turn = 1 - st.turn; st.phase = "clue"; st.clue = null; st.votes = {}; st.deadline = 0; }
  function finish(st, w, why) { st.winner = w; st.reason = why; st.score[w]++; st.phase = "end"; st.deadline = 0; }
  function openCard(st, i) {
    const k = st.key[i], me = st.turn, op = 1 - me; st.open[i] = true; st.votes = {};
    st.log.push({ team: me, w: st.words[i], k });
    const kt = teamOfKey(k);
    if (k === "X") { finish(st, op, "assassin"); return; }
    if (kt !== null) st.left[kt]--;
    if (kt === me) {
      if (st.left[me] === 0) { finish(st, me, "all"); return; }
      st.guessesLeft--; if (st.guessesLeft <= 0) switchTurn(st);
      return;
    }
    if (kt === op && st.left[op] === 0) { finish(st, op, "all"); return; }
    switchTurn(st);
  }

  /* ---------- 선생님 화면 ---------- */
  function cardsHtml(st, clickable) {
    const tally = {}; for (const [t, i] of Object.entries(st.votes)) if (st.players[t]) tally[i] = (tally[i] || 0) + 1;
    return `<div class="lgrid">${st.words.map((w, i) => {
      const k = st.key[i], o = st.open[i], show = o || st.phase === "end";
      const col = k === "A" ? TEAM[0] : k === "B" ? TEAM[1] : KN[k];
      const style = show ? `background:${col.bg};border-color:${col.c};color:${k === "X" ? "#fff" : col.c}${!o ? ";opacity:.55" : ""}` : "";
      const v = tally[i] ? `<div class="vdots" style="color:${TEAM[st.turn].c}">${"●".repeat(Math.min(tally[i], 12))}${tally[i] > 12 ? "+" : ""}</div>` : "";
      const lg = o ? st.log.find((x) => x.w === w) : null;
      const sfx = o ? (k === "X" ? 'data-sfx="bust" data-fx="shake"' : lg && teamOfKey(k) === lg.team ? 'data-sfx="good"' : 'data-sfx="bad"') : "";
      return `<div class="lc ${o ? "op" : ""} ${clickable && !o ? "click" : ""}" data-k="${st.round}-${i}-${o ? 1 : 0}" ${sfx} ${clickable && !o ? `data-act="open" data-i="${i}"` : ""} style="${style}">
        ${show ? `<span class="li">${col.i}</span>` : ""}<span class="lw">${esc(w)}</span>${v}</div>`;
    }).join("")}</div>`;
  }
  function teamBox(st, t, api, lobby) {
    const ms = lobby ? named(st).filter(([, p]) => p.team === t) : members(st, t).map((k) => [k, st.players[k]]);
    return `<div class="card" style="flex:1;border-color:${TEAM[t].c}"><h3 style="color:${TEAM[t].c}">${TEAM[t].i} ${TEAM[t].n} <span class="muted" style="font-size:1vw">${ms.length}명 · ${st.score[t]}승</span></h3>
      <div class="chips">${ms.map(([k, p]) => (lobby ? APP.nameChip(k, p.name, api.online(k), true) : `<span class="chip ${st.spy[t] === k ? "on" : ""} ${api.online(k) ? "" : "off"}">${st.spy[t] === k ? "🖋️ " : ""}${esc(p.name)}</span>`)).join("") || '<span class="muted">아직 없음</span>'}</div></div>`;
  }
  function render(st, api) {
    let h = "";
    if (st.phase === "lobby") {
      const none = named(st).filter(([, p]) => p.team == null);
      h = `<div class="hhead"><div><div class="htitle serif">운영의 비밀 편지</div><div class="hsub"><span class="srctag">〈운영전〉</span> 안평대군의 눈을 피해 우리 편 편지를 모두 찾아라 — 한 낱말 힌트 대결</div></div></div>
        <div class="hrow"><div class="card" style="text-align:center"><div class="qr">${APP.qrSvg(api.url)}</div><div class="muted" style="margin-top:.6vw">QR을 찍고 <b>자기 이름</b>을 적은 뒤<br>편을 고르세요</div><div class="code">${esc(api.code)}</div></div>
        <div style="flex:1"><div class="hrow">${teamBox(st, 0, api, true)}${teamBox(st, 1, api, true)}</div>
          ${none.length ? `<div style="margin-top:.6vw"><span class="muted">편 고르는 중: </span>${none.map(([k, p]) => APP.nameChip(k, p.name, api.online(k), true)).join("")}</div>` : ""}
          <div class="hint" style="margin-top:.4vw">이름 옆 ✎ = 이름 다시 쓰게 하기 · ✕ = 내보내기 · 한 판마다 편별로 '출제자' 한 명이 돌아가며 정해집니다</div>
          <div class="card" style="margin-top:1vw"><h3>규칙 한눈에</h3><p>• 낱말 25개 가운데 우리 편 편지가 숨어 있습니다. 어느 낱말이 누구 편인지는 <b>출제자 폰에만</b> 보입니다.<br>
            • 출제자는 <b>낱말 하나 + 숫자</b>로 힌트를 줍니다 (예: ‘바다 2’). 팀원들은 의논해서 낱말을 하나씩 엽니다.<br>
            • 상대 편 낱말이나 📜 빈 종이를 열면 차례가 넘어가고, <b>👁️ 안평대군의 눈</b>을 열면 그 자리에서 집니다.</p></div>
          <div class="actrow" style="text-align:right;margin-top:1vw"><button class="hbtn ghost" data-act="balance">⚖️ 자동으로 반반 나누기</button> <button class="hbtn big red" data-act="start" ${canStart(st) ? "" : "disabled"}>첫 판 시작</button>
            ${canStart(st) ? (named(st).some(([, p]) => p.team == null) ? '<div class="hint">편을 안 고른 학생은 시작할 때 사람이 적은 편으로 들어갑니다</div>' : "") : '<div class="hint" style="color:var(--red)">두 편 모두 2명 이상이어야 시작할 수 있어요 → [⚖️ 자동으로 반반 나누기]를 누르세요</div>'}</div></div></div>`;
    } else {
      const T = TEAM[st.turn];
      const head = `<div class="hhead"><div><span class="phase">${st.round}번째 판</span> <span class="htitle serif" style="margin-left:1vw">운영의 비밀 편지</span></div>
        <div style="font-size:1.5vw;display:flex;gap:.6vw;align-items:center">${APP.stepper(["✍️ 출제자 힌트", "🗣️ 의논해서 열기", "🏁 판 끝"], { clue: 0, guess: 1, end: 2 }[st.phase])}<span class="scorepill" style="color:${TEAM[0].c};border-color:${TEAM[0].c}">${TEAM[0].i} 남은 편지 <b>${st.left[0]}</b></span><span class="scorepill" style="color:${TEAM[1].c};border-color:${TEAM[1].c}">${TEAM[1].i} 남은 편지 <b>${st.left[1]}</b></span>
        <span class="muted" style="font-size:1.1vw">승 ${st.score[0]} : ${st.score[1]}</span></div></div>`;
      let bar = "", btn = "";
      if (st.phase === "clue") {
        bar = `<div class="lbar" style="border-color:${T.c}"><div style="font-size:1.9vw;font-weight:900;color:${T.c}">${T.i} ${T.n} 차례 — 출제자 <u>${esc(nm(st, st.spy[st.turn]))}</u>${APP.josa(nm(st, st.spy[st.turn]), "이", "가")} 힌트를 생각하는 중…</div>
          <div class="muted" style="font-size:1.1vw">출제자는 말하지 말고 폰에 힌트를 적습니다. 팀원들은 기다리세요.</div></div>`;
        btn = `${APP.timerBtn(st)} <details class="tclue"><summary class="muted">출제자 폰이 안 될 때</summary><input id="tcw" placeholder="힌트 낱말" maxlength="10"> <select id="tcn">${[1, 2, 3, 4, 5].map((n) => `<option>${n}</option>`).join("")}</select>
          <button class="hbtn ghost" data-act="tclue" data-inputs="tcw,tcn">선생님이 대신 입력</button> <button class="hbtn ghost" data-act="spyNext">출제자 바꾸기</button>${st.tErr ? `<div style="color:var(--red)">${esc(st.tErr)}</div>` : ""}</details>`;
      } else if (st.phase === "guess") {
        bar = `<div class="lbar" style="border-color:${T.c};background:${T.bg}"><div style="font-size:1.2vw;color:${T.c};font-weight:800">${T.i} ${T.n}의 힌트</div>
          <div class="clue" style="color:${T.c}">${esc(st.clue.w)} <span>${st.clue.n}</span></div>
          <div style="font-size:1.2vw">의논해서 낱말을 고르면 선생님이 눌러 엽니다 · 남은 기회 <b>${st.guessesLeft}번</b> · 폰으로 찍은 표가 ● 로 보여요</div></div>`;
        btn = `${APP.timerBtn(st)} <button class="hbtn ghost" data-act="pass">✋ 이번 차례 그만 (상대에게 넘김)</button>`;
      } else if (st.phase === "end") {
        const W = TEAM[st.winner];
        bar = `<div class="lbar pop" style="border-color:${W.c};background:${W.bg}"><div class="big-msg" style="color:${W.c}">${W.i} ${W.n} 승리!</div>
          <div style="font-size:1.4vw">${st.reason === "assassin" ? `${TEAM[1 - st.winner].n}${APP.josa(TEAM[1 - st.winner].n, "이", "가")} 👁️ 안평대군의 눈을 열어 버렸소… 비밀이 들통났소!` : `우리 편 편지를 모두 찾아 전했소!`}</div></div>`;
        btn = `<button class="hbtn big red" data-act="nextRound">📨 다음 판 (선공·출제자 바뀜)</button>`;
      }
      const side = `<div style="flex:1;display:flex;flex-direction:column;gap:.8vw">${teamBox(st, 0, api)}${teamBox(st, 1, api)}
        <div class="card"><h3>열린 낱말</h3><div style="font-size:1vw;line-height:1.7">${st.log.slice(-10).map((l) => `<span style="color:${TEAM[l.team].c}">${TEAM[l.team].i}</span> ${esc(l.w)} → ${l.k === "X" ? "👁️" : l.k === "N" ? "📜" : TEAM[teamOfKey(l.k)].i}`).join("<br>") || '<span class="muted">아직 없음</span>'}</div></div></div>`;
      h = head + `<div class="hrow"><div style="flex:3.2">${bar}${cardsHtml(st, st.phase === "guess")}</div>${side}</div><div class="actrow" style="text-align:right;margin-top:.8vw">${btn}</div>`;
    }
    return h + `<div class="topbar"><button class="hbtn ghost" data-act="new">새 게임</button></div>`;
  }

  function hostAction(st, act, d, api) {
    if (act === "new") { api.newGame(); return false; }
    if (act === "timer") { const s = Number(d.s) || 0; st.deadline = s ? Date.now() + s * 1000 : 0; return; }
    if (st.phase === "lobby") {
      if (act === "rename" || act === "kick") return APP.lobbyAct(st, act, d) ? undefined : false;
      if (act === "balance") {
        const ps = APP.shuffle(named(st).map(([k]) => k)); ps.forEach((k, i) => { st.players[k].team = i % 2; }); return;
      }
      if (act === "start") {
        // 편을 안 고른 학생은 사람이 적은 편으로 넣고 시작
        for (const [, p] of named(st)) if (p.team == null) p.team = members(st, 0).length <= members(st, 1).length ? 0 : 1;
        if (members(st, 0).length >= 2 && members(st, 1).length >= 2) { newRound(st); return; }
        return false;
      }
      return false;
    }
    if (act === "tclue" && st.phase === "clue") {
      const [err, w, n] = checkClue(st, d.tcw, d.tcn); st.tErr = err || "";
      if (!err) giveClue(st, w, n, "선생님"); return;
    }
    if (act === "spyNext" && st.phase === "clue") {
      const ms = members(st, st.turn); if (ms.length < 2) return false;
      st.spy[st.turn] = ms[(ms.indexOf(st.spy[st.turn]) + 1) % ms.length]; return;
    }
    if (act === "open" && st.phase === "guess") { const i = Number(d.i); if (!(i >= 0 && i < 25) || st.open[i]) return false; openCard(st, i); return; }
    if (act === "pass" && st.phase === "guess") { switchTurn(st); return; }
    if (act === "nextRound" && st.phase === "end") { newRound(st); return; }
    return false;
  }
  const make = () => ({ name: "", team: null });
  function onMessage(st, tok, m, api) {
    if (m.t === "rejoin") return APP.rejoin(st, tok, m, make) ? undefined : false;
    if (m.t === "hello") { const p = APP.hello(st, tok, m, make); return p === "kicked" ? false : undefined; }
    const p = st.players[tok]; if (!p || !p.name || p.needName) return false;
    if (m.t === "team") {
      const t = Number(m.v); if (t !== 0 && t !== 1) return false;
      if (st.phase !== "lobby" && st.phase !== "end" && (st.spy[0] === tok || st.spy[1] === tok)) return false;   // 진행 중인 출제자는 못 옮김
      p.team = t; return;
    }
    if (m.t === "clue" && st.phase === "clue" && st.spy[st.turn] === tok) {
      const [err, w, n] = checkClue(st, m.cw, m.cn);
      if (err) { st.clueErr[tok] = err; return; }
      delete st.clueErr[tok]; giveClue(st, w, n, p.name); return;
    }
    if (m.t === "vote" && st.phase === "guess" && p.team === st.turn && st.spy[st.turn] !== tok) {
      const i = Number(m.i); if (!(i >= 0 && i < 25) || st.open[i]) return false;
      if (st.votes[tok] === i) delete st.votes[tok]; else st.votes[tok] = i; return;
    }
    return false;
  }
  function tokens(st) { return Object.keys(st.players).concat(Object.keys(st.kicked || {})); }

  /* ---------- 학생 폰 ---------- */
  function view(st, tok) {
    const b = APP.viewBase(st, tok); if (b) return b;
    const p = st.players[tok]; if (!p) return { s: "wait" };
    const v = { s: st.phase, team: p.team, turn: st.turn, round: st.round, left: st.left, words: st.words, open: st.open, clue: st.clue, gl: st.guessesLeft,
      isSpy: p.team != null && st.spy[p.team] === tok, spyName: p.team != null && st.spy[p.team] ? nm(st, st.spy[p.team]) : "", myVote: st.votes[tok], err: st.clueErr[tok] || "" };
    v.keyShown = (v.isSpy || st.phase === "end") ? st.key : st.key.map((k, i) => (st.open[i] ? k : null));
    if (st.phase === "end") { v.winner = st.winner; v.reason = st.reason; }
    if (st.phase === "lobby") v.counts = [members(st, 0).length, members(st, 1).length];
    return v;
  }
  function grid(v, mode) {
    // mode: 'spy' = 열쇠 보임, 'vote' = 눌러서 표 던지기, 'see' = 보기만
    return `<div class="pgrid">${v.words.map((w, i) => {
      const k = v.keyShown[i], o = v.open[i];
      const col = k === "A" ? TEAM[0] : k === "B" ? TEAM[1] : k ? KN[k] : null;
      const st = col ? `background:${col.bg};color:${k === "X" ? "#fff" : col.c};border-color:${col.c};${o && mode === "spy" ? "opacity:.35;text-decoration:line-through" : ""}${!o && mode === "see" && v.s === "end" ? ";opacity:.6" : ""}` : "";
      const on = v.myVote === i ? " on" : "";
      return mode === "vote" && !o ? `<button class="pg${on}" data-send="vote" data-i="${i}">${esc(w)}</button>` : `<div class="pg" style="${st}">${esc(w)}</div>`;
    }).join("")}</div>`;
  }
  function phone(v) {
    if (v.s === "wait") return `<div class="ph"><div class="wait">연결 중…</div></div>`;
    const teamPick = (cur) => `${[0, 1].map((t) => `<button class="pbtn" style="background:${TEAM[t].c};${cur === t ? "outline:4px solid #e9c46a" : ""}" data-send="team" data-v="${t}">${TEAM[t].i} ${TEAM[t].n}${v.counts ? ` <span style="font-weight:400">(${v.counts[t]}명)</span>` : ""}</button>`).join("")}`;
    if (v.s === "lobby") return `<div class="ph"><h1>${v.team == null ? "편을 고르세요" : `${TEAM[v.team].i} ${TEAM[v.team].n} 입장!`}</h1><p class="muted">${v.team == null ? "선생님이 자동으로 나눌 수도 있어요." : "선생님이 시작할 때까지 기다려 주세요. 편을 바꾸려면 다시 누르세요."}</p>${teamPick(v.team)}</div>`;
    if (v.team == null) return `<div class="ph"><h1>게임이 진행 중이에요</h1><p>편을 고르면 바로 함께할 수 있어요.</p>${teamPick(null)}</div>`;
    const T = TEAM[v.team], my = v.turn === v.team;
    const head = `<div class="pcard" style="border-color:${T.c};text-align:center"><b style="color:${T.c};font-size:19px">${T.i} 나는 ${T.n}${v.isSpy ? " · 🖋️ 출제자" : ""}</b><div class="muted">${v.round}번째 판 · 남은 편지 ${TEAM[0].i}${v.left[0]} : ${TEAM[1].i}${v.left[1]}</div></div>`;
    if (v.s === "end") {
      const win = v.winner === v.team;
      return `<div class="ph">${head}<div class="pcard role"><div class="rn">${win ? "🎉 승리!" : "😢 패배"}</div><p>${v.reason === "assassin" ? "안평대군의 눈이 열렸어요." : `${TEAM[v.winner].n}${APP.josa(TEAM[v.winner].n, "이", "가")} 편지를 모두 찾았어요.`}</p></div><p class="muted">정답 판</p>${grid(v, "see")}</div>`;
    }
    if (v.isSpy) {
      const legend = `<div class="muted" style="font-size:13px;margin:4px 0">${TEAM[0].i} 운영 편 · ${TEAM[1].i} 김진사 편 · 📜 빈 종이 · <b>👁️ 안평대군(절대 피하기!)</b> · 줄 그은 칸 = 이미 열림</div>`;
      let act = "";
      if (v.s === "clue" && my) act = `<div class="pcard" style="border-color:${T.c}"><b>힌트를 적으세요</b> <span class="muted">(낱말 하나 + 숫자)</span>
          <input id="cw" maxlength="10" placeholder="예: 바다" autocomplete="off" style="margin-top:6px">
          <div class="nsel">몇 개? <select id="cn">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === 2 ? "selected" : ""}>${n}개</option>`).join("")}</select></div>
          ${v.err ? `<p style="color:#a8321f;margin:4px 0">${esc(v.err)}</p>` : ""}
          <button class="pbtn" style="background:${T.c}" data-send="clue" data-inputs="cw,cn">힌트 보내기</button>
          <p class="muted" style="font-size:13px;margin:4px 0 0">판 위 낱말(또는 그 낱말이 들어간 말)은 쓸 수 없어요. 말로 힌트를 주거나 손짓하면 안 돼요!</p></div>`;
      else if (v.s === "guess" && my) act = `<div class="pcard" style="text-align:center">내 힌트: <b>${esc(v.clue.w)} ${v.clue.n}</b><br><span class="muted">팀원들이 고르는 중 — 표정 관리! 말하면 안 돼요 🤐</span></div>`;
      else act = `<div class="wait" style="font-size:16px">상대 편 차례예요. 다음 힌트를 미리 생각해 두세요.</div>`;
      return `<div class="ph">${head}${act}${legend}${grid(v, "spy")}</div>`;
    }
    let body;
    if (v.s === "guess" && my) body = `<div class="pcard" style="text-align:center;background:${T.bg}">우리 힌트 <div style="font-size:30px;font-weight:900;color:${T.c}">${esc(v.clue.w)} ${v.clue.n}</div><span class="muted">남은 기회 ${v.gl}번 · 낱말을 눌러 표를 던지세요 (다시 누르면 취소)</span></div>${grid(v, "vote")}`;
    else if (v.s === "guess") body = `<div class="pcard" style="text-align:center">상대 편 힌트: <b>${esc(v.clue.w)} ${v.clue.n}</b><br><span class="muted">상대 편이 고르는 중이에요</span></div>${grid(v, "see")}`;
    else body = `<div class="wait" style="font-size:16px">${my ? `우리 출제자 <b>${esc(v.spyName)}</b>${APP.josa(v.spyName, "이", "가")} 힌트를 생각 중…` : "상대 편 출제자가 힌트를 생각 중…"}</div>${grid(v, "see")}`;
    return `<div class="ph">${head}${body}</div>`;
  }

  function rules() {
    return [
      { t: "💌 운영의 비밀 편지 — 무엇을 겨루나", b: `<p class="big">「운영전」의 운영과 김진사는 안평대군 몰래 편지를 주고받습니다.</p>
        <p>반을 <b style="color:${TEAM[0].c}">${TEAM[0].i} 운영 편</b>과 <b style="color:${TEAM[1].c}">${TEAM[1].i} 김진사 편</b>으로 나눕니다.</p>
        <div class="ex">TV에 낱말 25개가 깔립니다. 그 속에 <b>우리 편 편지 8~9장</b>이 숨어 있습니다. 먼저 모두 찾는 편이 이깁니다.</div>` },
      { t: "🖋️ 출제자만 정답을 압니다", b: `<p>판마다 편별로 <b>출제자</b> 한 명이 정해집니다(돌아가며). 출제자 폰에만 어느 낱말이 누구 편인지 보입니다.</p>
        <div class="ex">출제자는 <b>낱말 하나 + 숫자</b>로 힌트를 줍니다.<br>예) 판에 ‘파도’, ‘배’, ‘섬’이 우리 편이면 → <b>‘바다 3’</b></div>
        <p style="margin-top:1vw">판 위 낱말이나 그 낱말이 들어간 말은 쓸 수 없고, <b>말·손짓으로 더 알려 주면 반칙</b>입니다.</p>` },
      { t: "🗳️ 팀원들은 의논해서 엽니다", b: `<div class="flow"><div><b>①</b>힌트가 TV에<br><span class="muted">예: 바다 3</span></div><div><b>②</b>팀원들이 의논<br>폰으로 표 던지기<br><span class="muted">TV에 ●로 보임</span></div>
        <div><b>③</b>정한 낱말을<br>선생님이 엶</div><div><b>④</b>맞으면 계속<br><span class="muted">숫자+1번까지</span></div></div>
        <table style="margin-top:1vw"><tr><td>우리 편 편지</td><td>계속 열 수 있음</td></tr><tr><td>📜 빈 종이 · 상대 편 편지</td><td>차례가 넘어감 (상대 편 편지는 상대를 도와줌!)</td></tr><tr><td><b>👁️ 안평대군의 눈</b></td><td><b style="color:var(--red)">그 자리에서 패배</b></td></tr></table>` },
      { t: "💡 이기는 요령", b: `<table><tr><td style="width:28%">출제자</td><td>욕심내서 큰 숫자를 주면 팀원이 헷갈립니다. <b>안평대군의 눈</b>과 가까운 힌트는 피하세요.</td></tr>
        <tr><td>팀원</td><td>확실한 것부터 엽니다. 숫자만큼 맞혔다면, 지난 차례에 못 찾은 낱말을 <b>한 번 더</b> 노려 볼 수 있습니다.</td></tr>
        <tr><td>모두</td><td>상대 편 힌트도 잘 들으세요. 상대 편 낱말을 피하는 데 도움이 됩니다.</td></tr></table>
        <div class="ex">한 판은 15~20분. 판마다 먼저 시작하는 편과 출제자가 바뀝니다.</div>` },
    ];
  }

  APP.games.letter = { title: "운영의 비밀 편지", init, render, hostAction, onMessage, tokens, view, phone, rules, R, TEAM };
})();
