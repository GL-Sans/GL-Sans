// Client minimo per cTrader Open API 2.0 (JSON su WebSocket, porta 5036).
// Definizioni ufficiali dei messaggi: github.com/spotware/openapi-proto-messages

export const PT = {
  HEARTBEAT: 51, ERROR_COMMON: 50,
  APP_AUTH_REQ: 2100, APP_AUTH_RES: 2101,
  ACCOUNT_AUTH_REQ: 2102, ACCOUNT_AUTH_RES: 2103,
  NEW_ORDER_REQ: 2106,
  CLOSE_POSITION_REQ: 2111,
  ASSET_LIST_REQ: 2112, ASSET_LIST_RES: 2113,
  SYMBOLS_LIST_REQ: 2114, SYMBOLS_LIST_RES: 2115,
  SYMBOL_BY_ID_REQ: 2116, SYMBOL_BY_ID_RES: 2117,
  TRADER_REQ: 2121, TRADER_RES: 2122,
  RECONCILE_REQ: 2124, RECONCILE_RES: 2125,
  EXECUTION_EVENT: 2126,
  SUBSCRIBE_SPOTS_REQ: 2127, SUBSCRIBE_SPOTS_RES: 2128, SPOT_EVENT: 2131,
  ORDER_ERROR_EVENT: 2132,
  DEAL_LIST_REQ: 2133, DEAL_LIST_RES: 2134,
  GET_TRENDBARS_REQ: 2137, GET_TRENDBARS_RES: 2138,
  ERROR_RES: 2142,
  CASH_FLOW_REQ: 2143, CASH_FLOW_RES: 2144,
  ACCOUNTS_BY_TOKEN_REQ: 2149, ACCOUNTS_BY_TOKEN_RES: 2150,
  UNREALIZED_PNL_REQ: 2187, UNREALIZED_PNL_RES: 2188,
};

export const HOST = { demo: "demo.ctraderapi.com", live: "live.ctraderapi.com" };

export class CtError extends Error {
  constructor(p) { super((p && (p.description || p.errorCode)) || "errore cTrader"); this.code = p && p.errorCode; }
}

export class CTrader {
  constructor(host) { this.host = host; this.n = 0; this.waiters = []; this.closed = false; }

  async connect(ms = 10000) {
    this.ws = new WebSocket(`wss://${this.host}:5036`);
    await withTimeout(new Promise((res, rej) => {
      this.ws.addEventListener("open", res, { once: true });
      this.ws.addEventListener("error", () => rej(new Error("connessione a cTrader non riuscita")), { once: true });
    }), ms, "connessione a cTrader");
    this.ws.addEventListener("message", e => this.onMessage(e));
    this.ws.addEventListener("close", () => {
      this.closed = true;
      for (const w of this.waiters.splice(0)) w.rej(new Error("connessione a cTrader chiusa"));
    });
  }

  onMessage(e) {
    let m;
    try { m = JSON.parse(typeof e.data === "string" ? e.data : new TextDecoder().decode(e.data)); } catch { return; }
    if (m.payloadType === PT.HEARTBEAT) return;
    for (let i = 0; i < this.waiters.length; i++) {
      const w = this.waiters[i];
      let r;
      try { r = w.match(m); } catch (x) { r = undefined; }
      if (r === undefined) continue;
      this.waiters.splice(i, 1);
      if (r instanceof Error) w.rej(r); else w.res(r);
      return;
    }
  }

  // attende il primo messaggio per cui match() restituisce un valore (o un Error)
  wait(match, ms, what) {
    return new Promise((res, rej) => {
      const w = { match, res, rej };
      this.waiters.push(w);
      setTimeout(() => {
        const i = this.waiters.indexOf(w);
        if (i >= 0) { this.waiters.splice(i, 1); rej(new Error("nessuna risposta da cTrader: " + what)); }
      }, ms);
    });
  }

  send(payloadType, payload) {
    const id = "ft" + (++this.n);
    this.ws.send(JSON.stringify({ clientMsgId: id, payloadType, payload }));
    return id;
  }

  // richiesta con risposta di tipo resType (oppure errore con lo stesso clientMsgId)
  req(payloadType, payload, resType, ms = 15000) {
    const id = "ft" + (this.n + 1);
    const p = this.wait(m => {
      if (m.clientMsgId !== id) return undefined;
      if (m.payloadType === PT.ERROR_RES || m.payloadType === PT.ERROR_COMMON || m.payloadType === PT.ORDER_ERROR_EVENT) return new CtError(m.payload);
      if (m.payloadType === resType) return m.payload || {};
      return undefined;
    }, ms, "richiesta " + payloadType);
    this.send(payloadType, payload);
    return p;
  }

  close() { try { this.ws.close(1000, "fine"); } catch {} }
}

export function withTimeout(p, ms, what) {
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error("tempo scaduto: " + what)), ms); })]).finally(() => clearTimeout(t));
}
