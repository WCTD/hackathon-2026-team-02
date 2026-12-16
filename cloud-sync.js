(function () {
  const SUPABASE_URL = "https://toejojfqqfzrtxooducd.supabase.co";
  const SUPABASE_KEY = "sb_publishable_aa3PRAN1hgipfxHW75a0wQ_I-_q-GZu";
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const isAppKey = (k) => k && !k.startsWith("sb-") && k !== "ecoPortionGuest";
  let isRestoring = false;
  let syncTimer = null;

  function getAppSnapshot() {
    const out = {};
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (isAppKey(k)) out[k] = localStorage.getItem(k);
    }
    return out;
  }

  function clearAppData() {
    isRestoring = true;
    try {
      Object.keys(localStorage).filter(isAppKey).forEach((k) => localStorage.removeItem(k));
    } finally {
      isRestoring = false;
    }
  }

  async function pullForUser(userId) {
    const { data: row, error } = await sb
      .from("user_data")
      .select("data")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      console.error("Cloud load error:", error);
      return;
    }

    clearAppData();
    if (row && row.data) {
      isRestoring = true;
      try {
        Object.entries(row.data).forEach(([k, v]) => {
          if (isAppKey(k) && typeof v === "string") localStorage.setItem(k, v);
        });
      } finally {
        isRestoring = false;
      }
    }
  }

  async function pushNow() {
    if (localStorage.getItem("ecoPortionGuest") === "1") return;
    const { data } = await sb.auth.getSession();
    const user = data && data.session && data.session.user;
    if (!user) return;

    const { error } = await sb.from("user_data").upsert({
      user_id: user.id,
      data: getAppSnapshot(),
      updated_at: new Date().toISOString()
    });
    if (error) console.error("Cloud save error:", error);
  }

  function scheduleSync() {
    if (isRestoring || localStorage.getItem("ecoPortionGuest") === "1") return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushNow, 250);
  }

  // Automatically sync whenever your app saves or removes data
  const origSet = Storage.prototype.setItem;
  const origRemove = Storage.prototype.removeItem;
  Storage.prototype.setItem = function (k, v) {
    origSet.call(this, k, v);
    if (this === localStorage && isAppKey(k)) scheduleSync();
  };
  Storage.prototype.removeItem = function (k) {
    origRemove.call(this, k);
    if (this === localStorage && isAppKey(k)) scheduleSync();
  };

  window.EcoCloud = { sb, clearAppData, pullForUser, pushNow };
})();