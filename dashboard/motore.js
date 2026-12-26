// FinTel – motore di trading su Cloudflare (gira da solo ogni 5 minuti, anche a computer spento).
// Stessa strategia dell'EA MT5 2.03: operazione contraria dopo un picco orario su GBPUSD.
import { CTrader, CtError, PT, HOST } from "./ctrader.js";

export const VERSION = "3.00";

export const SET = {
  symbol: "GBPUSD", lots: 0.01, maxRiskPct: 6, maxOpen: 2,
  dailyLossPct: 10, weeklyLossPct: 20, minEquity: 50,
  maxSpreadAvg: 0.25, minutesBeforeClose: 30,
  spikeMin: 2.0, spikeMax: 5.0, volumeMult: 1.5, targetPct: 38, stopBuffer: 0.5, maxHours: 6,
  newsBefore: 30, closeBefore: 10, centralBankHours: 3,
  label: "FinTel",
};

const TOKEN_URL = "https://openapi.ctrader.com/apps/token";
const CAL_URLS = ["https://nfs.faireconomy.media/ff_calendar_thisweek.json", "https://cdn-nfs.faireconomy.media/ff_calendar_thisweek.json"];
const HOUR = 3600e3;

// ---------- stato in KV
export async function getJ(env, k, def = null) { const v = await env.REPORTS.get(k); if (!v) return def; try { return JSON.parse(v); } catch { return def; } }
export async function putJ(env, k, v, opt) { await env.REPORTS.put(k, JSON.stringify(v), opt); }

// ---------- notifiche (dashboard + Telegram)
export async function telegram(cfg, text) {
  if (!cfg || !cfg.tgToken || !cfg.tgChat) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${cfg.tgToken}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: cfg.tgChat, text: "FinTel: " + text, disable_web_page_preview: true }),
    });
    return r.ok;
  } catch { return false; }
}

async function notify(env, cfg, ctx, text) {
  ctx.notes.unshift({ time: Math.floor(Date.now() / 1000), text });
  ctx.notesChanged = true;
  await telegram(cfg, text);
}

// ---------- token cTrader
export async function exchangeCode(cfg, code, redirectUri) {
  const u = new URL(TOKEN_URL);
  u.search = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri, client_id: cfg.clientId, client_secret: cfg.clientSecret });
  return tokenFrom(await (await fetch(u)).json());
}

async function refreshToken(cfg, tok) {
  const u = new URL(TOKEN_URL);
  u.search = new URLSearchParams({ grant_type: "refresh_token", refresh_token: tok.refresh, client_id: cfg.clientId, client_secret: cfg.clientSecret });
  return tokenFrom(await (await fetch(u)).json());
}

function tokenFrom(j) {
  const access = j.accessToken || j.access_token, refresh = j.refreshToken || j.refresh_token;
  const exp = Number(j.expiresIn || j.expires_in || 0);
  if (!access) throw new Error("token non ricevuto: " + (j.description || j.errorCode || JSON.stringify(j).slice(0, 200)));
  return { access, refresh, exp: Date.now() + (exp > 0 ? exp * 1000 : 25 * 86400e3) };
}

export async function validToken(env, cfg) {
  let tok = await getJ(env, "ct:tok");
  if (!tok) throw new Error("cTrader non autorizzato: apri la pagina di configurazione");
  if (tok.refresh && tok.exp - Date.now() < 7 * 86400e3) {
    try { const scope = tok.scope; tok = await refreshToken(cfg, tok); tok.scope = scope; await putJ(env, "ct:tok", tok); }
    catch (e) { if (tok.exp < Date.now()) throw new Error("autorizzazione cTrader scaduta: autorizza di nuovo dalla pagina di configurazione"); }
  }
  return tok;
}

// collegamento autenticato all'applicazione (e, se indicato, al conto)
export async function openCT(cfg, isLive, accountId, accessToken) {
  const ct = new CTrader(isLive ? HOST.live : HOST.demo);
  await ct.connect();
  await ct.req(PT.APP_AUTH_REQ, { clientId: cfg.clientId, clientSecret: cfg.clientSecret }, PT.APP_AUTH_RES);
  if (accountId) await ct.req(PT.ACCOUNT_AUTH_REQ, { ctidTraderAccountId: accountId, accessToken }, PT.ACCOUNT_AUTH_RES);
  return ct;
}

export async function listAccounts(cfg, accessToken) {
  const ct = await openCT(cfg, false);
  try {
    const r = await ct.req(PT.ACCOUNTS_BY_TOKEN_REQ, { accessToken }, PT.ACCOUNTS_BY_TOKEN_RES);
    return (r.ctidTraderAccount || []).map(a => ({ id: Number(a.ctidTraderAccountId), isLive: !!a.isLive, login: a.traderLogin, broker: a.brokerTitleShort || "" }));
  } finally { ct.close(); }
}

// ---------- calendario economico (gratuito, aggiornato al massimo una volta l'ora)
const CB_RE = /(funds rate|bank rate|refinancing rate|cash rate|interest rate|rate decision|policy rate|fomc|monetary policy|press conference|mpc )/i;

async function calendar(env, ctx) {
  let cal = await getJ(env, "cal", { ts: 0, ev: [] });
  if (Date.now() - cal.ts > HOUR) {
    try {
      let r = null;
      for (const u of CAL_URLS) { r = await fetch(u, { headers: { "User-Agent": "FinTel/3 (calendario)" } }).catch(() => null); if (r && r.ok) break; }
      if (r && r.ok) {
        const raw = await r.json();
        const ev = raw.filter(x => x && (x.impact === "High" || x.impact === "Medium")).map(x => ({
          time: Math.floor(Date.parse(x.date) / 1000), currency: x.country, event: x.title,
          importance: x.impact === "High" ? 3 : 2, cb: CB_RE.test(x.title || ""),
        })).filter(x => x.time > 0);
        // tiene anche le ultime 6 ore della settimana precedente (banche centrali appena passate)
        const old = cal.ev.filter(x => x.time > Date.now() / 1000 - 6 * 3600 && !ev.some(y => y.time === x.time && y.event === x.event));
        cal = { ts: Date.now(), ev: [...old, ...ev].sort((a, b) => a.time - b.time) };
        await putJ(env, "cal", cal);
      } else { ctx.calErr = "calendario notizie non aggiornato (" + (r ? r.status : "rete") + ")"; cal.ts = Date.now() - HOUR + 15 * 60e3; await putJ(env, "cal", cal); }
    } catch (e) { ctx.calErr = "calendario non disponibile"; }
  }
  return cal;
}

function highNews(cal, currencies, from, to) {
  return cal.ev.filter(x => x.importance === 3 && currencies.includes(x.currency) && x.time >= from && x.time <= to);
}

const hhmm = t => new Date(t * 1000).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
const newsText = e => `${e.currency} ${e.event} alle ${hhmm(e.time)}`;

// ---------- orari di mercato dal calendario del simbolo
function secondsFromSunday(tz, now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz || "UTC", weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(now)).map(x => [x.type, x.value]));
  const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
  return wd * 86400 + Number(p.hour) * 3600 + Number(p.minute) * 60 + Number(p.second);
}

function minutesToClose(sym, now) {
  const iv = (sym.schedule || []).map(x => [x.startSecond, x.endSecond]).sort((a, b) => a[0] - b[0]);
  if (!iv.length) return 9999;
  const merged = [];
  for (const [s, e] of iv) { const l = merged[merged.length - 1]; if (l && s <= l[1]) l[1] = Math.max(l[1], e); else merged.push([s, e]); }
  // la settimana è circolare: un intervallo che finisce a fine settimana continua con quello che inizia a domenica 00:00
  const W = 7 * 86400, t = secondsFromSunday(sym.tz, now);
  for (const [s, e] of merged) if (t >= s && t < e) {
    let end = e;
    if (end >= W && merged[0][0] === 0) end = W + merged[0][1];
    return Math.floor((end - t) / 60);
  }
  return -1;
}

// ---------- strategia: picco orario confermato (identica all'EA 2.03)
function bars(tb) {
  return (tb || []).map(b => {
    const low = Number(b.low) / 1e5;
    return { t: Number(b.utcTimestampInMinutes) * 60, low, open: low + Number(b.deltaOpen || 0) / 1e5, close: low + Number(b.deltaClose || 0) / 1e5, high: low + Number(b.deltaHigh || 0) / 1e5, vol: Number(b.volume || 0) };
  }).sort((a, b) => a.t - b.t);
}

function findSpike(closed) {
  // r[1] = ultima candela chiusa (conferma), r[2] = picco, come nell'EA (serie dal più recente)
  const r = closed.slice().reverse();
  if (r.length < 23) return { none: "storico insufficiente" };
  let avgR = 0, avgV = 0;
  for (let k = 2; k <= 15; k++) avgR += r[k].high - r[k].low;
  avgR /= 14;
  for (let k = 2; k <= 21; k++) avgV += r[k].vol;
  avgV /= 20;
  const sp = r[1], cf = r[0];
  if (avgR <= 0 || avgV <= 0) return { none: "dati non validi" };
  const rng = sp.high - sp.low, body = sp.close - sp.open;
  if (rng < SET.spikeMin * avgR || Math.abs(body) < 0.6 * rng || sp.vol < SET.volumeMult * avgV) return { none: "nessun picco", avgR };
  if (rng >= SET.spikeMax * avgR) return { run: true, spikeTime: sp.t, avgR };
  const dir = body > 0 ? -1 : 1;
  if (dir < 0 && cf.high > sp.high) return { none: "picco non confermato", avgR };
  if (dir > 0 && cf.low < sp.low) return { none: "picco non confermato", avgR };
  return {
    dir, avgR, spikeTime: sp.t, body: Math.abs(body),
    sl: dir < 0 ? sp.high + SET.stopBuffer * avgR : sp.low - SET.stopBuffer * avgR,
    why: `picco ${body > 0 ? "al rialzo" : "al ribasso"} di ${(rng / avgR).toFixed(1).replace(".", ",")} volte la media con volumi ${(sp.vol / avgV).toFixed(1).replace(".", ",")} volte, confermato`,
  };
}

// ---------- un giro del motore
export async function tick(env, opts = {}) {
  const cfg = await getJ(env, "cfg", {});
  const acct = await getJ(env, "ct:acct");
  const st = await getJ(env, "st", {});
  const stBefore = JSON.stringify(st);
  const ctx = { notes: (await getJ(env, "notes", [])), notesChanged: false };
  const now = Date.now(), nowS = Math.floor(now / 1000);
  const rep = { version: VERSION, engine: "cloudflare", ts: nowS, ts_utc: nowS };

  if (!cfg.clientId || !acct) {
    await putJ(env, "rep", { ...rep, setup: true });
    return { ok: false, why: "da configurare" };
  }

  let ct;
  try {
    const tok = await validToken(env, cfg);
    ct = await openCT(cfg, acct.isLive, acct.id, tok.access);
    const A = { ctidTraderAccountId: acct.id };

    // dati fissi del conto e del simbolo (salvati una volta)
    if (!st.sym || st.symAcct !== acct.id) {
      const list = await ct.req(PT.SYMBOLS_LIST_REQ, { ...A }, PT.SYMBOLS_LIST_RES);
      const norm = s => (s || "").replace(/[^A-Z]/gi, "").toUpperCase();
      const find = n => (list.symbol || []).find(s => norm(s.symbolName) === n);
      const g = find(SET.symbol), e = find("EURUSD");
      if (!g) throw new Error(SET.symbol + " non trovato sul conto");
      const det = await ct.req(PT.SYMBOL_BY_ID_REQ, { ...A, symbolId: [g.symbolId, e && e.symbolId].filter(Boolean) }, PT.SYMBOL_BY_ID_RES);
      const d = (det.symbol || []).find(s => Number(s.symbolId) === Number(g.symbolId));
      const assets = await ct.req(PT.ASSET_LIST_REQ, { ...A }, PT.ASSET_LIST_RES);
      st.sym = {
        id: Number(g.symbolId), eurusd: e ? Number(e.symbolId) : 0, digits: d.digits, pip: d.pipPosition,
        minVol: Number(d.minVolume), stepVol: Number(d.stepVolume), lotSize: Number(d.lotSize || 10000000),
        schedule: d.schedule || [], tz: d.scheduleTimeZone || "UTC", slDist: Number(d.slDistance || 0), tpDist: Number(d.tpDistance || 0),
        distIn: d.distanceSetIn || 1, swap3: Number(d.swapRollover3Days || 0), swapLong: d.swapLong, swapShort: d.swapShort,
      };
      st.assets = Object.fromEntries((assets.asset || []).map(a => [Number(a.assetId), a.name]));
      st.symAcct = acct.id;
    }
    const S = st.sym;

    const trader = (await ct.req(PT.TRADER_REQ, { ...A }, PT.TRADER_RES)).trader || {};
    const md = Number(trader.moneyDigits || 2), M = v => Number(v || 0) / 10 ** md;
    const currency = st.assets && st.assets[Number(trader.depositAssetId)] || "EUR";
    const leverage = Number(trader.leverageInCents || 3000) / 100;

    // prezzi in tempo reale (bid/ask) di GBPUSD ed EURUSD
    const ids = [S.id, S.eurusd].filter(Boolean), spot = {};
    const gotSpots = ct.wait(m => {
      if (m.payloadType !== PT.SPOT_EVENT) return undefined;
      const p = m.payload; spot[Number(p.symbolId)] = { ...(spot[Number(p.symbolId)] || {}), ...(p.bid ? { bid: Number(p.bid) / 1e5 } : {}), ...(p.ask ? { ask: Number(p.ask) / 1e5 } : {}) };
      return ids.every(i => spot[i] && spot[i].bid && spot[i].ask) ? true : undefined;
    }, 6000, "prezzi").catch(() => false);
    await ct.req(PT.SUBSCRIBE_SPOTS_REQ, { ...A, symbolId: ids }, PT.SUBSCRIBE_SPOTS_RES).catch(() => null);

    // candele orarie
    const tb = await ct.req(PT.GET_TRENDBARS_REQ, { ...A, symbolId: S.id, period: 9, fromTimestamp: now - 5 * 86400e3, toTimestamp: now }, PT.GET_TRENDBARS_RES);
    const all = bars(tb.trendbar), hourStart = Math.floor(nowS / 3600) * 3600;
    const closed = all.filter(b => b.t < hourStart);
    await gotSpots;
    const q = spot[S.id] || {}, eu = spot[S.eurusd] || {};
    const last = all[all.length - 1];
    const bid = q.bid || (last && last.close), ask = q.ask || bid;
    const usdToDep = currency === "USD" ? 1 : currency === "EUR" ? 1 / ((eu.bid && (eu.bid + eu.ask) / 2) || 1.08) : 1;

    // posizioni e risultato non realizzato
    const rec = await ct.req(PT.RECONCILE_REQ, { ...A }, PT.RECONCILE_RES);
    const positions = (rec.position || []);
    let pnl = {};
    try { const u = await ct.req(PT.UNREALIZED_PNL_REQ, { ...A }, PT.UNREALIZED_PNL_RES); const umd = Number(u.moneyDigits || md); for (const x of u.positionUnrealizedPnL || []) pnl[Number(x.positionId)] = Number(x.netUnrealizedPnL) / 10 ** umd; } catch {}
    let balance = M(trader.balance);
    let usedMargin = positions.reduce((s, p) => s + Number(p.usedMargin || 0), 0) / 10 ** md;
    let equity = balance + Object.values(pnl).reduce((s, v) => s + v, 0);
    const mine = positions.filter(p => (p.tradeData && p.tradeData.label) === SET.label);

    // chiusure fatte dal broker (stop, obiettivo): avviso una volta sola
    st.open = st.open || {};
    for (const id of Object.keys(st.open)) if (!positions.some(p => String(p.positionId) === id)) {
      const o = st.open[id]; delete st.open[id];
      if (!o.closedByUs) ctx.pendingClosed = (ctx.pendingClosed || []).concat([{ id: Number(id), ...o }]);
    }

    // limiti di perdita
    const day = new Date(now).toISOString().slice(0, 10);
    const d0 = new Date(now); const wk = new Date(d0 - ((d0.getUTCDay() + 6) % 7) * 86400e3).toISOString().slice(0, 10);
    if (st.dayKey !== day) { st.dayKey = day; st.dayStart = equity; if (st.paused === "day") { st.paused = ""; st.pauseReason = ""; } }
    if (st.weekKey !== wk) { st.weekKey = wk; st.weekStart = equity; if (st.paused) { st.paused = ""; st.pauseReason = ""; } }

    const mtc = minutesToClose(S, now);
    const ccy = [SET.symbol.slice(0, 3), SET.symbol.slice(3)];
    const cal = await calendar(env, ctx);

    const closePos = async (p, reason) => {
      try {
        await ct.req(PT.CLOSE_POSITION_REQ, { ...A, positionId: p.positionId, volume: p.tradeData.volume }, PT.EXECUTION_EVENT, 15000);
        if (st.open[String(p.positionId)]) st.open[String(p.positionId)].closedByUs = true;
        await notify(env, cfg, ctx, `${SET.symbol}: operazione chiusa, ${reason}`);
        st.note = "ultima operazione chiusa: " + reason;
        return true;
      } catch (e) { await notify(env, cfg, ctx, `${SET.symbol}: chiusura non riuscita (${e.message})`); return false; }
    };

    if (equity < SET.minEquity && mine.length && mtc >= 0) {
      for (const p of mine) await closePos(p, `capitale sotto ${SET.minEquity} ${currency}`);
    } else if (!st.paused && st.dayStart > 0 && equity <= st.dayStart * (1 - SET.dailyLossPct / 100)) {
      st.paused = "day"; st.pauseReason = `perdita giornaliera massima raggiunta (${SET.dailyLossPct}%): pausa fino a domani`;
      await notify(env, cfg, ctx, st.pauseReason);
      if (mtc >= 0) for (const p of mine) await closePos(p, st.pauseReason);
    } else if (!st.paused && st.weekStart > 0 && equity <= st.weekStart * (1 - SET.weeklyLossPct / 100)) {
      st.paused = "week"; st.pauseReason = `perdita settimanale massima raggiunta (${SET.weeklyLossPct}%): pausa fino a lunedì`;
      await notify(env, cfg, ctx, st.pauseReason);
      if (mtc >= 0) for (const p of mine) await closePos(p, st.pauseReason);
    } else if (mtc >= 0) {
      // gestione delle posizioni aperte: tempo massimo, chiusura del mercato, notizie in arrivo
      for (const p of mine) {
        const open = Number(p.tradeData.openTimestamp) / 1000;
        let reason = "";
        if (nowS >= open + SET.maxHours * 3600) reason = `scaduto il tempo massimo di ${SET.maxHours} ore`;
        else if (mtc < 15) reason = "il mercato sta per chiudere";
        else { const n = highNews(cal, ccy, nowS, nowS + SET.closeBefore * 60); if (n.length) reason = "notizia in arrivo: " + newsText(n[0]); }
        if (reason) await closePos(p, reason);
      }
    }

    // ----- trading consentito?
    let why = "";
    if (tok.scope === "accounts") why = "collegamento in sola lettura: il trading partirà dopo l'approvazione dell'app su cTrader";
    else if (cfg.enabled === false) why = "trading disattivato dalla pagina di configurazione";
    else if (acct.isLive && !cfg.allowLive) why = "conto reale: abilita il trading sul conto reale dalla configurazione quando sei pronto";
    else if (equity < SET.minEquity) why = `capitale sotto ${SET.minEquity} ${currency}: il motore non opera più`;
    else if (st.paused) why = st.pauseReason;

    // ----- nuova candela: cerca il picco
    const lastClosed = closed[closed.length - 1];
    if (lastClosed && st.lastBar !== lastClosed.t) {
      const first = !st.lastBar;
      st.lastBar = lastClosed.t;
      // dopo una lunga pausa del motore la candela non è più "appena chiusa": non entra
      const fresh = nowS - (lastClosed.t + 3600) < 20 * 60;
      if (!first && fresh) {
        const s = findSpike(closed);
        if (s.run) st.note = `corsa troppo forte alle ${hhmm(s.spikeTime)}: nessuna operazione contraria`;
        else if (s.dir) st.note = await tryOpen({ ct, A, S, s, cfg, env, ctx, st, why, mine, mtc, bid, ask, equity, usedMargin, leverage, usdToDep, cal, ccy, nowS, currency, eu });
        else st.note = "";
      }
    }

    // ----- avvisi delle chiusure fatte dal broker
    if (ctx.pendingClosed) {
      const deals = await fetchDeals(ct, A, now - 2 * 86400e3, now, st, S, md);
      for (const c of ctx.pendingClosed) {
        const d = deals.filter(x => x.position === c.id && x.entry === 1);
        const pr = d.reduce((s, x) => s + x.profit + x.swap + x.commission, 0);
        st.note = `ultima operazione ${c.dir} chiusa dal broker`;
        await notify(env, cfg, ctx, `${SET.symbol}: operazione ${c.dir} chiusa dal broker (${c.sl && d[0] && Math.abs(d[0].price - c.sl) < Math.abs(d[0].price - c.tp) ? "stop" : "obiettivo"}), risultato ${pr >= 0 ? "+" : ""}${pr.toFixed(2).replace(".", ",")} ${currency}`);
      }
    }

    // ----- storico operazioni (incrementale) e capitale
    await syncHistory(env, ct, A, st, S, md, now, trader);
    if (!st.lastEq || now - st.lastEq >= 30 * 60e3) {
      st.lastEq = now;
      const eq = await getJ(env, "eq", []);
      eq.push([nowS, round2(balance), round2(equity), round2(usedMargin)]);
      await putJ(env, "eq", eq.slice(-6000));
    }

    // ----- report per la dashboard
    const freshPos = ctx.notesChanged ? ((await ct.req(PT.RECONCILE_REQ, { ...A }, PT.RECONCILE_RES).catch(() => rec)).position || []) : positions;
    if (ctx.notesChanged) {
      usedMargin = freshPos.reduce((s, p) => s + Number(p.usedMargin || 0), 0) / 10 ** md;
      balance = M(((await ct.req(PT.TRADER_REQ, { ...A }, PT.TRADER_RES).catch(() => ({ trader }))).trader || trader).balance);
      const live = new Set(freshPos.map(p => Number(p.positionId)));
      equity = balance + Object.entries(pnl).filter(([k]) => live.has(Number(k))).reduce((s, [, v]) => s + v, 0);
    }
    rep.account = {
      login: String(acct.login || acct.id).slice(0, 3) + "•••", server: (acct.isLive ? "cTrader Live" : "cTrader Demo"),
      company: acct.broker || "Pepperstone", currency, mode: acct.isLive ? "reale" : "demo",
      balance: round2(balance), equity: round2(equity), margin: round2(usedMargin), free_margin: round2(equity - usedMargin),
      margin_level: usedMargin > 0 ? round2(equity / usedMargin * 100) : 0, leverage, stopout: 50,
    };
    rep.status = { trading: !why, reason: why, paused: !!st.paused, day_start_equity: round2(st.dayStart), week_start_equity: round2(st.weekStart) };
    rep.settings = {
      strategy: "picco", fixed_lots: SET.lots, risk_pct: 0, max_risk_pct: SET.maxRiskPct, max_open: SET.maxOpen,
      daily_loss_pct: SET.dailyLossPct, weekly_loss_pct: SET.weeklyLossPct, min_equity: SET.minEquity,
      spike_min: SET.spikeMin, spike_max: SET.spikeMax, volume_mult: SET.volumeMult, target_pct: SET.targetPct,
      max_hours: SET.maxHours, news_only: false, news_filter: true, engine: "cloudflare", telegram: !!(cfg.tgToken && cfg.tgChat),
    };
    rep.symbols = [{
      name: SET.symbol, ok: true, category: "Forex", bid: round(bid, S.digits), spread: round((ask || bid) - bid, S.digits), leverage,
      minutes_to_close: mtc, swap_3day: S.swap3 % 7, note: [st.note, ctx.calErr].filter(Boolean).join(" · "),
    }];
    rep.positions = freshPos.map(p => {
      const td = p.tradeData, ea = td.label === SET.label, open = Math.floor(Number(td.openTimestamp) / 1000), lots = Number(td.volume) / S.lotSize;
      const isG = Number(td.symbolId) === S.id, dir = isBuy(td.tradeSide) ? "LONG" : "SHORT";
      return {
        ticket: Number(p.positionId), symbol: isG ? SET.symbol : "id " + td.symbolId, category: "Forex", ea, dir, volume: round(lots, 2),
        open_time: open, open: p.price, price: isG ? (dir === "LONG" ? bid : ask) : null, sl: round(p.stopLoss || 0, S.digits), tp: round(p.takeProfit || 0, S.digits),
        profit: round2(pnl[Number(p.positionId)] || 0), swap: round2(M(p.swap)), margin: round2(Number(p.usedMargin || 0) / 10 ** md),
        notional: round2(lots * 100000 * (p.price || 0) * usdToDep), comment: td.comment || "",
        ...(ea ? { type: /news/.test(td.comment || "") ? "picco con notizia" : "picco", expires: open + SET.maxHours * 3600 } : {}),
      };
    });
    rep.calendar = cal.ev.filter(x => x.time >= nowS - 3600 && x.time <= nowS + 7 * 86400 && ["USD", "GBP", "EUR"].includes(x.currency))
      .slice(0, 150).map(x => ({ time: x.time, currency: x.currency, event: x.event, importance: x.importance }));
    rep.notifications = ctx.notes.slice(0, 50);
    await putJ(env, "rep", rep);
    st.lastErr = "";
    return { ok: true, why, note: st.note };
  } catch (e) {
    const msg = e instanceof CtError ? `cTrader: ${e.message}` : e.message;
    st.lastErr = msg;
    // avvisa su Telegram al primo errore e poi al massimo una volta ogni 6 ore
    if (!st.errNotified || now - st.errNotified > 6 * HOUR) { st.errNotified = now; await notify(env, cfg, ctx, "problema di collegamento: " + msg); }
    const old = await getJ(env, "rep", {});
    old.status = { ...(old.status || {}), trading: false, reason: "errore: " + msg };
    old.ts_utc = old.ts_utc || nowS; old.error = msg; old.error_ts = nowS; old.notifications = ctx.notes.slice(0, 50);
    await putJ(env, "rep", old);
    return { ok: false, why: msg };
  } finally {
    if (ct) ct.close();
    if (!st.lastErr) st.errNotified = 0;
    if (JSON.stringify(st) !== stBefore) await putJ(env, "st", st);
    if (ctx.notesChanged) await putJ(env, "notes", ctx.notes.slice(0, 100));
  }
}

async function tryOpen(o) {
  const { ct, A, S, s, cfg, env, ctx, st, why, mine, mtc, bid, ask, equity, usedMargin, leverage, usdToDep, cal, ccy, nowS, currency } = o;
  const pre = "picco trovato ma ";
  // notizia legata al picco (da 45 minuti prima a fine candela)
  const atSpike = highNews(cal, ccy, s.spikeTime - 45 * 60, s.spikeTime + 3600);
  const cb = atSpike.find(x => x.cb);
  if (cb) return `picco dopo una decisione di banca centrale (${newsText(cb)}): nessuna operazione contraria`;
  const recentCb = highNews(cal, ccy, nowS - SET.centralBankHours * 3600, nowS).find(x => x.cb);
  if (recentCb) return `decisione di banca centrale recente (${newsText(recentCb)}): nessuna operazione contraria`;
  const tag = atSpike.length ? "notizia: " + newsText(atSpike[0]) : "";
  if (why) return pre + "non eseguito: " + why;
  if (mine.length >= SET.maxOpen) return pre + `già ${SET.maxOpen} operazioni aperte`;
  if (mine.some(p => Number(p.tradeData.symbolId) === S.id)) return pre + "c'è già un'operazione aperta su " + SET.symbol;
  if (mtc < 0 || mtc < SET.minutesBeforeClose) return pre + "mercato chiuso o in chiusura";
  if (!bid || !ask) return pre + "prezzi non disponibili";
  if (ask - bid > SET.maxSpreadAvg * s.avgR) return pre + "spread troppo alto";
  const soon = highNews(cal, ccy, nowS, nowS + SET.newsBefore * 60);
  if (soon.length) return pre + "è in arrivo una notizia: " + newsText(soon[0]);
  const entry = s.dir > 0 ? ask : bid;
  const tp = entry + s.dir * SET.targetPct / 100 * s.body;
  if ((entry - s.sl) * s.dir <= 0) return pre + "il prezzo è già oltre lo stop";
  if ((tp - entry) * s.dir <= 0) return pre + "il prezzo ha già raggiunto l'obiettivo";
  const unit = 10 ** (5 - S.digits);   // i valori relativi sono in 1/100000 di prezzo, multipli dell'ultima cifra
  const relSl = Math.round(Math.abs(entry - s.sl) * 1e5 / unit) * unit, relTp = Math.round(Math.abs(tp - entry) * 1e5 / unit) * unit;
  const point = 10 ** -S.digits, minDist = (S.distIn === 2 ? (S.slDist / 100) * entry : S.slDist * point);
  if (relSl / 1e5 < minDist + 5 * point || relTp / 1e5 < minDist + 5 * point) return pre + "stop o obiettivo troppo vicini";
  // volume: lotti fissi, nei limiti del simbolo
  let vol = Math.round(S.lotSize * SET.lots);
  if (S.stepVol > 0) vol = Math.floor(vol / S.stepVol) * S.stepVol;
  vol = Math.max(vol, S.minVol);
  const units = vol / 100, lossDep = relSl / 1e5 * units * usdToDep;
  const riskPct = lossDep / equity * 100;
  if (riskPct > SET.maxRiskPct) return pre + `non eseguito: rischio ${riskPct.toFixed(1).replace(".", ",")}% oltre il massimo ${SET.maxRiskPct}%`;
  const margin = units * entry * usdToDep / Math.min(leverage || 30, 30);
  if (margin > (equity - usedMargin) * 0.8) return pre + `non eseguito: margine insufficiente (servono ${margin.toFixed(2)} ${currency})`;

  const comment = (tag ? "FT news " : "FT picco ") + (s.dir > 0 ? "L" : "S");
  const id = "ft" + (ct.n + 1);
  const res = ct.wait(m => {
    const p = m.payload || {}, mineMsg = m.clientMsgId === id;
    if (mineMsg && (m.payloadType === PT.ORDER_ERROR_EVENT || m.payloadType === PT.ERROR_RES)) return new CtError(p);
    if (m.payloadType !== PT.EXECUTION_EVENT) return undefined;
    const ours = mineMsg || (p.order && p.order.tradeData && p.order.tradeData.label === SET.label && Number(p.order.tradeData.symbolId) === S.id);
    if (!ours) return undefined;
    const t = enumN(p.executionType, EXEC);
    if (t === 3) return p;                                  // eseguito
    if (t === 7 || t === 5 || t === 6) return new Error(p.errorCode || "ordine rifiutato");
    return undefined;
  }, 20000, "esecuzione dell'ordine");
  ct.send(PT.NEW_ORDER_REQ, { ...A, symbolId: S.id, orderType: 1, tradeSide: s.dir > 0 ? 1 : 2, volume: vol, relativeStopLoss: relSl, relativeTakeProfit: relTp, label: SET.label, comment });
  let ex;
  try { ex = await res; }
  catch (e) { await notify(env, cfg, ctx, `${SET.symbol}: ordine rifiutato (${e.message})`); return "ordine rifiutato dal broker: " + e.message; }
  const pos = ex.position || {}, price = pos.price || entry;
  const dir = s.dir > 0 ? "LONG" : "SHORT";
  st.open[String(pos.positionId)] = { dir, sl: pos.stopLoss || s.sl, tp: pos.takeProfit || tp, t: nowS };
  const f = v => Number(v).toFixed(S.digits).replace(".", ",");
  await notify(env, cfg, ctx, `${dir} ${SET.symbol} ${String(SET.lots).replace(".", ",")} lotti a ${f(price)} · stop ${f(pos.stopLoss || s.sl)} · obiettivo ${f(pos.takeProfit || tp)} · ${s.why}${tag ? " · " + tag : ""}`);
  return `aperta ${dir}: ${s.why}${tag ? " · " + tag : ""}`;
}

// ---------- operazioni e depositi in formato dashboard
async function fetchDeals(ct, A, from, to, st, S, md) {
  const out = [];
  for (let a = from; a < to; a += 7 * 86400e3) {
    const b = Math.min(to, a + 7 * 86400e3);
    const r = await ct.req(PT.DEAL_LIST_REQ, { ...A, fromTimestamp: a, toTimestamp: b, maxRows: 1000 }, PT.DEAL_LIST_RES);
    for (const d of r.deal || []) {
      const ds = enumN(d.dealStatus, DEALST); if (ds !== 2 && ds !== 3) continue;
      const dm = 10 ** Number(d.moneyDigits || md), cp = d.closePositionDetail, isG = Number(d.symbolId) === S.id;
      out.push({
        ticket: Number(d.dealId), position: Number(d.positionId), time: Math.floor(Number(d.executionTimestamp) / 1000),
        symbol: isG ? SET.symbol : Number(d.symbolId) === S.eurusd ? "EURUSD" : "id " + d.symbolId, category: "Forex",
        type: isBuy(d.tradeSide) ? 0 : 1, entry: cp ? 1 : 0, ea: d.label === SET.label,
        volume: round(Number(d.filledVolume) / S.lotSize, 2), price: d.executionPrice,
        profit: cp ? round2(Number(cp.grossProfit) / dm) : 0, commission: round2(-Math.abs(Number(d.commission || 0)) / dm),
        swap: cp ? round2(Number(cp.swap) / dm) : 0, fee: 0, comment: d.comment || d.label || "",
      });
    }
  }
  return out;
}

async function syncHistory(env, ct, A, st, S, md, now, trader) {
  // la prima volta recupera fino a 90 giorni, poi solo le novità (a blocchi di una settimana, massimo 4 per giro)
  const start = st.histTs || Math.max(now - 90 * 86400e3, Number(trader.registrationTimestamp || 0));
  const to = Math.min(now, start + 4 * 7 * 86400e3);
  if (to - start < 60e3) return;
  const deals = await fetchDeals(ct, A, start - 60e3, to, st, S, md);
  for (let a = start - 60e3; a < to; a += 7 * 86400e3) {
    const r = await ct.req(PT.CASH_FLOW_REQ, { ...A, fromTimestamp: a, toTimestamp: Math.min(to, a + 7 * 86400e3) }, PT.CASH_FLOW_RES).catch(() => ({}));
    for (const c of r.depositWithdraw || []) {
      const dm = 10 ** Number(c.moneyDigits || md), v = Number(c.delta) / dm;
      deals.push({ ticket: -Number(c.balanceHistoryId), position: 0, time: Math.floor(Number(c.changeBalanceTimestamp) / 1000), symbol: "", category: "", type: 2, entry: 0, ea: false, volume: 0, price: 0,
        profit: round2(/WITHDRAW/.test(String(c.operationType)) || [1, 4, 6, 10, 12].includes(c.operationType) ? -Math.abs(v) : v), commission: 0, swap: 0, fee: 0, comment: c.externalNote || "deposito/prelievo" });
    }
  }
  st.histTs = to;
  if (!deals.length) return;
  const old = await getJ(env, "deals", []);
  const seen = new Set(old.map(x => x.ticket));
  const fresh = [...new Map(deals.filter(x => !seen.has(x.ticket)).map(x => [x.ticket, x])).values()];
  if (!fresh.length) return;
  const merged = old.concat(fresh).sort((a, b) => a.time - b.time).slice(-1500);
  await putJ(env, "deals", merged);
}

// i valori enum possono arrivare come numero o come nome
const EXEC = { ORDER_ACCEPTED: 2, ORDER_FILLED: 3, ORDER_REPLACED: 4, ORDER_CANCELLED: 5, ORDER_EXPIRED: 6, ORDER_REJECTED: 7, ORDER_CANCEL_REJECTED: 8, SWAP: 9, DEPOSIT_WITHDRAW: 10, ORDER_PARTIAL_FILL: 11, BONUS_DEPOSIT_WITHDRAW: 12 };
const enumN = (v, map) => typeof v === "number" ? v : (map[v] ?? Number(v));
const isBuy = v => v === 1 || v === "BUY";
const DEALST = { FILLED: 2, PARTIALLY_FILLED: 3 };
const round = (v, d) => v == null || isNaN(v) ? null : Number(Number(v).toFixed(d));
const round2 = v => round(v, 2);
