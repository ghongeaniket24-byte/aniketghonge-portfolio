// POST /api/track — records one usage event for aniketghonge.com.
//
// Body (JSON): { "event": "view" | "click", "label": "<what was clicked>" }
//   - "view"  -> INCR pf:stats:views
//   - "click" -> INCR pf:stats:clicks + HINCRBY pf:stats:clicks_by_label <label> 1
//
// Counters live in the shared Upstash Redis (same store as the
// kalpana-memory-game, different key prefix `pf:`) via its REST API,
// configured with KV_REST_API_URL / KV_REST_API_TOKEN (production env vars
// on the aniketghonge-portfolio Vercel project). Without those env vars the
// endpoint answers 503 and the client silently ignores it — tracking is
// best-effort and can never break the page.

const STATS_VIEWS = "pf:stats:views";
const STATS_CLICKS = "pf:stats:clicks";
const STATS_BY_LABEL = "pf:stats:clicks_by_label";
const MAX_LABEL_LEN = 80;
const MAX_BODY_LEN = 4096;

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

function readBody(req) {
  return new Promise((resolve) => {
    // Vercel may already have parsed a JSON body for us.
    if (req.body && typeof req.body === "object") return resolve(req.body);
    if (typeof req.body === "string") {
      try {
        return resolve(JSON.parse(req.body));
      } catch {
        return resolve({});
      }
    }
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > MAX_BODY_LEN) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
    req.on("error", () => resolve({}));
  });
}

function cleanLabel(raw) {
  let s = String(raw || "").replace(/\s+/g, " ").trim();
  if (!s) s = "(unnamed)";
  if (s.length > MAX_LABEL_LEN) s = s.slice(0, MAX_LABEL_LEN);
  // Keep the label safe for use as a Redis hash field.
  s = s.replace(/[\x00-\x1f\x7f]/g, "");
  return s || "(unnamed)";
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "method not allowed" });
  }

  const cfg = kvConfig();
  if (!cfg) {
    return res.status(503).json({ ok: false, error: "tracking not configured" });
  }

  const body = await readBody(req);
  const event = String(body.event || "");

  try {
    if (event === "view") {
      await kvPipeline(cfg, [["INCR", STATS_VIEWS]]);
    } else if (event === "click") {
      const label = cleanLabel(body.label);
      await kvPipeline(cfg, [
        ["INCR", STATS_CLICKS],
        ["HINCRBY", STATS_BY_LABEL, label, 1],
      ]);
    } else {
      return res.status(400).json({ ok: false, error: "unknown event" });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error("track failed", e);
    return res.status(500).json({ ok: false, error: "could not record" });
  }
};
