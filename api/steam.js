// api/steam.js — безкоштовний проксі для Vercel (без CORS + кеш 5 хв)
// Покладіть цей файл у репозиторій GitHub за шляхом: api/steam.js

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const { type, query = "", hashName = "", currency = "1" } = req.query || {};
  const safeCurrency = /^\d+$/.test(String(currency)) ? String(currency) : "1";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    if (type === "search") {
      if (!String(query).trim()) {
        return res.status(400).json({ success: false, error: "Missing query" });
      }
      const target =
        "https://steamcommunity.com/market/search/render/?appid=730&norender=1&count=20&query=" +
        encodeURIComponent(String(query));
      const r = await fetch(target, {
        signal: controller.signal,
        headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" }
      });
      const text = await r.text();
      res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.status(r.status).send(text);
    }

    if (type === "price") {
      if (!String(hashName).trim()) {
        return res.status(400).json({ success: false, error: "Missing hashName" });
      }
      const target =
        "https://steamcommunity.com/market/priceoverview/?appid=730&currency=" +
        safeCurrency +
        "&market_hash_name=" +
        encodeURIComponent(String(hashName));
      const r = await fetch(target, {
        signal: controller.signal,
        headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" }
      });
      const text = await r.text();
      res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.status(r.status).send(text);
    }

    if (type === "history") {
      if (!String(hashName).trim()) {
        return res.status(400).json({ success: false, error: "Missing hashName" });
      }
      const target =
        "https://steamcommunity.com/market/listings/730/" +
        encodeURIComponent(String(hashName));
      const r = await fetch(target, {
        signal: controller.signal,
        headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" }
      });
      const html = await r.text();
      const m = html.match(/var\s+line1\s*=\s*(\[\[[\s\S]*?\]\])\s*;/);
      res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=1200");
      return res.status(r.status === 200 ? 200 : r.status).json({
        success: !!m,
        prices: m ? JSON.parse(m[1]) : []
      });
    }

    return res.status(200).json({ ok: true, service: "cs2-steam-proxy" });
  } catch (err) {
    const isTimeout = err && err.name === "AbortError";
    return res.status(isTimeout ? 504 : 502).json({
      success: false,
      error: isTimeout ? "Steam timeout" : String((err && err.message) || err)
    });
  } finally {
    clearTimeout(timer);
  }
};
