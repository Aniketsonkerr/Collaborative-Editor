import { transformBoth } from "./ot.js";

// Keeps this user's copy in step with the server. Only one batch of
// operations is in flight at a time; later typing waits in `buffer`.
export class OTClient {
  constructor(send, applyRemote) {
    this.send = send;
    this.applyRemote = applyRemote;
    this.reset(0);
  }

  reset(rev) {
    this.rev = rev;
    this.inflight = null;
    this.buffer = [];
  }

  local(ops) {
    this.buffer.push(...ops);
    this.flush();
  }

  flush() {
    if (this.inflight || !this.buffer.length) return;
    this.inflight = this.buffer;
    this.buffer = [];
    this.send(this.rev, this.inflight);
  }

  remote(ops) {
    this.rev++;
    let incoming = ops;
    if (this.inflight) [this.inflight, incoming] = transformBoth(this.inflight, incoming);
    [this.buffer, incoming] = transformBoth(this.buffer, incoming);
    incoming.filter(Boolean).forEach(this.applyRemote);
  }

  ack() {
    this.rev++;
    this.inflight = null;
    this.buffer = this.buffer.filter(Boolean);
    this.flush();
  }
}
