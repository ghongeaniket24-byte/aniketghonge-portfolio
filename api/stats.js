// GET /api/stats — public usage totals for aniketghonge.com.
//
// Returns { ok: true, views, clicks, topClicks: [{ label, count }, ...] }.
// Counters live in the shared Upstash Redis (same store as the
// kalpana-memory-game, key prefix `pf:`) via its REST API, configured with
// KV_REST_API_URL / KV_REST_API_TOKEN (production env vars on the
// aniketghonge-portfolio Vercel project). Counters start at 0 when first
// deployed; visits before this endpoint existed are not counted
// retroactively.

const STATS_VIEWS = "pf:stats:views";
const STATS_CLICKS = "pf:stats:clicks";
const STATS_BY_LABEL = "pf:stats:clicks_by_label";
const TOP_LABELS = 10;

function kvConfig() {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

async function kvPipeline(cfg, commands) {
  const res = await fetch(cfg.url + "/pipeline", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + cfg.token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error("KV pipeline HTTP " + res.status);
  const data = await res.json();
  if (data && data.error) throw new Error("KV error: " + data.error);
  // Upstash pipeline returns [{result: ...}, ...] — unwrap to raw values.
  if (!Array.isArray(data)) throw new Error("KV pipeline unexpected response");
  return data.map((d) => d.result);
}

function toNum(v) {
  if (typeof v === "number") return v;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function parseHash(raw) {
  const out = [];
  if (Array.isArray(raw)) {
    for (let i = 0; i + 1 < raw.length; i += 2) {
      out.push({ label: String(raw[i]), count: toNum(raw[i + 1]) });
    }
  } else if (raw && typeof raw === "object") {
    for (const [label, count] of Object.entries(raw)) {
      out.push({ label, count: toNum(count) });
    }
  }
  return out;
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "method not allowed" });
  }

  const cfg = kvConfig();
  if (!cfg) {
    return res
      .status(503)
      .json({ ok: false, views: 0, clicks: 0, topClicks: [], error: "tracking not configured" });
  }

  try {
    const [views, clicks, byLabel] = await kvPipeline(cfg, [
      ["GET", STATS_VIEWS],
      ["GET", STATS_CLICKS],
      ["HGETALL", STATS_BY_LABEL],
    ]);
    const topClicks = parseHash(byLabel)
      .sort((a, b) => b.count - a.count)
      .slice(0, TOP_LABELS);
    return res.status(200).json({
      ok: true,
      views: toNum(views),
      clicks: toNum(clicks),
      topClicks,
    });
  } catch (e) {
    console.error("stats GET failed", e);
    return res
      .status(500)
      .json({ ok: false, views: 0, clicks: 0, topClicks: [], error: "could not read stats" });
  }
};
