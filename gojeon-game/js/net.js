/* 선생님 화면(호스트) ↔ 학생 폰(클라이언트) 실시간 연결 — PeerJS(WebRTC) 기반, 서버 불필요 */
(function () {
  const PREFIX = "gojeon-game-kr-";
  const RELAY_AFTER = 12000;      // 직접 연결을 기다리는 최대 시간(ms) — 넘으면 중계로
  const params = new URLSearchParams(location.search);

  function peerOptions() {
    const ps = params.get("ps");               // 시험용: ?ps=localhost:9000 (로컬 연결 서버)
    if (ps) {
      const [host, port] = ps.split(":");
      return { host, port: Number(port), path: "/", secure: false, debug: 0, config: { iceServers: [] } };
    }
    // 기본: PeerJS 공개 연결 서버 + 길 찾기(STUN) 서버 여러 곳 — 학교 와이파이·데이터처럼 서로 다른 망끼리도 잘 잇게
    // PeerJS 기본값에 들어 있던 중계(TURN) 서버를 꼭 함께 넣음 — LTE·5G 데이터처럼 직접 길이 안 뚫리는 폰은 이 중계로만 이어짐
    const ice = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" },
      { urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478", "turn:eu-0.turn.peerjs.com:3478?transport=tcp", "turn:us-0.turn.peerjs.com:3478?transport=tcp"], username: "peerjs", credential: "peerjsp" }];
    if (window.GOJEON_TURN) ice.push(...[].concat(window.GOJEON_TURN));     // js/turn.js에 중계(TURN) 서버를 적으면 함께 씀
    return { debug: 0, config: { iceServers: ice } };
  }

  function makeCode() {
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = ""; for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }

  function randToken() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }

  class Host {
    constructor(code, handlers) {
      this.code = code; this.h = handlers; this.conns = new Map(); this.retry = 0;
    }
    onData(conn, d) {
      if (!d || typeof d !== "object") return;
      conn._seen = Date.now();
      if (d.t === "ping") {
        if (conn._token) return;                                   // 살아 있다는 신호만
        if (conn.relay) { conn.send({ t: "__who" }); return; }     // 선생님 화면을 새로 고친 뒤 중계 폰이 핑만 보내면 → 인사를 다시 해 달라고 함
      }
      if (d.t === "hello" && typeof d.token === "string") {
        const old = this.conns.get(d.token);
        if (old && old !== conn) { try { old.close(); } catch (e) {} }
        this.conns.set(d.token, conn); conn._token = d.token;
      }
      if (conn._token) this.h.message(conn._token, d);
    }
    // 중계: 직접 연결이 안 되는 폰은 연결 서버를 거쳐 메시지를 주고받음
    onRelay(m) {
      if (!m || m.type !== "CANDIDATE" || !m.payload || !m.payload.gj || !m.src) return;
      let c = this.relays.get(m.src);
      if (!c) {
        const src = m.src;
        c = { relay: true, open: true, peer: src, _at: Date.now(),
          send: (msg) => { try { this.peer.socket.send({ type: "CANDIDATE", dst: src, payload: { gj: msg } }); } catch (e) {} },
          close: () => { c.open = false; this.relays.delete(src); if (c._token && this.conns.get(c._token) === c) { this.conns.delete(c._token); this.h.left && this.h.left(c._token); } } };
        this.relays.set(src, c);
      }
      this.onData(c, m.payload.gj);
    }
    start() {
      this.relays = this.relays || new Map();
      this.peer = new Peer(PREFIX + this.code, peerOptions());
      this.peer.socket.on("message", (m) => this.onRelay(m));
      if (!this.watchT) this.watchT = setInterval(() => this.watch(), 5000);
      this.peer.on("open", () => { this.retry = 0; this.h.status && this.h.status("online"); });
      this.peer.on("connection", (conn) => {
        // 25초 안에 열리지 않거나, 열리고 20초 안에 인사(hello)가 없는 연결은 닫음 → 반쯤 열린 연결이 쌓여 브라우저 한계(약 500개)에 닿는 일을 막음
        conn._at = Date.now();
        setTimeout(() => { if (!conn.open || !conn._token) { try { conn.close(); } catch (e) {} } }, 25000);
        // 길 찾기(ICE)가 실패한 연결 = 학교 와이파이 등이 폰↔선생님 PC 직접 연결을 막은 것 → 선생님 화면에 건수로 알림
        conn.on("iceStateChanged", (s) => { if (s === "failed" && !conn._iceFail) { conn._iceFail = true; this.iceFail = (this.iceFail || 0) + 1; this.h.left && this.h.left(); } });
        conn.on("data", (d) => this.onData(conn, d));
        conn.on("close", () => { if (conn._token && this.conns.get(conn._token) === conn) { this.conns.delete(conn._token); this.h.left && this.h.left(conn._token); } });
        conn.on("error", () => {});
      });
      this.peer.on("disconnected", () => { this.h.status && this.h.status("reconnecting"); setTimeout(() => { try { this.peer.reconnect(); } catch (e) {} }, 1500); });
      this.peer.on("error", (e) => {
        if (e.type === "unavailable-id") {            // 직전 화면이 아직 방을 쥐고 있음 → 잠시 후 재시도
          this.h.status && this.h.status("waiting-id");
          try { this.peer.destroy(); } catch (x) {}
          if (this.retry++ < 20) setTimeout(() => this.start(), 3000);
          else this.h.status && this.h.status("id-taken");
          return;
        }
        if (["network", "server-error", "socket-error", "socket-closed"].includes(e.type)) {
          this.h.status && this.h.status("reconnecting");
          setTimeout(() => { try { if (this.peer.disconnected && !this.peer.destroyed) this.peer.reconnect(); } catch (x) {} }, 2500);
        }
      });
    }
    watch() {
      const p = this.peer; if (p && !p.destroyed && p.disconnected) { try { p.reconnect(); } catch (e) {} }
      for (const c of [...this.relays.values()]) if (Date.now() - (c._seen || c._at) > 40000) c.close();     // 40초 넘게 소식 없는 중계 폰 정리
      // 이미 닫혔거나 주인이 바뀐 연결 정리
      try { for (const list of Object.values(p.connections || {})) for (const c of list) { if (c !== this.conns.get(c._token) && Date.now() - (c._at || 0) > 30000) { try { c.close(); } catch (e) {} } } } catch (e) {}
      // 신호가 끊긴 폰이 생기거나 돌아오면 화면을 다시 그림 (⚠️ 표시)
      const sig = [...this.conns.keys()].filter((t) => this.isOnline(t)).sort().join(",");
      if (sig !== this._onSig) { this._onSig = sig; this.h.left && this.h.left(); }
    }
    isOnline(token) { const c = this.conns.get(token); return !!(c && c.open && Date.now() - (c._seen || 0) < 15000); }
    send(token, msg) { const c = this.conns.get(token); if (c && c.open) { try { c.send(msg); } catch (e) {} } }
  }

  class Client {
    constructor(code, handlers) {
      this.code = code; this.h = handlers;
      const key = "gojeon_token_" + code;
      this.token = localStorage.getItem(key) || randToken();
      localStorage.setItem(key, this.token);
      this.name = localStorage.getItem("gojeon_name_" + code) || "";
      this.timer = null; this.tries = 0; this.unav = 0;
    }
    setName(n) { this.name = n; localStorage.setItem("gojeon_name_" + this.code, n); }
    start() {
      // 반 전체가 한꺼번에 QR을 찍어도 몰리지 않게 0~1.5초 흩뜨려 시작
      this.t0 = Date.now(); setTimeout(() => this.newPeer(), Math.random() * 1500);
      setInterval(() => this.watch(), 4000);                       // 4초마다 연결 점검 → 멈춰 있으면 다시 잇기
      setInterval(() => { if (this.conn && this.conn.open) this.send({ t: "ping" }); }, 5000);   // 5초마다 "살아 있어요" 신호
      document.addEventListener("visibilitychange", () => { if (!document.hidden) this.watch(true); });
    }
    newPeer() {
      try { if (this.peer) this.peer.destroy(); } catch (e) {}
      // 아이디를 폰에서 직접 만듦 → 연결 서버에 '아이디 받아 오기' 요청을 따로 보내지 않음(그 요청만 막히는 망에서도 들어올 수 있게)
      const peer = new Peer("gjc-" + randToken(), peerOptions()); this.peer = peer; this.peerAt = Date.now();
      peer.socket.on("message", (m) => {                       // 중계로 온 화면
        if (!this.relay || !m || m.type !== "CANDIDATE" || !m.payload || !m.payload.gj || m.src !== PREFIX + this.code) return;
        const d = m.payload.gj; this.relayAt = Date.now();
        if (d.t === "__who") { this.send({ t: "hello", name: this.name }); return; }
        if (this.h.status && this._relayFirst !== true) { this._relayFirst = true; this.h.status("online"); }
        this.h.view && this.h.view(d);
      });
      peer.on("open", () => { this.unav = 0; this.netFail = 0; if (this.relay) this.send({ t: "hello", name: this.name }); else this.connect(); });
      peer.on("disconnected", () => { setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) {} }, 1500); });
      peer.on("error", (e) => {
        this.lastErr = e.type;
        // 연결 서버에 아예 닿지 못함(학교 와이파이 등이 막음) → 데이터로 바꾸라고 안내
        if (!peer.open && ["network", "socket-error", "socket-closed", "server-error"].includes(e.type)) {
          this.netFail = (this.netFail || 0) + 1;
          if (this.netFail >= 2 || Date.now() - this.t0 > 15000) { this.h.status && this.h.status("server-blocked"); return; }
        }
        this.h.status && this.h.status(e.type === "peer-unavailable" ? "no-host" : "error");
        if (e.type === "peer-unavailable") {
          this.connAt = 0;                                            // 선생님 화면을 못 찾음 → 다음 점검 때 바로 다시 시도
          // 두 번 거듭되면 연결 서버와의 연결 자체를 새로 엶 — 같은 연결로만 되풀이하면 새로 고침 전까지 계속 못 찾는 일이 있음
          if (++this.unav >= 2 && peer === this.peer) { this.unav = 0; setTimeout(() => { if (peer === this.peer && !(this.conn && this.conn.open)) this.newPeer(); }, 300 + Math.random() * 1500); }
        }
      });
    }
    watch(now) {
      const peer = this.peer;
      if (!peer || peer.destroyed) return this.newPeer();
      if (!peer.open) {
        if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} }
        else if (Date.now() - this.peerAt > (this.netFail ? 10000 : 25000)) this.newPeer();   // 안 열리면 새로 (망 오류가 났으면 10초마다 — 데이터로 바꾸면 바로 붙게)
        return;
      }
      if (this.relay) return;
      if (this.conn && this.conn.open) return;
      // 직접 연결이 12초 안에 안 열리면 중계로 바꿈 (연결 서버를 거쳐 주고받음 — 학교 와이파이·데이터 어디서나 됨)
      if (this.conn && this.connAt && Date.now() - this.connAt > RELAY_AFTER) return this.goRelay();
      // 답(신호)은 받았는데 20초가 지나도 직접 길이 안 열림 → 연결 서버 혼잡이 아니라 망이 막은 것
      const pc = this.conn && this.conn.peerConnection;
      if (pc && pc.remoteDescription && !this.conn._blk && Date.now() - this.connAt > 20000 && !["connected", "completed"].includes(pc.iceConnectionState)) {
        this.conn._blk = true; this.iceFail = (this.iceFail || 0) + 1;
        this.h.status && this.h.status(this.iceFail >= 2 ? "blocked" : "retry", this.tries);
        return this.connect();
      }
      // 진행 중인 연결은 넉넉히 기다림(25초, 실패가 거듭되면 최대 45초) — 6초 만에 끊고 다시 시도하면 혼잡할 때 영영 못 붙음
      // 한 번 연결됐다가 끊긴 폰(선생님 화면 새로 고침 등)은 8초부터, 처음 들어오는 폰은 25초부터
      const wait = Math.min(45000, (this.everOpen ? 8000 : 25000) + this.tries * 5000) + (this.jit || 0);
      if (this.conn && Date.now() - this.connAt < (now ? 8000 : wait)) return;
      this.connect();
    }
    connect() {
      if (this.conn && this.conn.open) return;
      try { if (this.conn) this.conn.close(); } catch (e) {}
      const conn = this.peer.connect(PREFIX + this.code, { reliable: true });
      this.conn = conn; this.connAt = Date.now(); this.tries++; this.jit = Math.random() * 4000;
      if (!(this.iceFail >= 2)) this.h.status && this.h.status(this.tries > 1 ? "retry" : "connecting", this.tries);
      conn.on("iceStateChanged", (st) => {
        if (conn !== this.conn || st !== "failed" || conn._blk) return;
        conn._blk = true; this.iceFail = (this.iceFail || 0) + 1; this.connAt = 0;            // 막힌 길 → 다음 점검 때 바로 다시
        this.h.status && this.h.status(this.iceFail >= 2 ? "blocked" : "retry", this.tries);
      });
      conn.on("open", () => { if (conn !== this.conn) return; this.iceFail = 0; this.tries = 0; this.everOpen = true; this.h.status && this.h.status("online"); this.send({ t: "hello", name: this.name }); });
      conn.on("data", (d) => { if (conn === this.conn) this.h.view && this.h.view(d); });
      conn.on("close", () => { if (conn === this.conn) { this.connAt = 0; this.tries = 0; this.h.status && this.h.status("lost"); } });   // 끊기면 다음 점검 때 바로 다시
      conn.on("error", () => {});
    }
    goRelay() {
      if (this.relay) return;
      const old = this.conn; this.relay = true; this.everOpen = true; this.tries = 0;
      try { if (old) old.close(); } catch (e) {}
      const host = PREFIX + this.code;
      this.conn = { relay: true, open: true, send: (m) => { const p = this.peer; if (!p || !p.open) throw new Error("no server"); p.socket.send({ type: "CANDIDATE", dst: host, payload: { gj: m } }); }, close() {} };
      this.send({ t: "hello", name: this.name });
    }
    // 접속이 안 될 때 원인을 알 수 있게 폰 화면에 보여 줄 한 줄 진단
    diag() {
      const ua = navigator.userAgent, dev = /iPhone|iPad|iPod/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : "기타";
      const p = this.peer, pc = this.conn && this.conn.peerConnection;
      const srv = !p ? "-" : p.open ? "연결" : p.disconnected ? "끊김" : "여는 중";
      const t = Math.round((Date.now() - (this.t0 || Date.now())) / 1000);
      return `${dev}${this.relay ? " · 중계" : ""} · 서버 ${srv} · 시도 ${this.tries} · 답 ${pc && pc.remoteDescription ? "받음" : "없음"} · 길 ${pc ? pc.iceConnectionState + "/" + pc.iceGatheringState : "-"} · ${t}초${this.lastErr ? " · 오류 " + this.lastErr : ""}`;
    }
    send(msg) { msg.token = this.token; if (this.conn && this.conn.open) { try { this.conn.send(msg); return true; } catch (e) {} } return false; }
  }

  window.NET = { Host, Client, makeCode, randToken, params };
})();
