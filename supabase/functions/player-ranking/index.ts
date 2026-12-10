const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-telegram-init-data",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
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

type TelegramUser = {
  id: string;
  first_name: string;
  last_name: string;
  username: string;
};

function clean(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function verifyTelegram(initData: string, botToken: string): Promise<TelegramUser | null> {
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
    "raw", encoder.encode("WebAppData"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const secret = await crypto.subtle.sign("HMAC", secretKey, encoder.encode(botToken));
  const validationKey = await crypto.subtle.importKey(
    "raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const calculated = hex(new Uint8Array(await crypto.subtle.sign(
    "HMAC", validationKey, encoder.encode(dataCheckString),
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

  let user: { id?: number | string; first_name?: string; last_name?: string; username?: string } | null;
  try {
    user = JSON.parse(params.get("user") || "null");
  } catch {
    return null;
  }
  if (!user?.id || !/^\d+$/.test(String(user.id))) return null;
  return {
    id: String(user.id),
    first_name: clean(user.first_name, 64),
    last_name: clean(user.last_name, 64),
    username: clean(user.username, 32),
  };
}

function countStars(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return 0;
  return Object.values(value as Record<string, unknown>).reduce((sum, item) => {
    const stars = Number(item);
    return sum + (Number.isFinite(stars) ? Math.max(0, Math.min(3, Math.floor(stars))) : 0);
  }, 0);
}

async function getTelegramProfile(id: string, botToken: string) {
  try {
    const result = await fetch("https://api.telegram.org/bot" + botToken + "/getChat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: id }),
    });
    if (!result.ok) return null;
    const payload = await result.json();
    if (!payload?.ok || !payload.result) return null;
    const firstName = clean(payload.result.first_name, 64);
    const lastName = clean(payload.result.last_name, 64);
    const username = clean(payload.result.username, 32);
    if (!firstName && !username) return null;
    return { first_name: firstName || null, last_name: lastName || null, username: username || null };
  } catch (error) {
    console.warn("Telegram profile lookup failed", error);
    return null;
  }
}

let rankingCache: { expiresAt: number; ranked: any[] } | null = null;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return response({ error: "Method not allowed" }, 405);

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
    const currentUser = await verifyTelegram(initData, botToken);
    if (!currentUser) return response({ error: "Invalid or expired Telegram session" }, 401);

    const requestedPage = Number(new URL(req.url).searchParams.get("page") || 0);
    const page = Number.isFinite(requestedPage) ? Math.max(0, Math.min(100000, Math.floor(requestedPage))) : 0;
    const nowMs = Date.now();
    let ranked: any[];

    if (rankingCache && rankingCache.expiresAt > nowMs) {
      ranked = rankingCache.ranked;
    } else {
      const base = supabaseUrl.replace(/\/$/, "") + "/rest/v1/player_progress";
      const headers = { apikey: secretKey, "Content-Type": "application/json" };
      const query = new URLSearchParams({
        select: "telegram_user_id,state,telegram_first_name,telegram_last_name,telegram_username,updated_at",
      });
      const rows: any[] = [];
      for (let offset = 0; ; offset += 1000) {
        const result = await fetch(base + "?" + query.toString(), {
          headers: { ...headers, "Range": offset + "-" + (offset + 999) },
        });
        if (!result.ok) {
          console.error("Player ranking read failed", result.status, await result.text());
          return response({ error: "Could not load player ranking" }, 500);
        }
        const pageRows = await result.json();
        if (!Array.isArray(pageRows)) {
          console.error("Player ranking returned an invalid page");
          return response({ error: "Could not load player ranking" }, 500);
        }
        rows.push(...pageRows);
        if (pageRows.length < 1000) break;
      }

      ranked = rows.map((row: any) => {
        const state = row.state && typeof row.state === "object" ? row.state : {};
        const stars = countStars(state.stars) + countStars(state.starsE);
        const coins = Number(state.coins);
        return {
          id: String(row.telegram_user_id),
          first_name: clean(row.telegram_first_name, 64),
          last_name: clean(row.telegram_last_name, 64),
          username: clean(row.telegram_username, 32),
          points: stars * 150 + (Number.isFinite(coins) ? Math.max(0, Math.floor(coins)) : 0),
          updated_at: row.updated_at || "",
        };
      }).sort((a: any, b: any) =>
        b.points - a.points || String(a.updated_at).localeCompare(String(b.updated_at))
      ).map((player: any, index: number) => ({ ...player, rank: index + 1 }));

      // Reuse the computed leaderboard briefly instead of rereading every player's save on each visit.
      rankingCache = { ranked, expiresAt: nowMs + 30_000 };
    }

    const own = ranked.find((player: any) => player.id === currentUser.id);
    // Telegram supplies the current player's profile in the signed initData; no per-player Bot API calls.
    const totalPlayers = ranked.length;
    const players = ranked.slice(page * 10, page * 10 + 10).map((player: any) => {
      const isMe = player.id === currentUser.id;
      const firstName = isMe ? currentUser.first_name || player.first_name : player.first_name;
      const lastName = isMe ? currentUser.last_name || player.last_name : player.last_name;
      const username = isMe ? currentUser.username || player.username : player.username;
      return {
        rank: player.rank,
        name: [firstName, lastName].filter(Boolean).join(" ") ||
          (username ? "@" + username : "Игрок"),
        username: username || null,
        points: player.points,
        is_me: isMe,
      };
    });
    const mine = own ? { rank: own.rank, points: own.points } : null;

    return response({ error: "Could not load player ranking" }, 500);
      }
      const page = await result.json();
      if (!Array.isArray(page)) {
        console.error("Player ranking returned an invalid page");
        return response({ error: "Could not load player ranking" }, 500);
      }
      rows.push(...page);
      if (page.length < 1000) break;
    }
    const candidates = rows.map((row: any) => {
      const state = row.state && typeof row.state === "object" ? row.state : {};
      const stars = countStars(state.stars) + countStars(state.starsE);
      const coins = Number(state.coins);
      return {
        id: String(row.telegram_user_id),
        first_name: clean(row.telegram_first_name, 64),
        last_name: clean(row.telegram_last_name, 64),
        username: clean(row.telegram_username, 32),
        points: stars * 150 + (Number.isFinite(coins) ? Math.max(0, Math.floor(coins)) : 0),
        updated_at: row.updated_at || "",
      };
    });

    const missingProfiles = candidates.filter((player: any) =>
      !player.first_name && !player.username && player.id !== currentUser.id
    );
    for (let offset = 0; offset < missingProfiles.length; offset += 8) {
      await Promise.all(missingProfiles.slice(offset, offset + 8).map(async (player: any) => {
        const profile = await getTelegramProfile(player.id, botToken);
        if (!profile) return;
        Object.assign(player, profile);
        const update = await fetch(base + "?telegram_user_id=eq." + encodeURIComponent(player.id), {
          method: "PATCH",
          headers: { ...headers, Prefer: "return=minimal" },
          body: JSON.stringify({
            telegram_first_name: profile.first_name,
            telegram_last_name: profile.last_name,
            telegram_username: profile.username,
          }),
        });
        if (!update.ok) console.warn("Could not cache Telegram player profile", update.status);
      }));
    }

    const own = candidates.find((player: any) => player.id === currentUser.id);
    if (own) {
      Object.assign(own, {
        first_name: currentUser.first_name || own.first_name,
        last_name: currentUser.last_name || own.last_name,
        username: currentUser.username || own.username,
      });
      const update = await fetch(base + "?telegram_user_id=eq." + encodeURIComponent(currentUser.id), {
        method: "PATCH",
        headers: { ...headers, Prefer: "return=minimal" },
        body: JSON.stringify({
          telegram_first_name: own.first_name || null,
          telegram_last_name: own.last_name || null,
          telegram_username: own.username || null,
        }),
      });
      if (!update.ok) console.warn("Could not refresh current Telegram profile", update.status);
    }

    const ranked = candidates
      .sort((a: any, b: any) => b.points - a.points ||
        String(a.updated_at).localeCompare(String(b.updated_at)))
      .map((player: any, index: number) => ({
        rank: index + 1,
        name: [player.first_name, player.last_name].filter(Boolean).join(" ") ||
          (player.username ? "@" + player.username : "Игрок"),
        username: player.username || null,
        points: player.points,
        is_me: player.id === currentUser.id,
      }));

    const mine = ranked.find((player: any) => player.is_me) || null;
    const players = ranked.slice(0, 50);
    if (mine && !players.some((player: any) => player.is_me)) players.push(mine);

    return response({
      players,
      my_rank: mine?.rank ?? null,
      my_points: mine?.points ?? 0,
      total_players: totalPlayers,
      page,
      page_size: 10,
    });
  } catch (error) {
    console.error("Unexpected player ranking error", error);
    return response({ error: "Internal server error" }, 500);
  }
});