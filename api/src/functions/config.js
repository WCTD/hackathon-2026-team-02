const { app } = require("@azure/functions");

app.http("config", {
  route: "config",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: async () => {
    const url = process.env.SUPABASE_URL;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!url || !publishableKey) {
      return { status: 500, jsonBody: { error: "Missing Supabase config" } };
    }

    return { status: 200, jsonBody: { url, publishableKey } };
  }
});