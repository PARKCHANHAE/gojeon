/* 놀부의 박타기 — 25명 개인전 '더 탈까, 집에 갈까' (시뮬레이션 10,000판으로 맞춘 수치)
   · 보물: 남아 있는 사람끼리 똑같이 나누고, 나누고 남은 엽전은 놀부 차지(사라짐)
   · 재앙 5종 × 2장: 같은 재앙이 그날 두 번 나오면 박 속에 남은 사람은 그날 주머니를 모두 잃음
   · 보물단지: 그 박 뒤에 '혼자' 집에 간 사람만 차지
*/
(function () {
  const { esc } = APP;
  const BASE = [1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15, 17];
  const R = { mult: 6, copies: 2, arts: [10, 15, 20, 25, 30] };
  const HAZ = [
    { n: "옛 상전", i: "👴", t: "놀부의 옛 상전이 나타나 '네 이놈, 도망간 종놈!' 하며 재물을 빼앗아 간다" },
    { n: "걸인 떼", i: "🥣", t: "박 속에서 걸인 떼가 우르르 몰려나와 밥을 내놓으라 한다" },
    { n: "왈짜패", i: "👊", t: "건달 왈짜패가 튀어나와 몽둥이를 휘두른다" },
    { n: "장비", i: "🗡️", t: "삼국지의 장비가 고리눈을 부릅뜨고 호통을 친다" },
    { n: "똥벼락", i: "💩", t: "박을 타자마자 누런 똥물이 폭포처럼 쏟아진다" },
  ];

  function init() {
    return { phase: "lobby", days: 5, decSec: 10, auto: false, players: {}, kicked: {}, day: 0, deck: [], path: [], seen: {}, onPath: [], artsLeft: [],
      deadline: 0, last: null, busted: null, nextAt: 0, history: [] };
  }
  const named = (st) => Object.entries(st.players).filter(([, p]) => p.name && !p.needName);
  const inside = (st) => named(st).filter(([, p]) => p.inside);
  const fmt = (n) => `${n}냥`;

  function startGame(st) {
    for (const [, p] of Object.entries(st.players)) { p.bank = 0; p.arts = 0; p.hits = 0; p.cut = 0; p.inside = false; p.bag = 0; p.pred = null; p.predN = 0; p.predOK = 0; p.predLast = null; }
    st.day = 0; st.artsLeft = []; st.history = []; newDay(st);
  }
  function newDay(st) {
    st.day++;
    st.artsLeft.push(R.arts[(st.day - 1) % R.arts.length]);
    const deck = BASE.map((v) => ({ k: "T", v: v * R.mult }));
    for (let h = 0; h < HAZ.length; h++) for (let c = 0; c < R.copies; c++) deck.push({ k: "H", h });
    for (const a of st.artsLeft) deck.push({ k: "A", v: a });
    st.deck = APP.shuffle(deck); st.path = []; st.seen = {}; st.onPath = []; st.last = null; st.busted = null; st.dayGot = {};
    for (const [, p] of named(st)) { p.inside = true; p.bag = 0; p.choice = null; p.busted = false; }
    st.phase = "dayStart";
  }
  function reveal(st) {
    const c = st.deck.pop(); st.path.push(c);
    // 집에 있는 학생들의 예측 채점 (점수와 무관, 재미용)
    for (const [, p] of named(st)) if (p.pred && p.pred.at === st.path.length) { p.predN = (p.predN || 0) + 1; if ((c.k === "H") === (p.pred.g === "H")) p.predOK = (p.predOK || 0) + 1; p.predLast = (c.k === "H") === (p.pred.g === "H"); p.pred = null; }
    const ins = inside(st);
    for (const [, p] of ins) p.cut = (p.cut || 0) + 1;            // 박 속에서 함께 탄 박 수 (동점 가르기용)
    const info = { card: c };
    if (c.k === "T") {
      const each = ins.length ? Math.floor(c.v / ins.length) : 0;
      for (const [, p] of ins) p.bag += each;
      info.each = each; info.n = ins.length; info.lost = c.v - each * ins.length;
    } else if (c.k === "A") {
      st.onPath.push(c.v); st.artsLeft.splice(st.artsLeft.indexOf(c.v), 1);
    } else {
      st.seen[c.h] = (st.seen[c.h] || 0) + 1;
      if (st.seen[c.h] >= 2) {      // 날벼락
        info.bust = true; info.victims = ins.map(([, p]) => p.name); info.lostBag = ins.reduce((a, [, p]) => a + p.bag, 0);
        for (const [, p] of ins) { p.bag = 0; p.inside = false; p.busted = true; p.hits = (p.hits || 0) + 1; }
        st.last = info; st.phase = "dayEnd"; endDay(st); return;
      }
    }
    st.last = info;
    if (!st.deck.length) {          // 박이 다 떨어짐 → 남은 사람 모두 무사히 귀가
      for (const [, p] of inside(st)) { p.bank += p.bag; p.bag = 0; p.inside = false; }
      st.phase = "dayEnd"; endDay(st); return;
    }
    for (const [, p] of inside(st)) p.choice = null;
    st.phase = "decide"; st.deadline = Date.now() + st.decSec * 1000;
  }
  function resolve(st) {
    const ins = inside(st);
    const go = ins.filter(([, p]) => p.choice === "go");
    let art = 0;
    if (go.length === 1 && st.onPath.length) { art = st.onPath.reduce((a, b) => a + b, 0); go[0][1].arts += st.onPath.length; go[0][1].bag += art; st.onPath = []; }
    for (const [, p] of go) { p.bank += p.bag; st.dayGot[p.name] = p.bag; p.got = p.bag; p.bag = 0; p.inside = false; }
    st.result = { go: go.map(([, p]) => ({ n: p.name, v: p.got })), art, stay: inside(st).length };
    st.deadline = 0;
    if (!inside(st).length) { st.phase = "dayEnd"; endDay(st); return; }
    st.phase = "result"; st.nextAt = st.auto ? Date.now() + 3000 : 0;
  }
  function endDay(st) {
    st.deadline = 0;
    st.history.push({ day: st.day, cards: st.path.length, bust: !!(st.last && st.last.bust), victims: st.last && st.last.bust ? st.last.victims.length : 0 });
  }
  function ranking(st) {
    // 곳간 → 보물단지 → 박 속에서 버틴 박 수(배짱) 차례로 순위를 가름
    const rows = named(st).map(([t, p]) => ({ t, n: p.name, b: p.bank || 0, a: p.arts || 0, c: p.cut || 0 })).sort((x, y) => y.b - x.b || y.a - x.a || y.c - x.c);
    const ahead = (x, r) => x.b > r.b || (x.b === r.b && (x.a > r.a || (x.a === r.a && x.c > r.c)));
    rows.forEach((r) => { r.rank = 1 + rows.filter((x) => ahead(x, r)).length; r.tb = rows.some((x) => x !== r && x.b === r.b && x.a === r.a); });
    return rows;
  }

  /* ---------- 선생님 화면 ---------- */
  const cardHtml = (c, big) => {
    const s = big ? "" : "small";
    if (c.k === "T") return `<div class="bk ${s} t"><div class="bi">💰</div><div class="bv">${c.v}냥</div></div>`;
    if (c.k === "A") return `<div class="bk ${s} a"><div class="bi">🏺</div><div class="bv">보물단지 ${c.v}</div></div>`;
    return `<div class="bk ${s} h"><div class="bi">${HAZ[c.h].i}</div><div class="bv">${HAZ[c.h].n}</div></div>`;
  };
  function dangerBar(st) {
    return `<div class="danger">${HAZ.map((h, i) => `<span class="dz ${st.seen[i] ? "on" : ""}" title="${h.n}">${h.i}<small>${h.n}</small></span>`).join("")}
      <span class="muted" style="font-size:1vw;margin-left:.6vw">${Object.keys(st.seen).length ? "불 켜진 재앙이 <b>한 번 더</b> 나오면 날벼락!" : "아직 재앙이 나오지 않았소"}</span></div>`;
  }
  function board(st, n) {
    const rows = ranking(st).slice(0, n || 8);
    return `<div class="card lead"><h3>🏆 곳간 순위</h3>${rows.map((r) => `<div class="lr"><b>${r.rank}</b><span>${esc(r.n)}</span><span data-n="lb-${esc(r.n)}">${fmt(r.b)}${r.a ? ` <small>🏺${r.a}</small>` : ""}${r.tb && st.phase === "end" ? ` <small title="곳간이 같으면 박 속에서 더 많이 버틴 사람이 앞섭니다">🪚${r.c}</small>` : ""}</span></div>`).join("") || '<div class="muted">아직 없음</div>'}</div>`;
  }
  const sceneKey = (st) => (st.phase === "decide" || st.phase === "result" ? "play" : st.phase) + " " + st.day;
  function render(st, api) {
    let h = "";
    if (st.phase === "lobby") {
      const ps = Object.entries(st.players);
      h = `<div class="hhead"><div><div class="htitle serif">놀부의 박타기</div><div class="hsub"><span class="srctag">〈흥부전〉</span> 슬근슬근 톱질하세 — 금은보화일까, 날벼락일까?</div></div>
        <div style="text-align:right;line-height:2.4"><span class="muted">날 수 </span>${[3, 5].map((n) => `<button class="hbtn ${st.days === n ? "red" : "ghost"}" data-act="days" data-n="${n}">${n}일</button>`).join(" ")}
          &nbsp;<span class="muted">고민 시간 </span>${[7, 10, 15].map((n) => `<button class="hbtn ${st.decSec === n ? "red" : "ghost"}" data-act="sec" data-n="${n}">${n}초</button>`).join(" ")}
          <div class="hint">예상 진행 약 ${st.days === 3 ? 9 : 14}분 (규칙 설명 제외)</div></div></div>
        <div class="hrow"><div class="card" style="text-align:center"><div class="qr">${APP.qrSvg(api.url)}</div><div class="muted" style="margin-top:.6vw">한 사람에 폰 하나 — QR을 찍고<br><b>자기 이름</b>을 적어 들어오세요</div><div class="code">${esc(api.code)}</div></div>
        <div style="flex:1"><div class="card"><h3>박 타러 온 사람 ${named(st).length}명</h3><div class="chips">${ps.map(([t, p]) => APP.nameChip(t, p.needName ? "" : p.name, api.online(t), true)).join("") || '<span class="muted">아직 아무도 없어요</span>'}</div>
          <div class="hint" style="margin-top:.5vw">이름 옆 ✎ = 이름 다시 쓰게 하기 · ✕ = 내보내기 · 늦게 온 사람은 다음 날부터 함께해요</div></div>
          <div class="card" style="margin-top:1.2vw"><h3>규칙 한눈에</h3><p>• 박을 하나씩 탑니다. <b>💰 보물</b>은 박 속에 남은 사람끼리 똑같이 나눠 <b>주머니</b>에 넣습니다.<br>
            • 박을 탈 때마다 폰으로 <b>🪚 더 탄다</b> / <b>🏠 집에 간다</b>를 몰래 고릅니다. 집에 가면 주머니가 <b>곳간</b>에 들어가 안전해집니다.<br>
            • <b>같은 재앙이 두 번</b> 나오면 날벼락! 박 속에 남은 사람은 그날 주머니를 모두 잃습니다.<br>• ${st.days}일 뒤 곳간이 가장 큰 사람이 이깁니다. <span class="muted">(곳간이 같으면 보물단지 → 박 속에서 더 많이 버틴 사람 순)</span></p></div>
          <div class="actrow" style="text-align:right;margin-top:1.2vw"><button class="hbtn big red" data-act="start" ${named(st).length >= 2 ? "" : "disabled"}>박타기 시작</button></div></div></div>`;
    } else if (st.phase === "end") {
      const rows = ranking(st); const top = rows.filter((r) => r.rank <= 3);
      const H = st.history;
      h = `<div class="hhead"><div class="htitle serif">놀부의 박타기 — ${st.days}일이 지났소</div></div>
        <div class="hrow"><div class="card" style="flex:1.2;text-align:center"><div class="podium">${[2, 1, 3].map((k) => { const ws = top.filter((r) => r.rank === k); return ws.length ? `<div class="pd p${k}"><div class="pn">${ws.map((r) => esc(r.n)).join("<br>")}</div><div class="pb">${k}위<br><small>${fmt(ws[0].b)}</small></div></div>` : ""; }).join("")}</div></div>
          <div style="flex:1">${board(st, 10)}</div></div>
        <div class="card" style="margin-top:1vw"><h3>날마다 있었던 일</h3>${H.map((x) => `<span class="chip">${x.day}일째: 박 ${x.cards}개 · ${x.bust ? `날벼락 ${x.victims}명` : "모두 무사히 귀가"}</span>`).join(" ")}${(() => { const P = named(st).map(([, p]) => p).filter((p) => (p.predN || 0) >= 3).sort((a, b) => b.predOK / b.predN - a.predOK / a.predN || b.predOK - a.predOK); return P.length ? ` <span class="chip on">🔮 예측왕: ${esc(P[0].name)} (${P[0].predN}번 중 ${P[0].predOK}번)</span>` : ""; })()}</div>
        <div class="card" style="margin-top:1vw"><h3>이야기해 봅시다</h3><p>① 언제 집에 갔나요? 그때 무엇을 보고 결정했나요? 다른 사람이 남아 있는 것이 내 결정에 영향을 주었나요?<br>② 놀부는 왜 박을 끝까지 탔을까요? 놀부의 욕심과 오늘 내 선택은 무엇이 같고 무엇이 다른가요?<br>③ 흥부의 박과 놀부의 박은 왜 달랐을까요? 이야기는 '운'이 아니라 무엇이 결과를 갈랐다고 말하나요?</p></div>
        <div class="actrow" style="text-align:right;margin-top:1vw"><button class="hbtn big red" data-act="again">🔁 한 판 더</button></div>`;
    } else {
      const ins = inside(st).length, total = named(st).length, L = st.last;
      let main = "", btn = "";
      if (st.phase === "dayStart") {
        main = `<div class="big-msg">🎃 ${st.day}일째 아침 — 놀부네 지붕에 박이 주렁주렁 열렸소</div><p style="font-size:1.5vw;margin-top:.6vw">${total}명 모두 박 속으로! 첫 박을 타 봅시다. 슬근슬근 톱질하세~</p>
          ${st.artsLeft.length ? `<p style="font-size:1.3vw">이번 박 더미에는 🏺 보물단지 <b>${st.artsLeft.length}개</b>가 숨어 있소 (혼자 집에 가는 사람만 차지)</p>` : ""}`;
        btn = `<button class="hbtn big red" data-act="reveal">🪚 첫 박 타기</button>`;
      } else if (L) {
        const c = L.card;
        let msg = "";
        if (L.bust) msg = `<div class="big-msg" style="color:var(--red)">${HAZ[c.h].i} 또 ${HAZ[c.h].n}! 날벼락이 떨어졌소!</div><p style="font-size:1.4vw">${HAZ[c.h].t}.<br>박 속에 남아 있던 <b>${L.victims.length}명</b>이 그날 주머니(${fmt(L.lostBag)})를 모두 잃었소.</p>`;
        else if (c.k === "T") msg = `<div class="big-msg">💰 엽전 ${c.v}냥이 쏟아졌소!</div><p style="font-size:1.4vw">박 속 ${L.n}명이 <b>${L.each}냥씩</b> 나눠 가졌소${L.lost ? ` <span class="muted">(나누고 남은 ${L.lost}냥은 놀부 차지)</span>` : ""}</p>`;
        else if (c.k === "A") msg = `<div class="big-msg">🏺 보물단지 ${c.v}냥!</div><p style="font-size:1.4vw">바로 다음에 <b>혼자서</b> 집에 가는 사람이 차지하오. 둘 이상 함께 가면 아무도 못 가져가오.</p>`;
        else msg = `<div class="big-msg">${HAZ[c.h].i} ${HAZ[c.h].n}이(가) 나타났소!</div><p style="font-size:1.4vw">${HAZ[c.h].t}. 다행히 처음이라 피해는 없소… <b style="color:var(--red)">한 번 더 나오면 날벼락!</b></p>`;
        const bs = L.bust ? 'data-sfx="bust" data-fx="shake"' : c.k === "T" ? 'data-sfx="coin"' : c.k === "A" ? 'data-sfx="jar"' : 'data-sfx="hazard"';
        main = `<div class="hrow" style="align-items:center"><div class="bigcard" data-k="b${st.day}-${st.path.length}" ${bs}>${cardHtml(c, true)}</div><div style="flex:1;text-align:center">${msg}</div></div>`;
        if (st.phase === "decide") {
          const done = inside(st).filter(([, p]) => p.choice).length;
          main += `<div class="decbox"><div style="font-size:1.7vw;font-weight:900">🤫 박 속 ${ins}명: 폰으로 <span style="color:var(--green)">🪚 더 탄다</span> / <span style="color:var(--blue)">🏠 집에 간다</span></div>
            <div class="timer" data-deadline="${st.deadline}">${APP.fmtTime(st.deadline - Date.now())}</div><div class="muted">${done}/${ins}명 결정 · 안 누르면 계속 타는 것으로 칩니다</div></div>`;
          btn = `<button class="hbtn ghost" data-act="resolve">지금 공개</button>`;
        } else if (st.phase === "result") {
          const R2 = st.result;
          main += `<div class="decbox" data-k="r${st.day}-${st.path.length}" data-sfx="${R2.go.length ? "coin" : "pop"}">${R2.go.length ? `<div style="font-size:1.6vw;font-weight:900">🏠 집에 간 사람 ${R2.go.length}명</div><div class="chips" style="justify-content:center;margin:.5vw 0">${R2.go.map((g) => `<span class="chip done">${esc(g.n)} +${g.v}냥</span>`).join("")}</div>${R2.art ? `<div style="font-size:1.4vw">🏺 혼자 집에 가서 보물단지 ${R2.art}냥까지 챙겼소!</div>` : ""}`
            : `<div style="font-size:1.6vw;font-weight:900">아무도 집에 가지 않았소!</div>`}<div style="font-size:1.4vw;margin-top:.3vw">박 속에 남은 사람: <b>${R2.stay}명</b></div></div>`;
          btn = `<label class="muted" style="font-size:1vw;margin-right:.8vw"><input type="checkbox" data-act="auto" ${st.auto ? "checked" : ""}> 3초 뒤 자동으로 다음 박</label><button class="hbtn big red" data-act="reveal">🪚 다음 박 타기</button>`;
        } else if (st.phase === "dayEnd") {
          if (!L.bust) main += `<div class="decbox"><div style="font-size:1.6vw;font-weight:900">🏠 모두 집에 갔소. ${st.day}일째 박타기 끝!</div></div>`;
          btn = st.day >= st.days ? `<button class="hbtn big red" data-act="end">🏆 최종 결과</button>` : `<button class="hbtn big red" data-act="next">🌅 ${st.day + 1}일째로</button>`;
        }
      }
      h = `<div class="hhead"><div><span class="phase">${st.day}/${st.days}일째</span> <span class="htitle serif" style="margin-left:1vw">놀부의 박타기</span></div>
          <div style="font-size:1.4vw">박 속에 남은 사람 <b style="color:var(--red)">${ins}</b>/${total}명</div></div>
        ${dangerBar(st)}
        <div class="hrow" style="margin-top:.8vw"><div style="flex:3"><div class="card" style="text-align:center">${main}</div>
          <div class="pathrow">${st.path.map((c, i) => `<div class="pk" data-k="p${st.day}-${i}">${cardHtml(c)}</div>`).join("")}${st.onPath.length ? `<span class="muted" style="align-self:center;margin-left:.6vw">바닥에 🏺 ${st.onPath.length}개</span>` : ""}</div></div>
          <div style="flex:1">${board(st)}</div></div>
        <div class="actrow" style="text-align:right;margin-top:1vw">${btn}</div>`;
    }
    return h + `<div class="topbar"><button class="hbtn ghost" data-act="new">새 게임</button></div>`;
  }

  function tick(st) {
    if (st.phase === "decide") {
      const ins = inside(st);
      if ((st.deadline && Date.now() > st.deadline) || (ins.length && ins.every(([, p]) => p.choice))) { resolve(st); return true; }
    }
    if (st.phase === "result" && st.auto && st.nextAt && Date.now() > st.nextAt) { st.nextAt = 0; reveal(st); return true; }
    return false;
  }
  function hostAction(st, act, d, api) {
    if (act === "new") { api.newGame(); return false; }
    if (st.phase === "lobby") {
      if (act === "days") { st.days = Number(d.n) === 3 ? 3 : 5; return; }
      if (act === "sec") { st.decSec = [7, 10, 15].includes(Number(d.n)) ? Number(d.n) : 10; return; }
      if (act === "rename" || act === "kick") return APP.lobbyAct(st, act, d) ? undefined : false;
      if (act === "start" && named(st).length >= 2) { startGame(st); return; }
      return false;
    }
    if (act === "auto") { st.auto = !st.auto; if (st.auto && st.phase === "result") st.nextAt = Date.now() + 3000; return; }
    if (act === "reveal" && (st.phase === "dayStart" || st.phase === "result")) { reveal(st); return; }
    if (act === "resolve" && st.phase === "decide") { resolve(st); return; }
    if (act === "next" && st.phase === "dayEnd" && st.day < st.days) { newDay(st); return; }
    if (act === "end" && st.phase === "dayEnd" && st.day >= st.days) { st.phase = "end"; return; }
    if (act === "again" && st.phase === "end") { startGame(st); return; }
    return false;
  }
  const make = () => ({ name: "", bank: 0, arts: 0, bag: 0, inside: false });
  function onMessage(st, tok, m, api) {
    if (m.t === "rejoin") return APP.rejoin(st, tok, m, make) ? undefined : false;
    if (m.t === "hello") { const p = APP.hello(st, tok, m, make); return p === "kicked" ? false : undefined; }
    const p = st.players[tok]; if (!p || !p.name || p.needName) return false;
    if (m.t === "choose" && st.phase === "decide" && p.inside && (m.c === "go" || m.c === "stay")) { p.choice = m.c; return; }
    if (m.t === "pred" && !p.inside && (st.phase === "decide" || st.phase === "result") && (m.g === "T" || m.g === "H")) { p.pred = { at: st.path.length + 1, g: m.g }; return; }
    return false;
  }
  function tokens(st) { return Object.keys(st.players).concat(Object.keys(st.kicked || {})); }

  /* ---------- 학생 폰 ---------- */
  function view(st, tok) {
    const b = APP.viewBase(st, tok); if (b) return b;
    const p = st.players[tok]; if (!p) return { s: "wait" };
    const v = { s: st.phase, day: st.day, days: st.days, bank: p.bank || 0, bag: p.bag || 0, inside: !!p.inside, choice: p.choice || null, busted: !!p.busted, arts: p.arts || 0,
      seen: Object.keys(st.seen).map(Number), nIn: inside(st).length, deadline: st.deadline };
    if (st.last) { const c = st.last.card; v.card = c.k === "T" ? `💰 ${c.v}냥` : c.k === "A" ? `🏺 보물단지` : `${HAZ[c.h].i} ${HAZ[c.h].n}`; v.each = st.last.each; v.bust = !!st.last.bust; }
    if (st.phase === "result" && st.result) { const me = st.result.go.find((g) => g.n === p.name); if (me) v.got = me.v; }
    if (!p.inside && (st.phase === "decide" || st.phase === "result")) { v.canPred = true; v.pred = p.pred && p.pred.at === st.path.length + 1 ? p.pred.g : null; }
    v.predOK = p.predOK || 0; v.predN = p.predN || 0; v.predLast = p.predLast;
    if (st.phase === "dayEnd" || st.phase === "end") { const r = ranking(st).find((x) => x.t === tok); if (r) { v.rank = r.rank; v.of = named(st).length; } }
    return v;
  }
  function phone(v) {
    if (v.s === "wait" || !v.seen) return `<div class="ph"><div class="wait">연결 중…</div></div>`;
    const top = `<div class="pcard"><div class="stat"><span>🏠 내 곳간 (안전)</span><b>${v.bank}냥</b></div>${v.inside ? `<div class="stat"><span>👝 오늘 주머니 (위험)</span><b style="color:var(--red)">${v.bag}냥</b></div>` : ""}${v.arts ? `<div class="stat"><span>🏺 보물단지</span><b>${v.arts}개</b></div>` : ""}</div>`;
    if (v.s === "lobby") return `<div class="ph"><h1>입장 완료!</h1><p>선생님이 시작할 때까지 기다려 주세요.</p><p class="muted">박을 탈 때마다 이 폰으로 <b>더 탄다 / 집에 간다</b>를 고르게 돼요.</p></div>`;
    if (v.s === "end" && !v.rank) return `<div class="ph"><div class="wait">게임이 끝났어요. 화면을 보세요.</div></div>`;
    if (v.s === "end") return `<div class="ph">${top}<div class="pcard role"><div class="muted">최종 순위</div><div class="rn">${v.rank}위 <small>/ ${v.of}명</small></div><p>곳간 ${v.bank}냥</p></div><p class="muted" style="text-align:center">화면을 보며 이야기해 보세요.</p></div>`;
    const head = `<div class="muted" style="text-align:center">🎃 ${v.day}/${v.days}일째 · 박 속 ${v.nIn}명</div>`;
    const danger = v.seen.length ? `<div class="pcard" style="text-align:center;background:var(--badtint)"><b>이미 나온 재앙</b><div style="font-size:28px;margin:4px 0">${v.seen.map((h) => HAZ[h].i).join(" ")}</div><span class="muted">이 중 하나가 또 나오면 주머니를 잃어요</span></div>` : "";
    if (v.s === "decide" && v.inside) {
      return `<div class="ph">${head}${top}${v.card ? `<div style="text-align:center;font-size:18px;margin:6px 0">방금 나온 박: <b>${esc(v.card)}</b>${v.each != null ? ` (+${v.each}냥씩)` : ""}</div>` : ""}${danger}
        <button class="pbtn green ${v.choice === "stay" ? "sent" : ""}" style="font-size:24px;padding:22px" data-send="choose" data-c="stay">🪚 더 탄다</button>
        <button class="pbtn blue ${v.choice === "go" ? "sent" : ""}" style="font-size:24px;padding:22px" data-send="choose" data-c="go">🏠 집에 간다 <span style="font-size:15px;font-weight:400">(+${v.bag}냥 곳간으로)</span></button>
        <p class="muted" style="text-align:center">${v.choice ? `지금 선택: <b>${v.choice === "go" ? "집에 간다" : "더 탄다"}</b> · 시간 안에 바꿀 수 있어요` : "안 누르면 계속 타는 것으로 쳐요"}</p></div>`;
    }
    let msg;
    if (v.s === "dayStart") msg = "🎃 새 날이 밝았어요! 곧 박을 탑니다.";
    else if (v.busted) msg = "⚡ 날벼락! 오늘 주머니를 잃었어요.<br><span class='muted'>곳간은 안전해요. 다음 날을 노리세요.</span>";
    else if (!v.inside && v.s !== "dayEnd") msg = v.got != null ? `🏠 집에 왔어요! <b>+${v.got}냥</b>이 곳간에 들어갔어요.` : "🏠 오늘은 집에 있어요. 화면을 보며 응원하세요!";
    else if (v.s === "result") msg = "🪚 박 속에 남았어요. 다음 박을 기다려요…";
    else if (v.s === "dayEnd") msg = v.rank ? `${v.day}일째 끝! 지금 <b>${v.rank}위</b> / ${v.of}명` : `${v.day}일째 끝! 다음 날부터 함께해요.`;
    else msg = "화면을 보세요";
    const pred = v.canPred ? `<div class="pcard" style="text-align:center"><b>🔮 심심풀이 예측 — 다음 박은?</b><div class="muted" style="font-size:13px">점수와는 상관없어요 · 지금까지 ${v.predN}번 중 ${v.predOK}번 맞힘${v.predLast === true ? " · 방금 맞혔어요!" : ""}</div>
        <div style="display:flex;gap:8px;margin-top:8px"><button class="pbtn green ${v.pred === "T" ? "sent" : ""}" style="flex:1;margin:0" data-send="pred" data-g="T">💰 보물</button><button class="pbtn red ${v.pred === "H" ? "sent" : ""}" style="flex:1;margin:0" data-send="pred" data-g="H">⚡ 재앙</button></div></div>` : "";
    return `<div class="ph">${head}${top}<div class="wait">${msg}</div>${pred}</div>`;
  }

  function rules(st) {
    const D = st.days || 5;
    return [
      { t: "🎃 놀부의 박타기 — 무엇을 겨루나", b: `<p class="big">놀부가 제비 다리를 부러뜨려 얻은 박씨… 지붕에 박이 주렁주렁 열렸습니다.</p>
        <p>박 속에는 <b>금은보화</b>도 있지만, 놀부를 혼내 줄 <b>재앙</b>도 숨어 있습니다.</p>
        <div class="ex"><b>${D}일</b> 동안 박을 타서 <b>내 곳간</b>에 엽전을 가장 많이 모은 사람이 이깁니다. 모두 한 사람 한 사람 따로 겨룹니다.<br><small>곳간이 같으면 보물단지를 더 가진 사람, 그것도 같으면 박 속에서 박을 더 많이 버틴 사람이 앞섭니다.</small></div>` },
      { t: "🪚 하루는 이렇게 흘러갑니다", b: `<div class="flow"><div><b>①</b>박을 하나 탄다<br><span class="muted">TV에 공개</span></div><div><b>②</b>💰 보물이면<br>박 속 사람끼리<br>똑같이 나눔</div>
        <div><b>③</b>폰으로 몰래<br>🪚 더 탄다<br>🏠 집에 간다</div><div><b>④</b>집에 가면<br>주머니가 곳간으로<br><span class="muted">이제 안전!</span></div></div>
        <div class="ex">나누고 남은 엽전은 <b>놀부 차지</b>(사라짐). 사람이 적게 남을수록 한 사람 몫이 커집니다!</div>` },
      { t: "⚡ 같은 재앙이 두 번이면 날벼락", b: `<p>재앙은 다섯 가지: ${HAZ.map((h) => `${h.i} ${h.n}`).join(" · ")}</p>
        <table><tr><td style="width:30%">처음 나온 재앙</td><td>피해 없음. 하지만 경고!</td></tr><tr><td><b style="color:var(--red)">같은 재앙이 또 나오면</b></td><td>박 속에 남은 사람은 그날 <b>주머니를 모두 잃고</b> 하루가 끝납니다. (곳간은 안전)</td></tr></table>
        <div class="ex">재앙이 하나둘 쌓일수록 위험해집니다. 언제 집에 갈지가 이 게임의 전부입니다.</div>` },
      { t: "🏺 보물단지와 눈치 싸움", b: `<p>날마다 박 더미에 <b>🏺 보물단지</b>가 하나씩 더 숨겨집니다.</p>
        <div class="ex">보물단지가 나온 뒤 <b>딱 한 사람만</b> 집에 가면 그 사람이 독차지합니다. 둘 이상 함께 가면 아무도 못 가져가고 바닥에 그대로 남습니다.</div>
        <p style="margin-top:1vw">⏱ 고민 시간은 <b>${st.decSec || 10}초</b>. 아무것도 안 누르면 <b>계속 타는 것</b>으로 칩니다.</p>` },
    ];
  }

  APP.games.bak = { title: "놀부의 박타기", sceneKey, init, render, hostAction, onMessage, tokens, view, phone, tick, rules, R, HAZ };
})();
