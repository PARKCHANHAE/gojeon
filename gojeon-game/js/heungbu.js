/* 흥부네 마을 — 모둠 대항 나눔·비축·욕심 게임 (시뮬레이션 3,000판으로 맞춘 수치) */
(function () {
  const { esc } = APP;
  const R = { years: 8, start: 10, harvest: 6, share: 3, steal: 4, fine: 2, mult: 2, pubRatio: 0.4, eat: 4, fixCost: 2,
    vShare: 1, vGreed: -2, vFix: 2, vBreak: -3, treasure: 10, plain: 2, goblin: -8, starvePen: 3, villageNeed: 0.45, villageBonus: 3, villagePen: 4, marketSec: 120 };
  const HOUSES = [
    { n: "매화댁", c: "#F0567A" }, { n: "난초댁", c: "#12B76A" }, { n: "국화댁", c: "#F2A100" },
    { n: "대나무댁", c: "#00A3BF" }, { n: "소나무댁", c: "#8D6E63" }, { n: "연꽃댁", c: "#8B5CF6" },
  ];
  const CH = { share: { n: "나눔", i: "🤝", c: "#4f6b3a" }, save: { n: "비축", i: "🔒", c: "#2f5a73" }, greed: { n: "욕심", i: "💰", c: "#a8321f" } };
  // 한 해 = 봄·장터 → 여름·비밀 선택(+제비) → 공개 → 가을·겨울  (버튼 3번)
  const STEPNAME = { market: "봄 · 장터", choose: "여름 · 비밀 선택", reveal: "공개", autumn: "가을 · 겨울" };

  function init() {
    return { phase: "lobby", nFam: 5, years: 6, marketSec: 90, players: {}, kicked: {}, fams: [], year: 0, step: "market", choices: {}, reveal: null, event: null,
      swallow: null, gourds: [], deadline: 0, pool: 0, villageShares: 0, villageSlots: 0, winter: null };
  }
  const fam = (st, i) => st.fams[i];
  const famOf = (st, tok) => (st.players[tok] ? st.players[tok].fam : null);

  const YEARS = (st) => st.years || R.years;
  function startGame(st) {
    // 폰이 한 대도 없는 가문은 빼고 시작 (2가문 이상일 때)
    const used = []; for (let i = 0; i < st.nFam; i++) if (Object.values(st.players).some((p) => p.fam === i && p.name)) used.push(i);
    const keep = used.length >= 2 ? used : Array.from({ length: st.nFam }, (_, i) => i);
    for (const p of Object.values(st.players)) p.fam = p.fam != null && keep.includes(p.fam) ? keep.indexOf(p.fam) : null;
    st.fams = [];
    for (const i of keep) st.fams.push({ id: st.fams.length, name: HOUSES[i].n, color: HOUSES[i].c, rice: R.start, virtue: 0, seeds: [], starve: 0, hist: [], swallowHist: [], gourdHist: [] });
    st.phase = "year"; st.year = 0; beginYear(st);
  }
  function beginYear(st) {
    st.step = "market"; st.deadline = st.year === 0 ? 0 : Date.now() + st.marketSec * 1000 + 3000;   // +3초: 장면 표지가 떠 있는 동안 st.choices = {}; st.reveal = null; st.swallow = null; st.gourds = []; st.winter = null;
    const r = Math.random();
    st.event = st.year === 0 ? { n: "평년", d: 0, t: "첫해 농사는 무난했소." } :
      r < 0.2 ? { n: "풍년", d: 2, t: "비가 알맞게 내려 집집마다 곡식이 넉넉하오!" } :
      r < 0.4 ? { n: "흉년", d: -2, t: "가뭄이 들어 수확이 줄었소…" } : { n: "평년", d: 0, t: "여느 해와 같은 수확이오." };
    for (const f of st.fams) f.rice += R.harvest + st.event.d;
  }
  function doReveal(st) {
    const res = { picks: {}, thefts: [], pool: 0, toAll: 0, toSharer: 0, sharers: [], carry: st.pool || 0 };
    let pool = 0;
    for (const f of st.fams) {
      const c = st.choices[f.id] || { c: "save", auto: true };   // 안 고르면 비축
      res.picks[f.id] = c; f.hist.push(c.c);
      if (c.c === "share") { const a = Math.min(R.share, Math.max(0, f.rice)); f.rice -= a; pool += a; f.virtue += R.vShare; res.sharers.push(f.id); }
    }
    for (const f of st.fams) {
      const c = res.picks[f.id];
      if (c.c === "greed" && c.target != null && st.fams[c.target]) {
        const t = st.fams[c.target]; f.virtue += R.vGreed;
        if (res.picks[t.id].c === "save") { const a = Math.min(R.fine, Math.max(0, f.rice)); f.rice -= a; t.rice += a; res.thefts.push({ from: f.id, to: t.id, ok: false, amt: a }); }
        else { const a = Math.min(R.steal, Math.max(0, t.rice)); t.rice -= a; f.rice += a; res.thefts.push({ from: f.id, to: t.id, ok: true, amt: a }); }
      }
    }
    const tot = Math.floor(pool * R.mult) + res.carry; const pub = Math.floor(tot * R.pubRatio);
    const each = Math.floor(pub / st.fams.length);
    const sh = res.sharers.length ? Math.floor((tot - pub) / res.sharers.length) : 0;
    for (const f of st.fams) f.rice += each;
    for (const id of res.sharers) st.fams[id].rice += sh;
    const used = each * st.fams.length + sh * res.sharers.length;
    st.pool = Math.max(0, tot - used);     // 나누고 남은 곡식은 그대로 내년 곳간에
    Object.assign(res, { pool, tot, toAll: each, toSharer: sh });
    st.villageShares += res.sharers.length; st.villageSlots += st.fams.length;
    st.reveal = res;
  }
  function startSwallow(st) {
    // 제비는 가문마다 돌아가며 찾아옴 (한 바퀴 돌기 전에는 같은 가문에 두 번 오지 않음)
    if (!st.swOrder || st.swOrder.length <= st.year) {
      st.swOrder = st.swOrder || [];
      while (st.swOrder.length <= st.year) st.swOrder.push(...APP.shuffle(st.fams.map((x) => x.id)));
    }
    const f = st.fams[st.swOrder[st.year]] || st.fams[0];
    st.swallow = { fam: f.id, choice: null };
  }
  function applySwallow(st) {
    const s = st.swallow; if (!s) return;
    const f = st.fams[s.fam]; const c = s.choice || "pass";
    if (c === "fix") { f.rice -= R.fixCost; f.virtue += R.vFix; f.seeds.push(Math.min(YEARS(st) - 1, st.year + 2)); }
    if (c === "break") { f.virtue += R.vBreak; f.seeds.push(Math.min(YEARS(st) - 1, st.year + 2)); }
    f.swallowHist.push({ year: st.year, c });
  }
  function openGourds(st) {
    st.gourds = [];
    for (const f of st.fams) {
      const due = f.seeds.filter((y) => y === st.year); f.seeds = f.seeds.filter((y) => y !== st.year);
      for (let k = 0; k < due.length; k++) {
        const r = Math.random(); let kind;
        if (f.virtue >= 3) kind = r < 0.8 ? "treasure" : "plain";
        else if (f.virtue >= 0) kind = r < 0.7 ? "plain" : "treasure";
        else kind = r < 0.8 ? "goblin" : "plain";
        const amt = { treasure: R.treasure, plain: R.plain, goblin: R.goblin }[kind];
        const before = f.rice; f.rice = Math.max(0, f.rice + amt);
        st.gourds.push({ fam: f.id, kind, amt: f.rice - before }); f.gourdHist.push(kind);
      }
    }
  }
  function doWinter(st) {
    st.winter = [];
    for (const f of st.fams) { f.rice -= R.eat; let s = false; if (f.rice < 0) { f.rice = 0; f.starve++; s = true; } st.winter.push({ fam: f.id, starve: s }); }
  }
  function famType(f) {
    const n = f.hist.length || 1, sh = f.hist.filter((x) => x === "share").length, gr = f.hist.filter((x) => x === "greed").length, sv = f.hist.filter((x) => x === "save").length;
    if (gr >= 3 || f.swallowHist.some((s) => s.c === "break")) return ["놀부형", "욕심으로 재산을 불리려 했던 가문"];
    if (sh / n >= 0.75) return ["흥부형", "어떤 해에도 나누기를 멈추지 않은 가문"];
    if (sv / n >= 0.6) return ["지킴이형", "곳간 문을 굳게 잠그고 버틴 가문"];
    return ["눈치형", "상황을 보며 나눔과 지킴을 오간 가문"];
  }
  function finalScores(st) {
    const rate = st.villageSlots ? st.villageShares / st.villageSlots : 0;
    const good = rate >= R.villageNeed;
    return { rate, good, rows: st.fams.map((f) => {
      const vp = Math.round(f.virtue * 0.25), sp = -f.starve * R.starvePen, vb = good ? R.villageBonus : -R.villagePen;
      return { f, rice: f.rice, vp, sp, vb, total: f.rice + vp + sp + vb, type: famType(f) };
    }).sort((a, b) => b.total - a.total) };
  }
  const rankOf = (rows, r) => 1 + rows.filter((x) => x.total > r.total).length;

  /* ---------- 선생님 화면 ---------- */
  function lobby(st, api) {
    const named = Object.entries(st.players);
    const counts = Array.from({ length: st.nFam }, (_, i) => named.filter(([t, p]) => p.fam === i));
    const unassigned = named.filter(([t, p]) => p.fam == null);
    const empty = counts.filter((c) => !c.length).length;
    const opt = (act, cur, vals, fmt) => vals.map((n) => `<button class="hbtn ${cur === n ? "red" : "ghost"}" data-act="${act}" data-n="${n}">${fmt(n)}</button>`).join(" ");
    const mins = Math.round(st.years * (st.marketSec / 60 + 1.9) + 10);
    return `<div class="hhead"><div><div class="htitle serif">흥부네 마을</div><div class="hsub"><span class="srctag">〈흥부전〉</span> 나눌까, 쌓아 둘까, 빼앗을까 — ${st.nFam}가문의 ${st.years}년</div></div>
      <div style="text-align:right;line-height:2.4"><span class="muted">가문 </span>${opt("nfam", st.nFam, [4, 5, 6], (n) => n)}
        &nbsp;<span class="muted">햇수 </span>${opt("years", st.years, [6, 8], (n) => n + "년")}
        &nbsp;<span class="muted">장터 </span>${opt("msec", st.marketSec, [60, 90, 120], (n) => n === 90 ? "1분 30초" : n / 60 + "분")}
        <div class="hint">예상 진행 약 ${mins}분 (규칙 설명·마무리 이야기 포함)</div></div></div>
      <div class="hrow">
        <div class="card" style="text-align:center"><div class="qr">${APP.qrSvg(api.url)}</div><div class="muted" style="margin-top:.6vw">QR을 찍고 <b>자기 이름</b>을 적은 뒤<br>우리 모둠의 가문을 고르세요</div><div class="code">${esc(api.code)}</div></div>
        <div style="flex:1">
          <div style="display:grid;grid-template-columns:repeat(${Math.min(3, st.nFam)},1fr);gap:1vw">
            ${counts.map((ps, i) => `<div class="card" style="border-color:${HOUSES[i].c}"><h3 style="color:${HOUSES[i].c}">${HOUSES[i].n} <span class="muted" style="font-size:1vw">${ps.length}명</span></h3>
              <div class="chips">${ps.length ? ps.map(([t, p]) => APP.nameChip(t, p.name, api.online(t), true)).join("") : '<span class="muted">아직 아무도 없어요</span>'}</div></div>`).join("")}
          </div>
          ${unassigned.length ? `<div style="margin-top:1vw"><span class="muted">가문 고르는 중: </span><span class="chips" style="display:inline">${unassigned.map(([t, p]) => APP.nameChip(t, p.name, api.online(t), true)).join("")}</span></div>` : ""}
          <div class="hint" style="margin-top:.4vw">이름 옆 ✎ = 이름 다시 쓰게 하기 · ✕ = 잘못 들어온 폰 내보내기. 모둠원 모두 들어와도 되고, 모둠에 폰 한 대만 있어도 돼요.</div>
          <div class="card" style="margin-top:1vw"><h3>규칙 한눈에</h3>
            <p>매년 각 가문은 몰래 하나를 고릅니다. <b style="color:${CH.share.c}">🤝 나눔</b> 3섬을 마을 곳간에 · <b style="color:${CH.save.c}">🔒 비축</b> 곳간 문을 잠가 약탈을 막음 · <b style="color:${CH.greed.c}">💰 욕심</b> 한 가문에서 4섬을 빼앗음 (상대가 비축이면 들켜서 2섬을 물어 줌)</p>
            <p style="margin-top:.5vw">곳간은 두 배로 불어나 <b>40%는 모든 가문</b>에, <b>60%는 나눈 가문</b>끼리 나눕니다. 겨울마다 식량 4섬. 해마다 한 가문에 다친 제비가 찾아오고… 그 선택은 2년 뒤 박이 되어 돌아옵니다.</p></div>
          <div style="margin-top:1vw;text-align:right">${empty && st.nFam - empty >= 2 ? `<span class="muted">폰이 없는 가문 ${empty}곳은 빼고 시작해요 </span>` : ""}<button class="hbtn big red" data-act="start" ${st.nFam - empty >= 2 ? "" : "disabled"}>마을 열기 (게임 시작)</button></div>
        </div>
      </div>`;
  }
  function houses(st, api, mode) {
    return `<div style="display:grid;grid-template-columns:repeat(${st.fams.length},1fr);gap:.8vw;margin-top:1vw">${st.fams.map((f) => {
      const ps = Object.entries(st.players).filter(([t, p]) => p.fam === f.id);
      const on = ps.some(([t]) => api.online(t));
      let badge = "";
      if (mode === "choose") badge = st.choices[f.id] ? `<span class="chip done">✔ 선택 완료</span>` : `<span class="chip">고르는 중…</span>`;
      if (mode === "reveal" && st.reveal) { const c = st.reveal.picks[f.id]; badge = `<div class="pop flipin" style="font-size:2.2vw;animation-delay:${0.25 + 0.35 * st.fams.indexOf(f)}s" data-sfx="flip" data-sfxd="${0.25 + 0.35 * st.fams.indexOf(f)}">${CH[c.c].i}</div><b style="color:${CH[c.c].c}">${CH[c.c].n}${c.c === "greed" && c.target != null ? " → " + esc(st.fams[c.target].name) : ""}</b>${c.auto ? '<div class="muted" style="font-size:.9vw">(안 골라서 비축)</div>' : ""}`; }
      if (mode === "autumn" && st.winter) { const w = st.winter.find((x) => x.fam === f.id); badge = w && w.starve ? `<span class="chip on" data-sfx="bad">❄️ 굶주림!</span>` : `<span class="chip done">무사히 겨울을 남</span>`; }
      const stack = Math.min(14, Math.max(0, Math.round(f.rice / 3)));
      return `<div class="card hcard" style="border-color:var(--cardbd);border-top-color:${f.color};text-align:center;padding:1vw">
        <div style="font-weight:900;font-size:1.5vw;color:${f.color}">${esc(f.name)}</div>
        <div class="muted" style="font-size:.95vw;min-height:1.3vw">${ps.length ? (on ? ps.map(([, p]) => esc(p.name)).join(" · ") : "⚠️ 폰 연결 끊김") : "폰 없음"}</div>
        <div style="height:6vw;display:flex;flex-wrap:wrap-reverse;justify-content:center;align-content:flex-start;gap:.15vw;margin:.6vw 0">${"<span style='display:inline-block;width:1.3vw;height:.9vw;border-radius:.25vw;background:var(--gold);opacity:.75'></span>".repeat(stack)}</div>
        <div class="rice" data-n="rice-${f.id}">${f.rice}<small>섬</small></div>
        ${f.starve ? `<div class="muted">굶주림 ${f.starve}번</div>` : ""}
        <div style="margin-top:.5vw;min-height:3.5vw">${badge}</div></div>`;
    }).join("")}</div>`;
  }
  function yearScreen(st, api) {
    const y = st.year + 1, Y = YEARS(st);
    const head = `<div class="hhead"><div><span class="phase">${y}/${Y}년 · ${STEPNAME[st.step]}</span>
      <span class="htitle serif" style="margin-left:1vw">흥부네 마을</span></div>
      <div class="muted">마을 곳간에 남은 곡식 ${st.pool || 0}섬 · 지금까지 나눔률 <b>${st.villageSlots ? Math.round(100 * st.villageShares / st.villageSlots) : 0}%</b> <span style="font-size:.9vw">(45% 넘으면 인심 좋은 마을)</span></div></div>`;
    let center = "", btn = "", mode = "";
    if (st.step === "market") {
      const ev = `${st.event.n === "풍년" ? "🌾" : st.event.n === "흉년" ? "🥀" : "🌱"} ${y}년째 봄 — ${st.event.n}`;
      const running = st.deadline > 0;
      center = `<div class="card pop" style="text-align:center"><div class="big-msg">${ev}</div><p style="font-size:1.4vw;margin-top:.3vw">${st.event.t} 집집마다 쌀 <b>${R.harvest + st.event.d}섬</b>을 거두었소.</p>
        ${y === Y ? `<p class="pop" style="font-size:1.7vw;color:var(--red);font-weight:900;margin:.4vw 0">📯 올해가 마지막 해요! 지금까지의 약속을 끝까지 지킬 것인가…</p>` : ""}
        <p style="font-size:1.5vw;margin:.6vw 0">🏮 <b>장터</b> — 다른 가문과 마음껏 흥정하시오. 함께 나누자고 약속해도, 그 약속을 지킬지는 각자의 몫이오.</p>
        ${running ? `<div class="timer" data-deadline="${st.deadline}">${APP.fmtTime(st.deadline - Date.now())}</div><div class="hint">시간이 다 되면 저절로 비밀 선택으로 넘어가요</div>` : ""}</div>`;
      btn = running ? `<button class="hbtn ghost" data-act="extend">+1분</button> <button class="hbtn big red" data-act="choose">지금 비밀 선택 시작</button>`
        : `<button class="hbtn ghost" data-act="choose">장터 건너뛰기</button> <button class="hbtn big red" data-act="market">장터 열기 (${APP.fmtTime(st.marketSec * 1000)})</button>`;
    }
    if (st.step === "choose") {
      const done = st.fams.filter((f) => st.choices[f.id]).length;
      const sw = st.swallow && st.fams[st.swallow.fam];
      center = `<div class="hrow"><div class="card" style="flex:1.4;text-align:center"><div class="big-msg">🤫 각 가문은 폰으로 몰래 고르시오</div><p style="font-size:1.4vw">🤝 나눔 · 🔒 비축 · 💰 욕심 — 공개 전까지는 바꿀 수 있소. <b>(${done}/${st.fams.length} 가문 완료)</b></p></div>
        ${sw ? `<div class="card pop" style="flex:1;text-align:center;border-color:${sw.color}"><div style="font-size:1.7vw;font-weight:900">🐦 다친 제비 한 마리가<br><span style="color:${sw.color}">${esc(sw.name)}</span> 마당에 떨어졌소!</div>
          <p style="font-size:1.1vw;margin-top:.4vw">고쳐 줄까, 부러뜨릴까, 못 본 척할까… ${esc(sw.name)}만 폰으로 몰래 정하오.</p><p style="font-size:1.2vw">${st.swallow.choice ? "✔ 결정 완료" : "고민 중…"}</p></div>` : ""}</div>`;
      const all = done === st.fams.length && (!sw || st.swallow.choice);
      btn = `<button class="hbtn big red" data-act="reveal">${all ? "한꺼번에 공개!" : "기다리지 않고 공개 (안 고른 가문은 비축 · 제비는 못 본 척)"}</button>`;
      mode = "choose";
    }
    if (st.step === "reveal") {
      const r = st.reveal;
      const theft = r.thefts.map((t) => `<div class="rise">${t.ok ? "💰" : "🚨"} <b>${esc(st.fams[t.from].name)}</b>이(가) <b>${esc(st.fams[t.to].name)}</b>의 곳간을 노렸으나… ${t.ok ? `<b style="color:var(--red)">${t.amt}섬을 빼앗았소!</b>` : `문이 잠겨 들켰소! <b>${t.amt}섬을 물어 주었소.</b>`}</div>`).join("");
      let pool;
      if (!r.tot) pool = `<div class="muted" style="font-size:1.3vw">올해는 곳간에 들어온 곡식이 없소.</div>`;
      else {
        const parts = [];
        if (r.toAll) parts.push(`모든 가문에 <b>${r.toAll}섬</b>씩`);
        if (r.toSharer) parts.push(`나눈 가문(${r.sharers.length}곳)에 <b>${r.toSharer}섬</b>씩 더`);
        const left = r.tot - r.toAll * st.fams.length - r.toSharer * r.sharers.length;
        if (left > 0) parts.push(`남은 ${left}섬은 내년 곳간으로`);
        pool = `<div style="font-size:1.6vw">올해 ${r.pool}섬 → <b style="font-size:2.4vw;color:var(--green)">${r.tot - r.carry}섬</b> (두 배)${r.carry ? ` + 작년에 남은 ${r.carry}섬` : ""}</div><div style="margin-top:.4vw;font-size:1.15vw">${parts.join(" · ")}</div>`;
      }
      center = `<div class="card"><div class="hrow" style="align-items:center"><div style="flex:1;font-size:1.3vw;line-height:1.8">${theft || '<div class="muted">올해는 아무도 남의 곳간을 넘보지 않았소.</div>'}
        ${st.swallow ? `<div class="muted" style="margin-top:.4vw">🐦 ${esc(st.fams[st.swallow.fam].name)}이(가) 제비를 어떻게 했는지는 아무도 모르오…</div>` : ""}</div>
        <div class="card" style="text-align:center;min-width:26vw"><div class="muted">마을 곳간</div>${pool}</div></div></div>`;
      btn = `<button class="hbtn big red" data-act="autumn">🍂 가을 — 박 타기와 겨울나기</button>`; mode = "reveal";
    }
    if (st.step === "autumn") {
      const g = st.gourds.length ? `<div style="display:flex;justify-content:center;gap:1.5vw;margin-top:.6vw">${st.gourds.map((g, k) => `<div class="card pop" style="animation-delay:${k * 0.6}s;padding:.6vw 1.2vw;border-color:${g.kind === "goblin" ? "var(--red)" : g.kind === "treasure" ? "var(--gold)" : "var(--ink2)"}">
          <div style="font-size:1.3vw;font-weight:800">${esc(st.fams[g.fam].name)}</div><div style="font-size:3vw">${g.kind === "treasure" ? "💎" : g.kind === "goblin" ? "👹" : "🍚"}</div>
          <div style="font-size:1.3vw;font-weight:900">${g.kind === "treasure" ? "금은보화" : g.kind === "goblin" ? "도깨비가 쏟아져 나왔다!" : "평범한 박"} ${g.amt >= 0 ? "+" : ""}${g.amt}섬</div></div>`).join("")}</div>`
        : `<div class="muted" style="font-size:1.3vw">올해는 여문 박이 없소.</div>`;
      center = `<div class="card" style="text-align:center"><div class="big-msg" style="font-size:2vw">🎃 가을 — 슬근슬근 톱질이야!</div>${g}
        <div style="font-size:1.4vw;margin-top:.8vw">❄️ 겨울이 와 집집마다 식량 ${R.eat}섬을 먹었소. 모자란 가문은 굶주림 표시가 남소 (마지막에 −${R.starvePen}점).</div></div>`;
      btn = st.year >= Y - 1 ? `<button class="hbtn big red" data-act="end">${Y}년이 지났소 — 결과 보기</button>` : `<button class="hbtn big red" data-act="nextYear">${y + 1}년째 봄으로</button>`;
      mode = "autumn";
    }
    return head + center + houses(st, api, mode) + `<div class="actrow" style="text-align:right;margin-top:1.2vw">${btn}</div>`;
  }
  function endScreen(st, api) {
    const F = finalScores(st), Y = YEARS(st);
    const rows = F.rows.map((r, k) => `<tr class="rise" style="animation-delay:${(F.rows.length - k) * 0.4}s">
      <td style="font-size:2vw;font-weight:900">${rankOf(F.rows, r)}위</td><td style="font-weight:900;color:${r.f.color};font-size:1.6vw">${esc(r.f.name)}</td>
      <td>${r.f.hist.map((c) => CH[c].i).join(" ")}</td><td>${r.rice}</td><td>${r.vp >= 0 ? "+" : ""}${r.vp}</td><td>${r.sp}</td><td>${r.vb >= 0 ? "+" : ""}${r.vb}</td>
      <td style="font-size:1.8vw;font-weight:900">${r.total}</td><td><b>${r.type[0]}</b><div class="muted" style="font-size:.95vw">${r.type[1]}</div></td></tr>`).join("");
    const sw = st.fams.map((f) => f.swallowHist.map((s) => `${esc(f.name)} ${s.year + 1}년째: ${s.c === "fix" ? "🩹 고쳐 줌" : s.c === "break" ? "🦴 부러뜨림" : "🙈 못 본 척"}`)).flat();
    return `<div class="hhead"><div class="htitle serif">흥부네 마을 — ${Y}년 뒤</div>
      <div class="big-msg" style="font-size:1.8vw;color:${F.good ? "var(--green)" : "var(--red)"}">${F.good ? `🏮 인심 좋은 마을이 되었소 (모두 +${R.villageBonus})` : `🥀 인심이 메마른 마을이 되었소 (모두 −${R.villagePen})`} · 나눔률 ${Math.round(F.rate * 100)}%</div></div>
      <div class="card"><table style="width:100%;border-collapse:collapse;font-size:1.25vw" cellpadding="8">
      <tr class="muted"><th></th><th>가문</th><th>${Y}년의 선택</th><th>쌀</th><th>덕</th><th>굶주림</th><th>마을 인심</th><th>총점</th><th>가문 유형</th></tr>${rows}</table>
      ${sw.length ? `<div class="muted" style="margin-top:.6vw;font-size:1.05vw">🐦 이제야 밝히는 제비 사건 — ${sw.join(" · ")}</div>` : ""}</div>
      <div class="card" style="margin-top:1.2vw"><h3>이야기해 봅시다</h3><p>① 1등 가문은 어떤 유형이었나요? 착하게 산 가문은 정말 보상받았나요?<br>
      ② 우리 마을의 인심은 왜 그렇게 되었을까요? 누가, 언제부터 나누기를 멈췄나요? 장터에서 한 약속은 지켜졌나요?<br>③ 마지막 해에 마음을 바꾼 가문이 있었나요? 끝이 보이면 약속은 왜 흔들릴까요?<br>④ 『흥부전』은 착한 흥부가 복을 받는다고 말합니다. 오늘 게임의 결과와 비교하면, 흥부의 가난은 누구의 책임일까요?</p></div>`;
  }
  function render(st, api) {
    const body = st.phase === "lobby" ? lobby(st, api) : st.phase === "end" ? endScreen(st, api) : yearScreen(st, api);
    return body + `<div class="topbar"><button class="hbtn ghost" data-act="new">새 게임</button></div>`;
  }

  function goChoose(st) { st.step = "choose"; st.deadline = 0; startSwallow(st); }
  function tick(st) {   // 장터 시간이 끝나면 저절로 비밀 선택으로
    if (st.phase === "year" && st.step === "market" && st.deadline && Date.now() > st.deadline) { goChoose(st); return true; }
    return false;
  }
  function hostAction(st, act, d, api) {
    if (act === "new") { api.newGame(); return false; }
    if (st.phase === "lobby") {
      if (act === "nfam") { st.nFam = Number(d.n); for (const p of Object.values(st.players)) if (p.fam >= st.nFam) p.fam = null; return; }
      if (act === "years") { st.years = Number(d.n) === 8 ? 8 : 6; return; }
      if (act === "msec") { st.marketSec = [60, 90, 120].includes(Number(d.n)) ? Number(d.n) : 90; return; }
      if (act === "rename" || act === "kick") return APP.lobbyAct(st, act, d) ? undefined : false;
      if (act === "start") { startGame(st); return; }
      return false;
    }
    if (st.phase !== "year") { return false; }
    if (act === "market" && st.step === "market" && !st.deadline) { st.deadline = Date.now() + st.marketSec * 1000; return; }
    if (act === "extend" && st.step === "market" && st.deadline) { st.deadline = Math.max(st.deadline, Date.now()) + 60000; return; }
    if (act === "choose" && st.step === "market") { goChoose(st); return; }
    if (act === "reveal" && st.step === "choose") { doReveal(st); applySwallow(st); st.step = "reveal"; return; }
    if (act === "autumn" && st.step === "reveal") { openGourds(st); doWinter(st); st.step = "autumn"; return; }
    if (act === "nextYear" && st.step === "autumn" && st.year < YEARS(st) - 1) { st.year++; beginYear(st); return; }
    if (act === "end" && st.step === "autumn" && st.year >= YEARS(st) - 1) { st.phase = "end"; return; }
    return false;
  }
  const makePlayer = () => ({ name: "", fam: null });
  function onMessage(st, tok, m, api) {
    if (m.t === "rejoin") return APP.rejoin(st, tok, m, makePlayer) ? undefined : false;
    if (m.t === "hello") { const p = APP.hello(st, tok, m, makePlayer); return p === "kicked" ? false : undefined; }
    const p = st.players[tok]; if (!p || !p.name || p.needName) return false;
    if (m.t === "pickFam") {        // 시작 뒤에도 (폰을 바꾼 학생이) 가문에 들어올 수 있음
      const i = Number(m.i), n = st.phase === "lobby" ? st.nFam : st.fams.length;
      if (Number.isInteger(i) && i >= 0 && i < n && st.phase !== "end") { p.fam = i; return; }
      return false;
    }
    if (m.t === "leaveFam" && st.phase === "lobby") { p.fam = null; return; }
    const f = p.fam;
    if (f == null || !st.fams[f]) return false;
    if (m.t === "choose" && st.phase === "year" && st.step === "choose") {
      if (!["share", "save", "greed"].includes(m.c)) return false;
      if (m.c === "greed") { const t = Number(m.target); if (!(Number.isInteger(t) && t >= 0 && t < st.fams.length) || t === f) return false; st.choices[f] = { c: "greed", target: t, by: p.name }; }
      else st.choices[f] = { c: m.c, by: p.name };
      return;
    }
    if (m.t === "swallow" && st.phase === "year" && st.step === "choose" && st.swallow && st.swallow.fam === f) {
      if (["fix", "break", "pass"].includes(m.c)) { st.swallow.choice = m.c; st.swallow.by = p.name; return; }
    }
    return false;
  }
  function tokens(st) { return Object.keys(st.players).concat(Object.keys(st.kicked || {})); }

  /* ---------- 학생 폰 ---------- */
  function view(st, tok) {
    const b = APP.viewBase(st, tok); if (b) return b;
    const p = st.players[tok]; if (!p) return { s: "wait" };
    const base = { s: st.phase, step: st.step, year: st.year + 1, years: YEARS(st), name: p.name };
    const houseList = st.phase === "lobby" ? HOUSES.slice(0, st.nFam).map((h, i) => ({ n: h.n, c: h.c })) : st.fams.map((f) => ({ n: f.name, c: f.color }));
    houseList.forEach((h, i) => { h.k = Object.values(st.players).filter((x) => x.fam === i).map((x) => x.name).filter(Boolean); });
    if (st.phase === "lobby") return Object.assign(base, { fam: p.fam, houses: houseList });
    if (p.fam == null || !st.fams[p.fam]) return Object.assign(base, { s: st.phase === "end" ? "late" : "pickLate", houses: houseList });
    const f = st.fams[p.fam];
    const v = Object.assign(base, { fam: f.id, house: f.name, color: f.color, rice: f.rice, virtue: f.virtue, seeds: f.seeds.length, starve: f.starve,
      mates: houseList[f.id].k, others: st.fams.filter((x) => x.id !== f.id).map((x) => ({ id: x.id, n: x.name, r: x.rice })), mine: st.choices[f.id] || null });
    if (st.step === "choose" && st.swallow && st.swallow.fam === f.id) { v.swallowMine = true; v.swallowPick = st.swallow.choice || null; }
    if (st.step === "reveal" && st.reveal) v.myPick = st.reveal.picks[f.id];
    if (st.phase === "end") { const F = finalScores(st); const r = F.rows.find((r) => r.f.id === f.id); v.rank = rankOf(F.rows, r); v.total = r.total; v.type = r.type[0]; }
    return v;
  }
  const SW = { fix: "🩹 다리를 고쳐 준다", break: "🦴 다리를 부러뜨린다", pass: "🙈 못 본 척한다" };
  function phone(v) {
    const top = (v.s === "year" || v.s === "end") ? `<div class="pcard" style="border-color:${v.color}"><div class="stat"><b style="color:${v.color};font-size:20px">${esc(v.house)}</b><span>${v.year}/${v.years}년째</span></div>
      <div class="stat"><span>우리 곳간</span><b>${v.rice}섬</b></div><div class="stat"><span>🔒 우리 가문의 덕 (비밀)</span><b>${v.virtue}</b></div>
      ${v.seeds ? `<div class="stat"><span>심어 둔 박씨</span><b>${v.seeds}개</b></div>` : ""}${v.starve ? `<div class="stat"><span>굶주림</span><b>${v.starve}번</b></div>` : ""}
      ${v.mates && v.mates.length > 1 ? `<div class="muted" style="font-size:13px">함께하는 폰: ${v.mates.map(esc).join(", ")} — 누가 눌러도 마지막 선택이 우리 가문의 선택이에요</div>` : ""}</div>` : "";
    if (v.s === "wait") return `<div class="ph"><div class="wait">연결 중…</div></div>`;
    const famButtons = (hs) => hs.map((h, i) => `<button class="pbtn" style="background:${h.c}" data-send="pickFam" data-i="${i}">${esc(h.n)} <span style="font-weight:400;font-size:14px">${h.k.length ? "(" + h.k.map(esc).join(", ") + ")" : "(아직 없음)"}</span></button>`).join("");
    if (v.s === "lobby") {
      if (v.fam != null) return `<div class="ph"><h1>${esc(v.houses[v.fam].n)} 입장 완료</h1><p>선생님이 시작할 때까지 기다려 주세요. 이 폰으로 우리 가문의 비밀 선택을 해요.</p>
        <div class="pcard">우리 가문: ${v.houses[v.fam].k.map(esc).join(", ")}</div><button class="pbtn" style="background:#aaa" data-send="leaveFam">다른 가문으로 옮기기</button></div>`;
      return `<div class="ph"><h1>우리 모둠의 가문을 고르세요</h1><p class="muted">모둠마다 한 가문입니다. 같은 모둠 친구들과 같은 가문을 고르세요.</p>${famButtons(v.houses)}</div>`;
    }
    if (v.s === "pickLate") return `<div class="ph"><h1>게임이 진행 중이에요</h1><p>우리 모둠의 가문을 고르면 바로 함께할 수 있어요.</p>${famButtons(v.houses)}</div>`;
    if (v.s === "late") return `<div class="ph"><h1>게임이 끝났어요</h1><p>화면을 보며 이야기를 나눠 보세요.</p></div>`;
    if (v.s === "end") return `<div class="ph">${top}<div class="pcard role"><div class="muted">최종 순위</div><div class="rn">${v.rank}위 · ${v.total}점</div><p>우리 가문 유형: <b>${esc(v.type)}</b></p></div><p class="muted" style="text-align:center">화면을 보며 이야기를 나눠 보세요.</p></div>`;
    if (v.step === "choose") {
      const mine = v.mine ? `<div class="pcard" style="text-align:center;background:var(--oktint)">지금 선택: <b>${CH[v.mine.c].i} ${CH[v.mine.c].n}${v.mine.c === "greed" ? " → " + esc((v.others.find((o) => o.id === v.mine.target) || {}).n || "") : ""}</b>${v.mine.by ? ` <span class="muted">(${esc(v.mine.by)})</span>` : ""}<br><span class="muted">공개 전까지 바꿀 수 있어요</span></div>` : "";
      const sw = v.swallowMine ? `<div class="pcard" style="border-color:var(--gold);background:var(--soft)"><h2 style="margin-top:0">🐦 다친 제비가 우리 마당에!</h2><p class="muted" style="margin:0 0 6px">아무도 모르게 정하세요. 그 결과는 2년 뒤 박이 되어 돌아옵니다.</p>
        ${v.swallowPick ? `<p style="text-align:center">결정: <b>${SW[v.swallowPick]}</b> (공개 전까지 바꿀 수 있어요)</p>` : ""}
        <button class="pbtn green" data-send="swallow" data-c="fix">${SW.fix} (쌀 2섬 듦)</button>
        <button class="pbtn red" data-send="swallow" data-c="break">${SW.break} (박씨를 얻음)</button>
        <button class="pbtn" data-send="swallow" data-c="pass">${SW.pass}</button></div><h2>그리고 올해의 선택</h2>` : `<h2>🤫 올해 우리 가문의 선택</h2>`;
      return `<div class="ph">${top}${sw}${mine}
        <button class="pbtn green" data-send="choose" data-c="share">🤝 나눔 — 3섬을 마을 곳간에</button>
        <button class="pbtn blue" data-send="choose" data-c="save">🔒 비축 — 곳간 문 잠그기</button>
        <h2 style="color:var(--red)">💰 욕심 — 누구의 곳간을 털까?</h2>
        ${v.others.map((o) => `<button class="pbtn red" data-send="choose" data-c="greed" data-target="${o.id}">${esc(o.n)} 털기 <span style="font-weight:400">(${o.r}섬)</span></button>`).join("")}</div>`;
    }
    const msg = { market: "🏮 장터가 열렸어요! 다른 가문과 흥정하세요.<br><span class='muted'>곧 이 폰으로 몰래 선택해요.</span>", reveal: "공개! 화면을 보세요.", autumn: "가을과 겨울이 지나요. 화면을 보세요." }[v.step] || "화면을 보세요.";
    const pick = v.step === "reveal" && v.myPick ? `<div class="pcard" style="text-align:center">우리 선택: <b>${CH[v.myPick.c].i} ${CH[v.myPick.c].n}</b></div>` : "";
    return `<div class="ph">${top}${pick}<div class="wait">${msg}</div></div>`;
  }

  function rules(st) {
    const Y = st.years || 6, n = st.phase === "lobby" ? st.nFam : st.fams.length;
    const k = Math.max(2, n - 1), tot = 2 * 3 * k, pub = Math.floor(tot * R.pubRatio), each = Math.floor(pub / n), extra = Math.floor((tot - pub) / k);
    return [
      { t: "🏡 흥부네 마을 — 무엇을 겨루나", b: `<p class="big">모둠마다 <b>한 가문</b>이 되어 <b>${Y}년</b>을 삽니다.</p>
        <p>${Y}년 뒤 <b>점수가 가장 높은 가문</b>이 이깁니다.</p>
        <div class="ex">점수 = <b>남은 쌀</b> + 덕(조금) − 굶주림(1번에 3점) ± <b>마을 인심</b>(모두 함께 +3점 또는 −4점)</div>
        <p style="margin-top:1vw">우리 가문의 선택은 <b>모둠 폰</b>으로 몰래 합니다. 모둠원끼리 작은 소리로 의논하세요.</p>` },
      { t: "📅 한 해의 흐름", b: `<div class="flow"><div><b>🌾</b>봄<br>집집마다 쌀 6섬<br><span class="muted">풍년 8 · 흉년 4</span></div><div><b>🏮</b>장터<br>다른 가문과 흥정<br><span class="muted">약속은 자유, 지킬지도 자유</span></div>
        <div><b>🤫</b>여름<br>폰으로 몰래<br>하나 고르기</div><div><b>📢</b>공개<br>모든 가문의 선택이<br>한꺼번에 드러남</div><div><b>🎃❄️</b>가을·겨울<br>박 타기, 식량 4섬<br><span class="muted">모자라면 굶주림</span></div></div>
        <p style="margin-top:1.4vw">이것을 <b>${Y}번</b> 되풀이합니다. 공개된 선택은 모두가 봅니다 — <b>누가 약속을 어겼는지 다 압니다.</b></p>` },
      { t: "🤝 🔒 💰 세 가지 선택", b: `<table>
        <tr><td style="width:18%"><b style="color:${CH.share.c}">🤝 나눔</b></td><td>3섬을 마을 곳간에 냅니다. 곳간은 <b>두 배로 불어나</b> 돌아옵니다. (덕 +1)</td></tr>
        <tr><td><b style="color:${CH.save.c}">🔒 비축</b></td><td>아무것도 내지 않고 곳간 문을 잠급니다. 나를 털러 온 가문은 <b>들켜서 2섬을 나에게 물어 줍니다.</b></td></tr>
        <tr><td><b style="color:${CH.greed.c}">💰 욕심</b></td><td>한 가문을 골라 <b>4섬을 빼앗습니다.</b> (덕 −2)<br>하지만 그 가문이 비축했다면 실패하고 2섬을 물어 줍니다.</td></tr></table>
        <div class="ex">💡 물고 물리는 관계: 욕심은 나눔을 털고, 비축은 욕심을 잡아내고, 다른 가문들이 함께 나눌 때는 나눔이 비축보다 더 많이 돌려받습니다.</div>` },
      { t: "🧮 마을 곳간은 이렇게 나눕니다", b: `<p>나눈 쌀은 <b>두 배</b>가 됩니다. 그중 <b>40%는 모든 가문</b>에게, <b>60%는 나눈 가문</b>에게 돌아갑니다.</p>
        <div class="ex">예) ${n}가문 중 ${k}가문이 나누면: ${3 * k}섬 → <b>${tot}섬</b><br>→ 모든 가문 ${each}섬씩 (나누지 않은 가문도!) + 나눈 가문에 ${extra}섬씩 더<br>→ 나눈 가문은 3섬 내고 ${each + extra}섬 받음 · 나누고 남은 곡식은 내년 곳간으로</div>
        <p style="margin-top:1vw">🏮 <b>마을 인심</b>: ${Y}년 동안 모든 선택 중 나눔이 <b>45%</b>를 넘으면 모든 가문 <b>+3점</b>, 못 넘으면 모든 가문 <b>−4점</b>.</p>` },
      { t: "🐦 제비와 박, 그리고 덕(德)", b: `<p>해마다 한 가문에 다친 제비가 떨어집니다. (가문마다 <b>돌아가며</b> 찾아옵니다)</p>
        <table><tr><td>🩹 고쳐 준다</td><td>쌀 2섬이 들고 덕 +2, 박씨를 얻음</td></tr><tr><td>🦴 부러뜨린다</td><td>덕 −3, 박씨를 얻음</td></tr><tr><td>🙈 못 본 척</td><td>아무 일 없음</td></tr></table>
        <div class="ex">박씨는 <b>2년 뒤 가을</b>에 열립니다. 그때 <b>덕이 높으면 금은보화(+10섬)</b>, 덕이 0보다 낮으면 <b>도깨비(−8섬)</b>가 나옵니다.<br>덕은 <b>우리 가문 폰에만</b> 보이는 비밀입니다.</div>` },
    ];
  }
  APP.games.heungbu = { title: "흥부네 마을", init, render, hostAction, onMessage, tokens, view, phone, tick, rules, R };
})();
