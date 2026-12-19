(function () {
  const isAppKey = (k) => k && !k.startsWith("sb-") && k !== "ecoPortionGuest";
  let isRestoring = false;
  let syncTimer = null;
  let sb = null;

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
    await ready;
    if (!sb) return;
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
    await ready;
    if (!sb || localStorage.getItem("ecoPortionGuest") === "1") return;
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

  const ready = (async () => {
    try {
      const res = await fetch("/api/config");
      if (!res.ok) return null;
      const cfg = await res.json();
      if (!cfg.url || !cfg.publishableKey || !window.supabase) return null;
      sb = window.supabase.createClient(cfg.url, cfg.publishableKey);
      return sb;
    } catch (err) {
      console.error("Config load error:", err);
      return null;
    }
  })();

  window.EcoCloud = {
    get sb() { return sb; },
    ready,
    clearAppData,
    pullForUser,
    pushNow
  };
})();