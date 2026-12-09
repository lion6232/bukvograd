const ADSGRAM_REWARD_KEY_SHA256 = "d90ade83cd2969718514666a7ff173c78c7e72e2ced59d83cc6738bf68d1eda9";
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://bukvograd.empmai.workers.dev",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-telegram-init-data",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
function hex(bytes: Uint8Array) { return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""); }
async function verifyTelegram(initData: string, botToken: string) {
  if (!initData || initData.length > 8192) return null;
  const params = new URLSearchParams(initData), receivedHash = params.get("hash");
  if ([...params.keys()].length !== new Set(params.keys()).size) return null;
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) return null;
  const pairs: string[] = [];
  for (const [key, value] of params.entries()) if (key !== "hash") pairs.push(key + "=" + value);
  pairs.sort();
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode("WebAppData"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const secret = await crypto.subtle.sign("HMAC", key, encoder.encode(botToken));
  const validationKey = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const calculated = hex(new Uint8Array(await crypto.subtle.sign("HMAC", validationKey, encoder.encode(pairs.join("\n")))));
  if (calculated.length !== receivedHash.length) return null;
  let mismatch = 0;
  for (let i = 0; i < calculated.length; i++) mismatch |= calculated.charCodeAt(i) ^ receivedHash.toLowerCase().charCodeAt(i);
  if (mismatch !== 0) return null;
  const authDate = Number(params.get("auth_date")), now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || authDate > now + 30 || now - authDate > 86400) return null;
  try {
    const user = JSON.parse(params.get("user") || "null");
    return user?.id && /^\d+$/.test(String(user.id)) ? String(user.id) : null;
  } catch { return null; }
}
function dbHeaders(key: string) { return { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" }; }
async function dbFetch(url: string, key: string, init: RequestInit = {}) {
  return await fetch(url, { ...init, headers: { ...dbHeaders(key), ...(init.headers || {}) } });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method === "GET") {
    const callbackUrl = new URL(req.url);
    const userId = callbackUrl.searchParams.get("userid") || "";
    const callbackKey = callbackUrl.searchParams.get("key") || "";
    if (!/^\d{1,20}$/.test(userId) || !callbackKey || callbackKey.length > 256) {
      return json({ error: "Invalid reward callback" }, 400);
    }
    try {
      const numericId = BigInt(userId);
      if (numericId <= 0n || numericId > 9223372036854775807n) return json({ error: "Invalid user id" }, 400);
    } catch {
      return json({ error: "Invalid user id" }, 400);
    }
    const keyDigest = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(callbackKey))));
    if (keyDigest !== ADSGRAM_REWARD_KEY_SHA256) return json({ error: "Unauthorized reward callback" }, 403);
    try {
      const token = Deno.env.get("SUPABASE_SECRET_KEYS");
      const secretKey = token ? JSON.parse(token)["default"] : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      if (!secretKey || !supabaseUrl) return json({ error: "Server configuration error" }, 500);
      const result = await dbFetch(supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/record_daily_chest_ad_view", secretKey, {
        method: "POST",
        body: JSON.stringify({ p_telegram_user_id: userId })
      });
      if (!result.ok) {
        console.error("AdsGram reward callback database update failed", result.status);
        return json({ error: "Could not record reward" }, 500);
      }
      return json(await result.json());
    } catch (error) {
      console.error("AdsGram reward callback failed", error);
      return json({ error: "Could not record reward" }, 500);
    }
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const keysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    const secretKey = keysRaw ? JSON.parse(keysRaw)["default"] : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!token || !supabaseUrl || !secretKey) return json({ error: "Server configuration error" }, 500);
    const telegramUserId = await verifyTelegram(req.headers.get("x-telegram-init-data") || "", token);
    if (!telegramUserId) return json({ error: "Invalid or expired Telegram session" }, 401);
    const body = await req.json().catch(() => ({}));
    const base = supabaseUrl.endsWith("/") ? supabaseUrl.slice(0, -1) : supabaseUrl;
    if (body.action === "status") {
      const [chestRes, vipRes] = await Promise.all([
        dbFetch(base + "/rest/v1/daily_chest_claims?telegram_user_id=eq." + encodeURIComponent(telegramUserId) + "&select=claim_day,ad_views,claimed_at&limit=1", secretKey),
        dbFetch(base + "/rest/v1/vip_entitlements?telegram_user_id=eq." + encodeURIComponent(telegramUserId) + "&select=vip_until&limit=1", secretKey)
      ]);
      if (!chestRes.ok || !vipRes.ok) throw new Error("Could not read chest status");
      const chestRows = await chestRes.json(), vipRows = await vipRes.json();
      const today = new Date().toISOString().slice(0, 10);
      const row = chestRows[0] && chestRows[0].claim_day === today ? chestRows[0] : null;
      const vipUntil = vipRows[0]?.vip_until || null;
      const vip = !!vipUntil && Date.parse(vipUntil) > Date.now();
      return json({ day: today, ad_views: vip ? 0 : Number(row?.ad_views || 0), claimed: !!row?.claimed_at, vip, vip_until: vipUntil });
    }
    if (body.action === "ad_view") {
      return json({ error: "Server-side ad verification is not available for this placement" }, 403);
    }
    if (body.action === "claim") {
      const result = await dbFetch(base + "/rest/v1/rpc/claim_daily_chest", secretKey, {
        method: "POST", body: JSON.stringify({ p_telegram_user_id: telegramUserId })
      });
      if (!result.ok) throw new Error("Could not claim daily chest");
      return json(await result.json());
    }
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("Daily chest error", error);
    return json({ error: "Не удалось обработать ежедневный сундук. Попробуйте позже." }, 500);
  }
});