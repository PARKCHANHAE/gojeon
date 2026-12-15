/* 선생님 화면(호스트) ↔ 학생 폰(클라이언트) 실시간 연결 — PeerJS(WebRTC) 기반, 서버 불필요 */
(function () {
  const PREFIX = "gojeon-game-kr-";
  const params = new URLSearchParams(location.search);

  function peerOptions() {
    const ps = params.get("ps");               // 시험용: ?ps=localhost:9000 (로컬 연결 서버)
    if (ps) {
      const [host, port] = ps.split(":");
      return { host, port: Number(port), path: "/", secure: false, debug: 0, config: { iceServers: [] } };
    }
    return { debug: 0 };                       // 기본: PeerJS 공개 연결 서버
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
    start() {
      this.peer = new Peer(PREFIX + this.code, peerOptions());
      if (!this.watchT) this.watchT = setInterval(() => this.watch(), 5000);
      this.peer.on("open", () => { this.retry = 0; this.h.status && this.h.status("online"); });
      this.peer.on("connection", (conn) => {
        conn.on("data", (d) => {
          if (!d || typeof d !== "object") return;
          conn._seen = Date.now();
          if (d.t === "ping") { if (conn._token) return; }          // 살아 있다는 신호만
          if (d.t === "hello" && typeof d.token === "string") {
            const old = this.conns.get(d.token);
            if (old && old !== conn) { try { old.close(); } catch (e) {} }
            this.conns.set(d.token, conn); conn._token = d.token;
          }
          if (conn._token) this.h.message(conn._token, d);
        });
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
      this.timer = null;
    }
    setName(n) { this.name = n; localStorage.setItem("gojeon_name_" + this.code, n); }
    start() {
      this.newPeer();
      setInterval(() => this.watch(), 4000);                       // 4초마다 연결 점검 → 멈춰 있으면 다시 잇기
      setInterval(() => { if (this.conn && this.conn.open) this.send({ t: "ping" }); }, 5000);   // 5초마다 "살아 있어요" 신호
      document.addEventListener("visibilitychange", () => { if (!document.hidden) this.watch(true); });
    }
    newPeer() {
      try { if (this.peer) this.peer.destroy(); } catch (e) {}
      const peer = new Peer(undefined, peerOptions()); this.peer = peer; this.peerAt = Date.now();
      peer.on("open", () => this.connect());
      peer.on("disconnected", () => { setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) {} }, 1500); });
      peer.on("error", (e) => { this.h.status && this.h.status(e.type === "peer-unavailable" ? "no-host" : "error"); });
    }
    watch(now) {
      const peer = this.peer;
      if (!peer || peer.destroyed) return this.newPeer();
      if (!peer.open) {
        if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} }
        else if (Date.now() - this.peerAt > 15000) this.newPeer();   // 15초 넘게 안 열리면 새로
        return;
      }
      if (this.conn && this.conn.open) return;
      if (!now && this.conn && Date.now() - this.connAt < 6000) return;    // 방금 시도한 연결은 조금 기다림
      this.connect();
    }
    connect() {
      if (this.conn && this.conn.open) return;
      try { if (this.conn) this.conn.close(); } catch (e) {}
      const conn = this.peer.connect(PREFIX + this.code, { reliable: true });
      this.conn = conn; this.connAt = Date.now();
      conn.on("open", () => { if (conn !== this.conn) return; this.h.status && this.h.status("online"); this.send({ t: "hello", name: this.name }); });
      conn.on("data", (d) => { if (conn === this.conn) this.h.view && this.h.view(d); });
      conn.on("close", () => { if (conn === this.conn) this.h.status && this.h.status("lost"); });
      conn.on("error", () => {});
    }
    send(msg) { msg.token = this.token; if (this.conn && this.conn.open) { try { this.conn.send(msg); return true; } catch (e) {} } return false; }
  }

  window.NET = { Host, Client, makeCode, randToken, params };
})();
