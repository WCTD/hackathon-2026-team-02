
function toInt(value, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST" });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Server is missing ANTHROPIC_API_KEY" });
  }

  const body = req.body || {};
  const expectedStudents = toInt(body.expectedStudents, 0);
  const items = Array.isArray(body.items) ? body.items.slice(0, 15) : [];
  if (expectedStudents < 1 || items.length === 0) {
    return res.status(400).json({ error: "Invalid request" });
  }

  const cleanItems = items.map((item) => ({
    mealName: String(item.mealName || "").slice(0, 80),
    pastDemand: (Array.isArray(item.pastDemand) ? item.pastDemand : [])
      .slice(0, 7)
      .map((v) => toInt(v, 0)),
    loggedHistory: (Array.isArray(item.loggedHistory) ? item.loggedHistory : [])
      .slice(-14)
      .map((h) => ({
        date: String(h.date || "").slice(0, 10),
        weekday: String(h.weekday || "").slice(0, 10),
        prepared: toInt(h.prepared, 0),
        leftover: toInt(h.leftover, 0),
        served: toInt(h.served, 0)
      }))
  }));

  const userPayload = {
    date: String(body.date || "").slice(0, 10),
    weekday: String(body.weekday || "").slice(0, 10),
    expectedStudents,
    items: cleanItems
  };

  try {
    const apiResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.CLAUDE_MODEL || "claude-sonnet-5-5",
        max_tokens: 1500,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: JSON.stringify(userPayload) }]
      })
    });

    if (!apiResponse.ok) {
      return res.status(502).json({ error: "AI service error" });
    }

    const data = await apiResponse.json();
    const text = (data.content || []).map((b) => b.text || "").join("");
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    const parsed = JSON.parse(text.slice(start, end + 1));

    const results = cleanItems.map((input, i) => {
      const out = (parsed.items && parsed.items[i]) || {};
      const predicted = Math.min(expectedStudents, toInt(out.predictedDemand, 0));
      const recommended = Math.min(expectedStudents, toInt(out.recommendedPrepared, predicted));
      const confidence = ["Low", "Medium", "High"].includes(out.confidence) ? out.confidence : "Low";
      return {
        mealName: input.mealName,
        predictedDemand: predicted,
        recommendedPrepared: recommended,
        confidence,
        reasoning: String(out.reasoning || "").slice(0, 400)
      };
    });

    return res.status(200).json({ items: results });
  } catch (err) {
    return res.status(502).json({ error: "Could not get a forecast" });
  }
}