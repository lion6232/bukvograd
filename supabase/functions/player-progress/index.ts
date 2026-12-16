const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-telegram-init-data",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyTelegram(initData: string, botToken: string) {
  if (!initData || initData.length > 8192) return null;
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) return null;

  const pairs: string[] = [];
  for (const [key, value] of params.entries()) {
    if (key !== "hash") pairs.push(key + "=" + value);
  }
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const encoder = new TextEncoder();
  const secretKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode("WebAppData"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const secret = await crypto.subtle.sign(
    "HMAC",
    secretKey,
    encoder.encode(botToken),
  );
  const validationKey = await crypto.subtle.importKey(
    "raw",
    secret,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const calculated = hex(new Uint8Array(await crypto.subtle.sign(
    "HMAC",
    validationKey,
    encoder.encode(dataCheckString),
  )));
  if (calculated.length !== receivedHash.length) return null;

  let mismatch = 0;
  for (let i = 0; i < calculated.length; i++) {
    mismatch |= calculated.charCodeAt(i) ^ receivedHash.toLowerCase().charCodeAt(i);
  }
  if (mismatch !== 0) return null;

  const authDate = Number(params.get("auth_date"));
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || authDate > now + 30 || now - authDate > 86400) return null;

  let user: { id?: number | string; first_name?: string; last_name?: string; username?: string; start_param?: string } | null = null;
  try {
    user = JSON.parse(params.get("user") || "null");
  } catch {
    return null;
  }
  if (!user?.id || !/^\d+$/.test(String(user.id))) return null;
  const clean = (value: unknown, max: number) =>
    typeof value === "string" ? value.trim().slice(0, max) : "";
  return {
    id: String(user.id),
    first_name: clean(user.first_name, 64),
    last_name: clean(user.last_name, 64),
    username: clean(user.username, 32),
    start_param: typeof params.get("start_param") === "string" ? (params.get("start_param") || "").slice(0, 64) : "",
  };
}

async function processStartReferral(startParam: string, inviteeId: string, supabaseUrl: string, headers: Record<string, string>) {
  const match = /^ref_(\d{1,20})$/.exec(startParam || "");
  if (!match || match[1] === inviteeId) return;
  try {
    const rpcUrl = supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/process_player_referral";
    const result = await fetch(rpcUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ p_inviter: match[1], p_invitee: inviteeId }),
    });
    if (!result.ok) console.warn("Start referral processing deferred", result.status);
  } catch (error) {
    console.warn("Start referral processing failed", error);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (!["GET", "POST", "DELETE"].includes(req.method)) {
    return response({ error: "Method not allowed" }, 405);
  }

  try {
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    const secretKey = secretKeysRaw
      ? JSON.parse(secretKeysRaw)["default"]
      : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!botToken || !supabaseUrl || !secretKey) {
      console.error("Missing required server environment configuration");
      return response({ error: "Server configuration error" }, 500);
    }

    const initData = req.headers.get("x-telegram-init-data") || "";
    const telegramUser = await verifyTelegram(initData, botToken);
    if (!telegramUser) return response({ error: "Invalid or expired Telegram session" }, 401);
    const telegramUserId = telegramUser.id;

    const base = supabaseUrl.replace(/\/$/, "") + "/rest/v1/player_progress";
    const headers = {
      "apikey": secretKey,
      "Content-Type": "application/json",
    };
    const selectUrl = base + "?telegram_user_id=eq." + encodeURIComponent(telegramUserId) +
      "&select=state,schema_version,updated_at,preferred_language&limit=1";

    if (req.method === "GET") {
      const profileUpdate = await fetch(base + "?telegram_user_id=eq." + encodeURIComponent(telegramUserId), {
        method: "PATCH",
        headers: { ...headers, "Prefer": "return=minimal" },
        body: JSON.stringify({
          telegram_first_name: telegramUser.first_name || null,
          telegram_last_name: telegramUser.last_name || null,
          telegram_username: telegramUser.username || null,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!profileUpdate.ok) {
        console.warn("Telegram player profile update failed", profileUpdate.status);
      }
      await processStartReferral(telegramUser.start_param || "", telegramUserId, supabaseUrl, headers);
      const result = await fetch(selectUrl, { headers });
      if (!result.ok) {
        console.error("Progress read failed", result.status, await result.text());
        return response({ error: "Could not load progress" }, 500);
      }
      const rows = await result.json();
      const row = rows[0];
      const restoredState = row?.state && typeof row.state === "object" ? { ...row.state } : null;
      if (restoredState && ["ru", "uk", "en"].includes(row?.preferred_language)) {
        restoredState.lang = row.preferred_language;
      }
      return response({ state: restoredState, updated_at: row?.updated_at ?? null });
    }

    if (req.method === "DELETE") {
      const result = await fetch(base + "?telegram_user_id=eq." + encodeURIComponent(telegramUserId), {
        method: "DELETE",
        headers: { ...headers, "Prefer": "return=minimal" },
      });
      if (!result.ok) {
        console.error("Progress reset failed", result.status, await result.text());
        return response({ error: "Could not reset progress" }, 500);
      }
      return response({ ok: true });
    }

    const body = await req.json();
    if (!body || typeof body.state !== "object" || body.state === null || Array.isArray(body.state)) {
      return response({ error: "Invalid progress state" }, 400);
    }
    const stateJson = JSON.stringify(body.state);
    if (stateJson.length > 200000) return response({ error: "Progress is too large" }, 413);

    const rpcUrl = supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/save_player_progress";
    const result = await fetch(rpcUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        p_telegram_user_id: telegramUserId,
        p_state: body.state,
        p_first_name: telegramUser.first_name || null,
        p_last_name: telegramUser.last_name || null,
        p_username: telegramUser.username || null,
      }),
    });
    if (!result.ok) {
      console.error("Progress save failed", result.status, await result.text());
      return response({ error: "Could not save progress" }, 500);
    }
    const applied = await result.json();

    // Persist the verified Telegram profile independently of the progress RPC.
    // Older deployed save_player_progress definitions may not yet write profile columns.
    const profileResult = await fetch(base + "?telegram_user_id=eq." + encodeURIComponent(telegramUserId), {
      method: "PATCH",
      headers: { ...headers, "Prefer": "return=minimal" },
      body: JSON.stringify({
        telegram_first_name: telegramUser.first_name || null,
        telegram_last_name: telegramUser.last_name || null,
        telegram_username: telegramUser.username || null,
        ...(typeof body.state.lang === "string" && ["ru", "uk", "en"].includes(body.state.lang)
          ? { preferred_language: body.state.lang }
          : {}),
      }),
    });
    if (!profileResult.ok) {
      console.warn("Telegram profile persistence after progress save failed", profileResult.status, await profileResult.text());
    }

    await processStartReferral(telegramUser.start_param || "", telegramUserId, supabaseUrl, headers);
    return response({ ok: true, applied: applied === true, profile_saved: profileResult.ok });
  } catch (error) {
    console.error("Unexpected progress function error", error);
    return response({ error: "Internal server error" }, 500);
  }
});