// FinTel EA – servizio della dashboard (Cloudflare Workers, piano gratuito).
// POST /api/report  (intestazione X-Key = chiave di scrittura): l'EA invia il report, salvato in KV.
// GET  /api/report  (intestazione X-Key = chiave di lettura): la dashboard legge l'ultimo report.
// GET  /            la dashboard.
import html from "./index.html";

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
        const r = await env.REPORTS.get("report");
        return new Response(r || "{}", { headers: { ...SEC, "Content-Type": "application/json; charset=utf-8" } });
      }
      return new Response("metodo non consentito", { status: 405, headers: SEC });
    }
    if (url.pathname === "/" || url.pathname === "/index.html")
      return new Response(html, { headers: { ...SEC, "Content-Type": "text/html; charset=utf-8" } });
    return new Response("non trovato", { status: 404, headers: SEC });
  },
};
