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
    st.deck = APP.shuffle(deck); st.path = []; st.seen = {}; st.onPath = []; st.last = null; st.busted = null; st.dayGot = {}; st.sawUntil = 0; st.endWhy = null; st.result = null;
    for (const [, p] of named(st)) { p.inside = true; p.bag = 0; p.choice = null; p.busted = false; }
    st.phase = "dayStart";
  }
  const SAW = 1700;      // 톱질 연출 시간(ms): 이 동안에는 결과를 숨기고 박을 켜는 모습만 보여 줌
  function reveal(st) {
    const pre = inside(st); st.sawIns = pre.map(([, p]) => p.name); st.sawBag = pre.length ? pre[0][1].bag : 0;
    st.revAt = Date.now(); st.sawUntil = st.openAt = st.revAt + SAW; st.endWhy = null;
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
        st.last = info; st.phase = "dayEnd"; st.endWhy = "bust"; endDay(st); return;
      }
    }
    st.last = info;
    if (!st.deck.length) {          // 박이 다 떨어짐 → 남은 사람 모두 무사히 귀가
      for (const [, p] of inside(st)) { p.bank += p.bag; st.dayGot[p.name] = p.bag; p.bag = 0; p.inside = false; }
      st.phase = "dayEnd"; st.endWhy = "empty"; endDay(st); return;
    }
    for (const [, p] of inside(st)) p.choice = null;
    st.phase = "decide"; st.deadline = Date.now() + SAW + st.decSec * 1000;
  }
  function resolve(st) {
    const ins = inside(st);
    const go = ins.filter(([, p]) => p.choice === "go");
    let art = 0;
    if (go.length === 1 && st.onPath.length) { art = st.onPath.reduce((a, b) => a + b, 0); go[0][1].arts += st.onPath.length; go[0][1].bag += art; st.onPath = []; }
    for (const [, p] of go) { p.bank += p.bag; st.dayGot[p.name] = p.bag; p.got = p.bag; p.bag = 0; p.inside = false; }
    st.result = { go: go.map(([, p]) => ({ n: p.name, v: p.got })), art, stay: inside(st).length };
    st.deadline = 0; st.resAt = Date.now();
    if (!inside(st).length) { st.phase = "dayEnd"; st.endWhy = "home"; endDay(st); return; }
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
  /* ---------- 놀이 화면: 지붕(남은 박) · 무대(지금 일어나는 일) · 박 속/집 · 마당(연 박) ---------- */
  const sawingNow = (st) => !!(st.sawUntil && Date.now() < st.sawUntil);
  const ago = (t) => (t ? Math.max(0, (Date.now() - t) / 1000) : 99);
  const dl = (base, el) => `animation-delay:${(base - el).toFixed(2)}s`;        // 다시 그려도 움직임이 처음부터 되풀이되지 않게
  const shownPath = (st) => (sawingNow(st) ? st.path.slice(0, -1) : st.path);
  function seenOf(path) { const s = {}; for (const c of path) if (c.k === "H") s[c.h] = (s[c.h] || 0) + 1; return s; }
  function dangerBar(st) {
    const seen = seenOf(shownPath(st));
    return `<div class="danger b2">${HAZ.map((h, i) => `<span class="dz ${seen[i] ? "on" : ""} ${seen[i] >= 2 ? "two" : ""}" title="${h.n}">${h.i}<small>${h.n}</small></span>`).join("")}</div>`;
  }
  /* 지붕 위에 남은 박 */
  function roofSvg(n) {
    const W = 1000, sp = 900 / Math.max(1, n), r = Math.max(8, Math.min(24, sp * 0.38));
    let g = "", vine = "M30 74";
    for (let i = 0; i < n; i++) {
      const x = 50 + (i + 0.5) * sp, y = 74 - (i % 2) * 9 - r * 0.2;
      vine += ` Q${(x - sp / 2).toFixed(1)} ${i % 2 ? 50 : 66} ${x.toFixed(1)} ${(y - r * 0.9).toFixed(1)}`;
      g += `<g><ellipse cx="${x.toFixed(1)}" cy="${(y + r * 0.75).toFixed(1)}" rx="${(r * 0.9).toFixed(1)}" ry="${(r * 0.25).toFixed(1)}" fill="rgba(80,50,10,.18)"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#EEF3D6" stroke="#B9C88A" stroke-width="2.5"/><ellipse cx="${(x - r * 0.35).toFixed(1)}" cy="${(y - r * 0.35).toFixed(1)}" rx="${(r * 0.3).toFixed(1)}" ry="${(r * 0.18).toFixed(1)}" fill="#fff" opacity=".8"/></g>`;
    }
    let thatch = ""; for (let x = 20; x < W; x += 26) thatch += `M${x} ${92 + Math.sin(x) * 3} l-6 30 `;
    return `<svg class="roof" viewBox="0 0 ${W} 130" preserveAspectRatio="none"><path d="M0 130 L0 100 Q500 66 1000 100 L1000 130Z" fill="#E9C77E"/><path d="${thatch}" stroke="#C9A257" stroke-width="2.5" fill="none" opacity=".7"/><path d="M0 100 Q500 66 1000 100" stroke="#B88A3E" stroke-width="5" fill="none"/>
      <path d="${vine}" stroke="#7CB86A" stroke-width="3.5" fill="none" opacity=".9"/>${g}${n ? "" : `<text x="500" y="70" text-anchor="middle" font-size="26" font-weight="800" fill="#8A6A2E">지붕에 박이 하나도 남지 않았소</text>`}</svg>`;
  }
  /* 큰 박: 기다림 / 톱질 / 열림 */
  const ZIG = (() => { const p = []; for (let x = 40, k = 0; x <= 260; x += 15, k++) p.push(`${x},${k % 2 ? 140 : 126}`); return p; })();
  const GBODY = `<ellipse cx="150" cy="150" rx="106" ry="92" fill="#EEF3D6" stroke="#B9C88A" stroke-width="4"/><ellipse cx="110" cy="112" rx="32" ry="18" fill="#fff" opacity=".75" transform="rotate(-28 110 112)"/>`;
  const GSTEM = `<path d="M150 60 C147 48 152 40 162 34" stroke="#6E8B3D" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M160 38 C182 18 214 24 218 40 C198 54 176 52 160 38Z" fill="#7CC36A"/>`;
  const GSHADOW = `<ellipse cx="150" cy="248" rx="104" ry="9" fill="rgba(0,0,0,.09)"/>`;
  const gourdWait = () => `<svg class="gd" viewBox="0 0 300 262">${GSHADOW}<g class="gsway">${GSTEM}${GBODY}</g></svg>`;
  function gourdSaw(st) {
    const el = ago(st.revAt);
    let teeth = "M44 146"; for (let x = 44; x < 236; x += 12) teeth += ` l6 9 l6 -9`;
    return `<svg class="gd saw" viewBox="0 0 300 262">${GSHADOW}<g class="gwob">${GSTEM}${GBODY}<polyline class="cut" points="${ZIG.join(" ")}" fill="none" stroke="#7A8A4A" stroke-width="4" style="${dl(0, el)}"/></g>
      <g class="sawg"><path d="${teeth}" fill="#C9D1D9" stroke="#8B95A1" stroke-width="1.5"/><rect x="40" y="124" width="200" height="22" rx="4" fill="#DDE3EA" stroke="#8B95A1" stroke-width="2.5"/><rect x="236" y="114" width="58" height="40" rx="12" fill="#9C6B3E" stroke="#6F4A26" stroke-width="2.5"/></g>
      <g class="dust">${[[70, 160], [110, 170], [200, 166], [236, 158], [160, 176]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${4 + (i % 3)}" fill="#E9D9A6" style="animation-delay:${(i * 0.17).toFixed(2)}s"/>`).join("")}</g></svg>`;
  }
  function gourdOpen(st, c) {
    const el = ago(st.openAt);
    const top = `0,0 300,0 300,133 ${ZIG.slice().reverse().join(" ")} 0,133`, bot = `0,133 ${ZIG.join(" ")} 300,133 300,262 0,262`;
    const kind = c.k === "T" ? "t" : c.k === "A" ? "a" : st.last && st.last.bust ? "x" : "h";
    const icon = c.k === "T" ? "💰" : c.k === "A" ? "🏺" : HAZ[c.h].i;
    return `<svg class="gd open k-${kind}" viewBox="0 0 300 262"><defs><clipPath id="bkTop"><polygon points="${top}"/></clipPath><clipPath id="bkBot"><polygon points="${bot}"/></clipPath>
        <radialGradient id="bkGlow"><stop offset="0" stop-color="var(--glow)" stop-opacity=".9"/><stop offset="1" stop-color="var(--glow)" stop-opacity="0"/></radialGradient></defs>
      ${GSHADOW}<circle class="glow" cx="150" cy="122" r="100" fill="url(#bkGlow)" style="${dl(0.15, el)}"/>
      <g clip-path="url(#bkBot)">${GBODY}</g><ellipse cx="150" cy="134" rx="96" ry="13" fill="#FFFBEA" stroke="#D8DDB5" stroke-width="2"/>
      <text class="gc" x="150" y="104" text-anchor="middle" dominant-baseline="central" font-size="96" style="${dl(0.2, el)}">${icon}</text>
      <g class="cap" style="${dl(0, el)}"><g clip-path="url(#bkTop)">${GSTEM}${GBODY}</g></g></svg>`;
  }
  function caption(st, c) {
    const L = st.last;
    if (L.bust) return `<div class="gcap bad"><b>${HAZ[c.h].i} 또 ${HAZ[c.h].n}! 날벼락!</b><span>${HAZ[c.h].t}</span></div>`;
    if (c.k === "T") return `<div class="gcap gold"><b>💰 엽전 ${c.v}냥</b><span>박 속 ${L.n}명이 <b>${L.each}냥씩</b> 나눔${L.lost ? ` · 남은 ${L.lost}냥은 놀부 차지` : ""}</span></div>`;
    if (c.k === "A") return `<div class="gcap art"><b>🏺 보물단지 ${c.v}냥</b><span>다음에 <b>혼자</b> 집에 가는 사람이 차지</span></div>`;
    return `<div class="gcap warn"><b>${HAZ[c.h].i} ${HAZ[c.h].n}${APP.josa(HAZ[c.h].n, "이", "가")} 나타났소</b><span>처음이라 피해 없음 · <b>한 번 더 나오면 날벼락!</b></span></div>`;
  }
  function stepper(st, sawing) {
    if (st.phase === "dayEnd") return `<div class="bstep"><div class="bs on end">🌙 ${st.day}일째 박타기 끝</div></div>`;
    const cur = st.phase === "decide" && !sawing ? 2 : st.phase === "result" ? 3 : 1;
    const S = [["🪚", "박 타기", "선생님이 톱질"], ["🤫", "더 탈까? 집에 갈까?", "박 속 사람만 폰으로"], ["🏠", "누가 집에 갔나", "모두 공개"]];
    return `<div class="bstep">${S.map((x, i) => `<div class="bs ${i + 1 === cur ? "on" : ""}"><b>${i + 1}</b>${x[0]} ${x[1]}<small>${x[2]}</small></div>`).join('<span class="bsa">▸</span>')}</div>`;
  }
  /* 박 속 / 집 두 구역: 누가 어디 있는지 한눈에 */
  function zones(st, sawing) {
    const all = named(st).map(([, p]) => p);
    let ins, bag;
    if (sawing) { ins = all.filter((p) => st.sawIns.includes(p.name)); bag = st.sawBag; }
    else { ins = all.filter((p) => p.inside); bag = ins.length ? ins[0].bag : 0; }
    const insSet = new Set(ins.map((p) => p.name));
    const bust = !sawing && st.endWhy === "bust";
    const victims = bust ? all.filter((p) => p.busted) : [];
    const home = all.filter((p) => !insSet.has(p.name) && !(bust && p.busted));
    const el = ago(st.resAt);
    const justWent = st.phase === "result" || (st.phase === "dayEnd" && st.endWhy === "home") ? new Set((st.result ? st.result.go : []).map((g) => g.n)) : new Set();
    const decide = st.phase === "decide" && !sawing;
    const inChips = bust ? victims.map((p) => `<span class="chip zb">⚡ ${esc(p.name)}</span>`).join("")
      : ins.map((p) => `<span class="chip ${decide && p.choice ? "ok" : ""}">${decide ? (p.choice ? "✔ " : "… ") : ""}${esc(p.name)}</span>`).join("");
    const homeChips = home.map((p) => { const g = st.dayGot && st.dayGot[p.name]; const nw = justWent.has(p.name);
      return `<span class="chip ${nw ? "arrive" : ""}" ${nw ? `style="${dl(0.1, el)}"` : ""}>${esc(p.name)}${g != null ? ` <small>+${g}</small>` : p.busted ? ` <small class="lost">⚡</small>` : ""}</span>`; }).join("");
    const inHead = bust ? `⚡ 날벼락 맞은 사람 ${victims.length}명 <small>오늘 주머니를 모두 잃음</small>`
      : `🎃 박 속 ${ins.length}명 <small>${ins.length ? `한 사람 주머니 <b>${bag}냥</b> · 날벼락이면 모두 잃음` : "아무도 없음"}</small>`;
    return `<div class="bzones"><div class="bz in ${bust ? "bustz" : ""}"><div class="bzh">${inHead}</div><div class="chips">${inChips || '<span class="muted">—</span>'}</div></div>
      <div class="bz home"><div class="bzh">🏠 오늘 집에 간 사람 ${home.length}명 <small>곳간에 넣어 안전</small></div><div class="chips">${homeChips || '<span class="muted">아직 아무도 안 갔소</span>'}</div></div></div>`;
  }
  function playScreen(st) {
    const sawing = sawingNow(st), total = named(st).length, L = st.last;
    const deckN = st.deck.length;
    const seen = seenOf(shownPath(st));
    const risk = Object.values(seen).filter((k) => k === 1).length;   // 불 켜진 재앙의 짝 = 날벼락 박
    let left = "", right = "", btn = "";
    if (sawing) {
      left = `<div data-k="saw${st.day}-${st.path.length}" data-sfx="saw">${gourdSaw(st)}</div>`;
      right = `<div class="bq"><div class="bqh">🪚 슬근슬근 톱질하세~</div><p>${st.sawIns.length}명이 들어앉은 박을 켜는 중…<br>금은보화일까, 날벼락일까?</p></div>`;
    } else if (st.phase === "dayStart") {
      left = gourdWait();
      right = `<div class="bq"><div class="bqh">🌅 ${st.day}일째 아침</div><p>놀부네 지붕에 박이 주렁주렁 열렸소.<br><b>${total}명 모두 박 속</b>에서 시작하오.</p>
        ${st.artsLeft.length ? `<p class="sm">박 더미 속에 🏺 보물단지 <b>${st.artsLeft.length}개</b> (혼자 집에 가는 사람만 차지)</p>` : ""}</div>`;
      btn = `<button class="hbtn big red" data-act="reveal">🪚 첫 박 타기</button>`;
    } else if (st.phase === "decide") {
      const ins = inside(st), done = ins.filter(([, p]) => p.choice).length;
      left = `<div data-k="b${st.day}-${st.path.length}" ${L.card.k === "T" ? 'data-sfx="coin"' : L.card.k === "A" ? 'data-sfx="jar"' : 'data-sfx="hazard"'}>${gourdOpen(st, L.card)}${caption(st, L.card)}</div>`;
      right = `<div class="bq ask"><div class="bqh">🤫 더 탈까, 집에 갈까?</div><p>박 속 <b>${ins.length}명</b>만 폰으로 몰래 고르시오</p>
        <div class="timer" data-deadline="${st.deadline}">${APP.fmtTime(st.deadline - Date.now())}</div>
        <div class="bqd"><b>${done}</b>/${ins.length}명 결정 <span class="muted">· 안 누르면 계속 타는 것으로 침</span></div></div>`;
      btn = `<button class="hbtn ghost" data-act="resolve">지금 공개</button>`;
    } else if (st.phase === "result") {
      const R2 = st.result, el = ago(st.resAt);
      left = gourdWait();
      right = `<div class="bq" data-k="r${st.day}-${st.path.length}" data-sfx="${R2.go.length ? "coin" : "pop"}">${R2.go.length
          ? `<div class="bqh">🏠 ${R2.go.length}명이 집에 갔소!</div><p>${R2.go.map((g) => `<b>${esc(g.n)}</b> +${g.v}냥`).join(" · ")}</p>${R2.art ? `<p class="artline" style="${dl(0.4, el)}">🏺 혼자 집에 가서 보물단지 ${R2.art}냥까지 챙겼소!</p>` : ""}`
          : `<div class="bqh">😤 아무도 집에 가지 않았소!</div><p>${R2.stay}명 모두 박 속에 남았소.</p>`}
        <p class="nextline">박 속 <b>${R2.stay}명</b>이 다음 박을 기다리오</p></div>`;
      btn = `<label class="muted" style="font-size:1vw;margin-right:.8vw"><input type="checkbox" data-act="auto" ${st.auto ? "checked" : ""}> 3초 뒤 자동으로 다음 박</label><button class="hbtn big red" data-act="reveal">🪚 다음 박 타기</button>`;
    } else if (st.phase === "dayEnd") {
      if (st.endWhy === "bust") {
        left = `<div data-k="b${st.day}-${st.path.length}" data-sfx="bust" data-fx="shake">${gourdOpen(st, L.card)}${caption(st, L.card)}</div>`;
        right = `<div class="bq bustq"><div class="bqh">⚡ 날벼락이 떨어졌소!</div><p>박 속에 남아 있던 <b>${L.victims.length}명</b>이<br>오늘 주머니 <b>${fmt(L.lostBag)}</b>을 모두 잃었소.</p><p class="sm">집에 간 사람의 곳간은 안전하오.</p></div>`;
      } else if (st.endWhy === "empty") {
        left = `<div data-k="b${st.day}-${st.path.length}" ${L.card.k === "T" ? 'data-sfx="coin"' : 'data-sfx="jar"'}>${gourdOpen(st, L.card)}${caption(st, L.card)}</div>`;
        right = `<div class="bq"><div class="bqh">🎉 지붕의 박을 다 탔소!</div><p>끝까지 버틴 사람들이 주머니를 들고<br>무사히 집에 돌아갔소.</p></div>`;
      } else {
        left = gourdWait();
        right = `<div class="bq" data-k="r${st.day}-${st.path.length}" data-sfx="coin"><div class="bqh">🏠 모두 집에 갔소</div><p>${(st.result ? st.result.go : []).map((g) => `<b>${esc(g.n)}</b> +${g.v}냥`).join(" · ")}</p><p class="sm">박 속이 텅 비어 오늘 박타기는 여기까지.</p></div>`;
      }
      btn = st.day >= st.days ? `<button class="hbtn big red" data-act="end">🏆 최종 결과</button>` : `<button class="hbtn big red" data-act="next">🌅 ${st.day + 1}일째로</button>`;
    }
    const path = shownPath(st);
    return `<div class="hhead"><div><span class="phase">${st.day}/${st.days}일째</span> <span class="htitle serif" style="margin-left:1vw">놀부의 박타기</span></div>${stepper(st, sawing)}</div>
      <div class="hrow" style="margin-top:.6vw"><div style="flex:3;min-width:0">
        <div class="card bplay">
          <div class="rooftop"><div class="rt">🏚 놀부네 지붕 · 남은 박 <b>${deckN}</b>개${!sawing && st.endWhy === "bust" ? ` · <b class="red">⚡ 날벼락!</b>` : risk ? ` · 그중 <b class="red">날벼락 박 ${risk}개</b>` : ` · 아직 날벼락 걱정 없음`}</div>${dangerBar(st)}</div>
          ${roofSvg(deckN)}
          <div class="bstage"><div class="bgd">${left}</div>${right}</div>
        </div>
        ${zones(st, sawing)}
        <div class="yard"><span class="yl">마당에 연 박</span>${path.map((c, i) => `<div class="pk" data-k="p${st.day}-${i}">${cardHtml(c)}</div>`).join("") || '<span class="muted">아직 없음</span>'}${st.onPath.length && !sawing ? `<span class="yl" style="margin-left:.6vw">🏺 바닥에 보물단지 ${st.onPath.length}개</span>` : ""}</div>
      </div><div style="flex:1;min-width:0">${board(st)}</div></div>
      <div class="actrow" style="text-align:right;margin-top:.8vw">${btn}</div>`;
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
          <div class="hint">예상 진행 약 ${st.days === 3 ? 10 : 16}분 (규칙 설명 제외)</div></div></div>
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
      h = playScreen(st);
    }
    return h + `<div class="topbar"><button class="hbtn ghost" data-act="new">새 게임</button></div>`;
  }

  function tick(st) {
    if (st.sawUntil) { if (Date.now() >= st.sawUntil) { st.sawUntil = 0; return true; } return false; }   // 톱질이 끝나면 박이 열림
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
    if (act === "reveal" && (st.phase === "dayStart" || st.phase === "result") && !st.sawUntil) { reveal(st); return; }
    if (act === "resolve" && st.phase === "decide" && !st.sawUntil) { resolve(st); return; }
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
    if (sawingNow(st)) return { s: st.phase, saw: st.path.length, day: st.day, days: st.days, seen: [], nIn: st.sawIns.length, wasIn: st.sawIns.includes(p.name) };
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
    if (v.saw) return `<div class="ph">${head}<div class="pcard" style="text-align:center;padding:26px 12px"><div style="font-size:54px" class="sawph">🪚</div><h2 style="margin:6px 0">슬근슬근 톱질 중…</h2><p class="muted" style="margin:0">${v.wasIn ? "내가 들어앉은 박이에요. TV를 보세요!" : "TV를 보세요!"}</p></div></div>`;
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
