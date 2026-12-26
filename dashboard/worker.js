// FinTel – servizio su Cloudflare Workers (piano gratuito).
// - Dashboard:        GET /            GET /api/report (X-Key = chiave di lettura)
// - EA MT5 (vecchio): POST /api/report (X-Key = chiave di scrittura)
// - Motore cTrader:   gira da solo ogni 5 minuti (cron); configurazione su /setup (chiave di scrittura)
import html from "./index.html";
import setupHtml from "./setup.html";
import { tick, getJ, putJ, exchangeCode, listAccounts, telegram, VERSION } from "./motore.js";

const MAX_BYTES = 5 * 1024 * 1024;

function same(a, b) {   // confronto a tempo costante delle chiavi
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const SEC = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Cache-Control": "no-store",
};
const json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...SEC, "Content-Type": "application/json; charset=utf-8" } });
const page = h => new Response(h, { headers: { ...SEC, "Content-Type": "text/html; charset=utf-8" } });
const redirectUri = url => `${url.origin}/oauth/callback`;
function rnd(n = 16) { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, "0")).join(""); }

async function setupApi(request, env, url) {
  if (!same(request.headers.get("X-Key") || "", env.WRITE_KEY)) return json({ error: "chiave di configurazione non valida" }, 403);
  const path = url.pathname.slice("/api/setup".length) || "/";
  const cfg = await getJ(env, "cfg", {});
  const body = request.method === "POST" ? await request.json().catch(() => ({})) : {};

  if (path === "/" && request.method === "GET") {
    const acct = await getJ(env, "ct:acct"), tok = await getJ(env, "ct:tok"), accts = await getJ(env, "ct:accts", []), st = await getJ(env, "st", {}), rep = await getJ(env, "rep", {});
    return json({
      version: VERSION, clientId: cfg.clientId ? cfg.clientId.slice(0, 6) + "…" : "", hasSecret: !!cfg.clientSecret,
      telegram: { token: !!cfg.tgToken, chat: !!cfg.tgChat }, authorized: !!tok, tokenExp: tok ? tok.exp : 0,
      account: acct, accounts: accts, enabled: cfg.enabled !== false, allowLive: !!cfg.allowLive,
      redirectUri: redirectUri(url), lastOk: rep.account && !rep.error ? rep.ts : 0, lastErr: st.lastErr || "",
    });
  }
  if (path === "/save" && request.method === "POST") {
    for (const k of ["clientId", "clientSecret", "tgToken"]) if (typeof body[k] === "string" && body[k].trim()) cfg[k] = body[k].trim().slice(0, 300);
    if (body.tgToken) delete cfg.tgChat;
    await putJ(env, "cfg", cfg);
    return json({ ok: true });
  }
  if (path === "/auth-url" && request.method === "POST") {
    if (!cfg.clientId || !cfg.clientSecret) return json({ error: "inserisci prima Client ID e Secret" }, 400);
    const state = rnd(), scope = body.scope === "accounts" ? "accounts" : "trading";
    await env.REPORTS.put("oauth:" + state, scope, { expirationTtl: 1800 });
    await env.REPORTS.put("oauth:pending", "1", { expirationTtl: 1800 });
    const u = new URL("https://openapi.ctrader.com/apps/auth");
    u.search = new URLSearchParams({ client_id: cfg.clientId, redirect_uri: redirectUri(url), scope, state });
    return json({ url: u.toString() });
  }
  if (path === "/account" && request.method === "POST") {
    const accts = await getJ(env, "ct:accts", []);
    const a = accts.find(x => String(x.id) === String(body.id));
    if (!a) return json({ error: "conto non trovato" }, 400);
    await putJ(env, "ct:acct", a);
    const st = await getJ(env, "st", {}); delete st.sym; delete st.histTs; delete st.lastBar; delete st.dayKey; delete st.weekKey; await putJ(env, "st", st);
    await env.REPORTS.delete("deals"); await env.REPORTS.delete("eq");
    return json({ ok: true, account: a });
  }
  if (path === "/telegram-link" && request.method === "POST") {
    if (!cfg.tgToken) return json({ error: "inserisci prima il token del bot" }, 400);
    const r = await fetch(`https://api.telegram.org/bot${cfg.tgToken}/getUpdates?limit=20`).then(x => x.json()).catch(() => null);
    if (!r || !r.ok) return json({ error: "token del bot non valido" }, 400);
    const msgs = (r.result || []).map(u => u.message || u.edited_message).filter(m => m && m.chat && m.chat.type === "private");
    const m = msgs[msgs.length - 1];
    if (!m) {
      const me = await fetch(`https://api.telegram.org/bot${cfg.tgToken}/getMe`).then(x => x.json()).catch(() => null);
      const wh = await fetch(`https://api.telegram.org/bot${cfg.tgToken}/getWebhookInfo`).then(x => x.json()).catch(() => null);
      const bot = me && me.result ? "@" + me.result.username : "il tuo bot";
      return json({ error: `nessun messaggio trovato per ${bot}: apri proprio quel bot su Telegram, scrivi /start e riprova`, bot, updates: (r.result || []).length, webhook: !!(wh && wh.result && wh.result.url) }, 400);
    }
    cfg.tgChat = m.chat.id;
    await putJ(env, "cfg", cfg);
    await telegram(cfg, "collegamento riuscito. Da ora ricevi qui le notifiche delle operazioni.");
    return json({ ok: true, name: m.chat.first_name || "" });
  }
  if (path === "/telegram-test" && request.method === "POST") return json({ ok: await telegram(cfg, "messaggio di prova dalla pagina di configurazione.") });
  if (path === "/options" && request.method === "POST") {
    if (typeof body.enabled === "boolean") cfg.enabled = body.enabled;
    if (typeof body.allowLive === "boolean") cfg.allowLive = body.allowLive;
    await putJ(env, "cfg", cfg);
    return json({ ok: true, enabled: cfg.enabled !== false, allowLive: !!cfg.allowLive });
  }
  if (path === "/run" && request.method === "POST") return json(await tick(env));
  return json({ error: "non trovato" }, 404);
}

async function oauthCallback(env, url) {
  const code = url.searchParams.get("code"), state = url.searchParams.get("state");
  const back = (msg, ok) => new Response(null, { status: 302, headers: { ...SEC, Location: `${url.origin}/setup?${ok ? "ok" : "err"}=${encodeURIComponent(msg)}` } });
  if (!code) return back(url.searchParams.get("error_description") || url.searchParams.get("error") || "autorizzazione annullata", false);
  // protezione: deve esserci una richiesta partita dalla pagina di configurazione negli ultimi 30 minuti
  const okState = state ? await env.REPORTS.get("oauth:" + state) : await env.REPORTS.get("oauth:pending");
  if (!okState) return back("richiesta scaduta: premi di nuovo «Autorizza cTrader»", false);
  await env.REPORTS.delete("oauth:pending"); if (state) await env.REPORTS.delete("oauth:" + state);
  const cfg = await getJ(env, "cfg", {});
  try {
    const tok = await exchangeCode(cfg, code, redirectUri(url));
    tok.scope = okState === "accounts" ? "accounts" : "trading";
    await putJ(env, "ct:tok", tok);
    const accts = await listAccounts(cfg, tok.access);
    await putJ(env, "ct:accts", accts);
    const cur = await getJ(env, "ct:acct");
    if (!cur || !accts.some(a => a.id === cur.id)) {
      const demo = accts.find(a => !a.isLive);
      if (demo) await putJ(env, "ct:acct", demo); else await env.REPORTS.delete("ct:acct");
    }
    return back(`autorizzazione${tok.scope === "accounts" ? " in sola lettura" : ""} riuscita: ${accts.length} ${accts.length === 1 ? "conto trovato" : "conti trovati"}`, true);
  } catch (e) { return back("autorizzazione non riuscita: " + e.message, false); }
}

// report per la dashboard: quello del motore cTrader se è collegato, altrimenti l'ultimo inviato dall'EA MT5
async function report(env) {
  const rep = await env.REPORTS.get("rep");
  if (rep && rep.includes('"account"')) {
    const deals = (await env.REPORTS.get("deals")) || "[]", eq = (await env.REPORTS.get("eq")) || "[]";
    return rep.slice(0, -1) + `,"deals":${deals},"equity":${eq}}`;
  }
  return (await env.REPORTS.get("report")) || "{}";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/report") {
      const key = request.headers.get("X-Key") || "";
      if (request.method === "POST") {
        if (!same(key, env.WRITE_KEY)) return new Response("chiave non valida", { status: 403, headers: SEC });
        const body = await request.text();
        if (body.length > MAX_BYTES) return new Response("report troppo grande", { status: 413, headers: SEC });
        try { const j = JSON.parse(body); if (!j.account) throw new Error("manca account"); }
        catch (e) { return new Response("report non valido: " + e.message, { status: 400, headers: SEC }); }
        await env.REPORTS.put("report", body);
        return new Response("ok", { headers: SEC });
      }
      if (request.method === "GET") {
        if (!same(key, env.READ_KEY)) return new Response("chiave non valida", { status: 403, headers: SEC });
        return new Response(await report(env), { headers: { ...SEC, "Content-Type": "application/json; charset=utf-8" } });
      }
      return new Response("metodo non consentito", { status: 405, headers: SEC });
    }
    if (url.pathname.startsWith("/api/setup")) return setupApi(request, env, url);
    if (url.pathname === "/oauth/callback") return oauthCallback(env, url);
    if (url.pathname === "/setup") return page(setupHtml);
    if (url.pathname === "/" || url.pathname === "/index.html") return page(html);
    return new Response("non trovato", { status: 404, headers: SEC });
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(tick(env));
  },
};
