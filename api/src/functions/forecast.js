const { app } = require("@azure/functions");

const SYSTEM_PROMPT = `You forecast how many students will take a given school-lunch meal on a given day.
You are given JSON with "expectedStudents" (max lunches that day) and "items".
Each item has: mealName, date, weekday (the day being forecast), pastDemand (recent servings used, oldest to newest),
and loggedHistory (past records of this meal: date, weekday, prepared, leftover, served = prepared - leftover).

Rules:
- Base the forecast on "served" from loggedHistory. Give more weight to recent records and to records on the same weekday as the target day.
- If records are few (under 3), stay close to their average and use "Low" confidence.
- predictedDemand is a whole number of servings students will take, never more than expectedStudents.
- Do not add a safety buffer; the website adds that.
- reasoning is ONE short plain sentence a cafeteria manager would understand.

Respond with ONLY JSON, no markdown, in exactly this shape and in the same order as the input items:
{"items":[{"predictedDemand":0,"confidence":"Low|Medium|High","reasoning":"..."}]}`;

function toInt(value, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

app.http("forecast", {
  route: "forecast",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: async (request) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return { status: 500, jsonBody: { error: "Server is missing GEMINI_API_KEY" } };
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const expectedStudents = toInt(body.expectedStudents, 0);
    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 15) : [];
    if (expectedStudents < 1 || rawItems.length === 0) {
      return { status: 400, jsonBody: { error: "Invalid request" } };
    }

    const items = rawItems.map((item) => ({
      mealName: String(item.mealName || "").slice(0, 80),
      date: String(item.date || body.date || "").slice(0, 10),
      weekday: String(item.weekday || body.weekday || "").slice(0, 10),
      pastDemand: (Array.isArray(item.pastDemand) ? item.pastDemand : []).slice(0, 7).map((v) => toInt(v, 0)),
      loggedHistory: (Array.isArray(item.loggedHistory) ? item.loggedHistory : []).slice(-14).map((h) => ({
        date: String(h.date || "").slice(0, 10),
        weekday: String(h.weekday || "").slice(0, 10),
        prepared: toInt(h.prepared, 0),
        leftover: toInt(h.leftover, 0),
        served: toInt(h.served, 0)
      }))
    }));

    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

    try {
      const apiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: "user", parts: [{ text: JSON.stringify({ expectedStudents, items }) }] }],
            generationConfig: { temperature: 0.2, responseMimeType: "application/json" }
          })
        }
      );

      if (!apiResponse.ok) {
        return { status: 502, jsonBody: { error: "AI service error", status: apiResponse.status } };
      }

      const data = await apiResponse.json();
      const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
      const text = parts.map((p) => p.text || "").join("");
      const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));

      const results = items.map((input, i) => {
        const out = (parsed.items && parsed.items[i]) || {};
        const predicted = Number.isFinite(Number(out.predictedDemand))
          ? Math.min(expectedStudents, toInt(out.predictedDemand, 0))
          : null;
        return {
          mealName: input.mealName,
          predictedDemand: predicted,
          recommendedPrepared: predicted,
          confidence: ["Low", "Medium", "High"].includes(out.confidence) ? out.confidence : "Low",
          reasoning: String(out.reasoning || "").slice(0, 300)
        };
      });

      return { status: 200, jsonBody: { items: results } };
    } catch {
      return { status: 502, jsonBody: { error: "Could not get a forecast" } };
    }
  }
});