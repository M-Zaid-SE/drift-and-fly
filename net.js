// CONNECTING FRIENDS. This file only sends and receives; friends.js decides what the messages mean.
// There are two ways to connect, and both work the same from the outside:
//   ClaudeNet - when the page runs as a Claude artifact (everyone with the page open shares one room)
//   PeerNet   - anywhere else, such as GitHub Pages (browser to browser, grouped by a room code in the link)
// Both have: open() -> Promise, set(patch), peers() -> [{id, me, data}], onChange, close(), id
'use strict';

class ClaudeNet {
  constructor() {
    this.kind = 'claude';
    this.keys = new Set();
    this.off = [];
  }

  async open() {
    const room = await Promise.race([
      window.claude.use('room'),
      new Promise(r => setTimeout(() => r(null), 12000))
    ]);
    if (!room) {
      throw new Error('unavailable');
    }
    this.room = room;
    let dead = null;
    await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout')), 9000);
      const fail = e => {
        dead = e;
        clearTimeout(t);
        rej(new Error((e && e.code) || 'closed'));
        this.onClosed && this.onClosed();
      };
      this.off.push(
        room.onConnection(c => {
          if (c) {
            clearTimeout(t);
            res();
          }
          this.online = c;
          this.onChange && this.onChange();
        }, fail)
      );
      this.off.push(
        room.onPeers(() => {
          this.onChange && this.onChange();
        })
      );
    });
  }

  get id() {
    const m = this.room && this.room.peers().find(p => p.sameTab);
    return m ? m.peer : '';
  }

  set(patch) {
    Object.keys(patch).forEach(k => this.keys.add(k));
    if (this.room) {
      this.room.presence(patch).catch(() => {});
    }
  }

  peers() {
    return this.room
      ? this.room
          .peers()
          .filter(p => p.kind === 'viewer' && p.presence && p.presence.v === 1)
          .map(p => ({ id: p.peer, me: p.sameTab, data: p.presence }))
      : [];
  }

  close() {
    const o = {};
    this.keys.forEach(k => (o[k] = null));
    if (this.room) {
      this.room.presence(o).catch(() => {});
    }
    this.off.forEach(f => f());
    this.off = [];
    this.room = null;
  }
}

const PEER_LIB = 'lib/peerjs.min.js';

class PeerNet {
  constructor(code) {
    this.kind = 'peer';
    this.code = code;
    this.data = {};
    this.others = new Map();
    this.conns = new Map();
    this.id = Math.random().toString(36).slice(2, 12);
  }

  async open() {
    if (!window.Peer) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = PEER_LIB;
        s.onload = res;
        s.onerror = () => rej(new Error('library'));
        document.head.append(s);
      });
    }
    const opt = window.VR_PEER_OPTIONS || {};
    const hostId = 'driftfly-' + this.code;
    // the first person in a room becomes its hub; if the hub id is taken, join it
    const tryHost = () =>
      new Promise((res, rej) => {
        const p = new Peer(hostId, opt);
        p.on('open', () => res(p));
        p.on('error', e => {
          if (e.type === 'unavailable-id') {
            p.destroy();
            res(null);
          } else {
            rej(new Error(e.type));
          }
        });
        setTimeout(() => rej(new Error('timeout')), 12000);
      });
    const hub = await tryHost();
    this.hub = !!hub;
    if (hub) {
      this.peer = hub;
      hub.on('connection', c => this.accept(c));
      hub.on('disconnected', () => {
        if (!this.closed) {
          hub.reconnect();
        }
      });
    } else {
      const p = (this.peer = new Peer(opt));
      await new Promise((res, rej) => {
        setTimeout(() => rej(new Error('timeout')), 15000);
        p.on('error', e => rej(new Error(e.type)));
        p.on('open', () => {
          const c = p.connect(hostId, { reliable: true });
          this.up = c;
          c.on('open', () => {
            c.send({ id: this.id, d: this.data });
            res();
          });
          c.on('data', m => this.take(m));
          c.on('close', () => {
            this.others.clear();
            this.fire();
            if (!this.closed && this.onClosed) {
              this.onClosed();
            }
          });
        });
      });
    }
    this.online = true;
    this.timer = setInterval(() => this.flush(), 50);
    this.onChange && this.onChange();
  }

  accept(c) {
    c.on('open', () => {
      if (this.others.size >= 11) {
        c.close();
        return;
      }
      c.send({ all: [[this.id, this.data], ...this.others] });
    });
    c.on('data', m => {
      if (!m || typeof m.id !== 'string' || typeof m.d !== 'object' || !m.d) {
        return;
      }
      if (!this.conns.has(c)) {
        this.conns.set(c, m.id.slice(0, 16));
      }
      const id = this.conns.get(c);
      this.others.set(id, m.d);
      this.relay({ id, d: m.d }, c);
      this.fire();
    });
    c.on('close', () => {
      const id = this.conns.get(c);
      this.conns.delete(c);
      if (id) {
        this.others.delete(id);
        this.relay({ gone: id });
        this.fire();
      }
    });
  }

  relay(m, not) {
    for (const c of this.conns.keys()) {
      if (c !== not && c.open) {
        c.send(m);
      }
    }
  }

  take(m) {
    if (!m) {
      return;
    }
    if (Array.isArray(m.all)) {
      m.all.forEach(([i, d]) => i !== this.id && this.others.set(i, d));
    } else if (m.gone) {
      this.others.delete(m.gone);
    } else if (m.id && m.d) {
      this.others.set(m.id, m.d);
    }
    this.fire();
  }

  fire() {
    if (!this.q) {
      this.q = true;
      requestAnimationFrame(() => {
        this.q = false;
        this.onChange && this.onChange();
      });
    }
  }

  set(patch) {
    const d = { ...this.data };
    for (const k in patch) {
      if (patch[k] === null) {
        delete d[k];
      } else {
        d[k] = patch[k];
      }
    }
    this.data = d;
    this.dirty = true;
    this.fire();
  }

  flush() {
    if (!this.dirty) {
      return;
    }
    this.dirty = false;
    const m = { id: this.id, d: this.data };
    if (this.hub) {
      this.relay(m);
    } else if (this.up && this.up.open) {
      this.up.send(m);
    }
  }

  peers() {
    const o = [{ id: this.id, me: true, data: this.data }];
    this.others.forEach((d, id) => o.push({ id, me: false, data: d }));
    return o.filter(p => p.data && p.data.v === 1);
  }

  close() {
    this.closed = true;
    clearInterval(this.timer);
    this.peer && this.peer.destroy();
  }
}

const onClaude = () => !!(window.claude && window.claude.use);
