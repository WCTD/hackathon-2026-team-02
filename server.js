// server.js: run the EcoPortion demo locally.  Start it with:  node server.js
// Open http://localhost:3000  (needs Node 18 or newer, no npm install)

const http = require("http");
const fs = require("fs");
const path = require("path");

// Load GEMINI_API_KEY from a local .env file (never commit this file)
try {
  fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  });
} catch {}

let forecastHandler = null;
try {
  forecastHandler = require("./api/forecast.js");
} catch {}
const TYPES = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png",
  ".svg": "image/svg+xml", ".ico": "image/x-icon", ".json": "application/json", ".jpg": "image/jpeg"
};

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/api/config") {
    res.setHeader("Content-Type", "application/json");
    const supabaseUrl = process.env.SUPABASE_URL;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !publishableKey) {
      res.statusCode = 500;
      return res.end(JSON.stringify({ error: "Missing Supabase config" }));
    }
    res.statusCode = 200;
    return res.end(JSON.stringify({ url: supabaseUrl, publishableKey }));
  }

  if (url.pathname === "/api/forecast") {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", async () => {
      res.setHeader("Content-Type", "application/json");
      if (typeof forecastHandler === "function") {
        let parsedBody = {};
        try { parsedBody = raw ? JSON.parse(raw) : {}; } catch { parsedBody = {}; }
        req.body = parsedBody;
        res.status = (code) => { res.statusCode = code; return res; };
        res.json = (obj) => { res.end(JSON.stringify(obj)); };
        return forecastHandler(req, res);
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.statusCode = 500;
        return res.end(JSON.stringify({ error: "Server is missing GEMINI_API_KEY" }));
      }

      let body = {};
      try { body = raw ? JSON.parse(raw) : {}; } catch { body = {}; }
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

      try {
        const apiResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: JSON.stringify(body) }] }]
            })
          }
        );
        const data = await apiResponse.json().catch(() => ({}));
        res.statusCode = apiResponse.ok ? 200 : 502;
        return res.end(JSON.stringify(data));
      } catch {
        res.statusCode = 502;
        return res.end(JSON.stringify({ error: "Could not get a forecast" }));
      }
    });
    return;
  }

  const name = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const file = path.join(__dirname, name);
  if (!file.startsWith(__dirname) || name.startsWith("/api") || name.includes(".env")) {
    res.statusCode = 403;
    return res.end("Forbidden");
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.statusCode = 404; return res.end("Not found"); }
    res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream");
    res.end(data);
  });
}).listen(3000, () => console.log("EcoPortion running at http://localhost:3000"));
