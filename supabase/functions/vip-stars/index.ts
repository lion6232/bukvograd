const corsHeaders = {
  "Access-Control-Allow-Origin": "https://bukvograd.empmai.workers.dev",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-telegram-init-data",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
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
  const authDate = Number(params.get("auth_date"));
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || authDate > now + 30 || now - authDate > 86400) return null;
  try {
    const user = JSON.parse(params.get("user") || "null");
    return user?.id && /^\d+$/.test(String(user.id)) ? String(user.id) : null;
  } catch { return null; }
}
async function botApi(token: string, method: string, payload?: unknown) {
  const response = await fetch("https://api.telegram.org/bot" + token + "/" + method, {
    method: payload ? "POST" : "GET",
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error("Telegram " + method + " failed: " + (result.description || response.status));
  return result.result;
}
async function webhookSecret(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("bukvograd-vip-webhook:" + token));
  return hex(new Uint8Array(digest));
}
function dbHeaders(key: string) {
  return { "apikey": key, "Content-Type": "application/json" };
}
async function dbFetch(url: string, key: string, init: RequestInit = {}) {
  return await fetch(url, { ...init, headers: { ...dbHeaders(key), ...(init.headers || {}) } });
}
async function processUpdate(update: any, token: string, supabaseUrl: string, secretKey: string) {
  if (update?.pre_checkout_query) {
    const q = update.pre_checkout_query;
    const match = /^(vip7|coins|hints):([0-9a-f-]{36})$/i.exec(String(q.invoice_payload || ""));
    let ok = false;
    if (match && q.currency === "XTR") {
      const url = supabaseUrl.replace(/\/$/, "") + "/rest/v1/vip_orders?id=eq." + encodeURIComponent(match[2]) +
        "&select=id,telegram_user_id,product_code,amount,currency,status&limit=1";
      const result = await dbFetch(url, secretKey);
      if (result.ok) {
        const rows = await result.json();
        const order = rows[0];
        const allowedAmounts: Record<string, number[]> = {
          vip_7d: [39, 49], vip_30d: [99], vip_90d: [249],
          coins_100: [10], coins_1000: [90], coins_3000: [199], hints_10: [49],
        };
        const payloadMatches =
          (match[1] === "vip7" && ["vip_7d", "vip_30d", "vip_90d"].includes(order?.product_code)) ||
          (match[1] === "coins" && ["coins_100", "coins_1000", "coins_3000"].includes(order?.product_code)) ||
          (match[1] === "hints" && order?.product_code === "hints_10");
        const allowed = allowedAmounts[order?.product_code] || [];
        ok = !!order && payloadMatches && String(order.telegram_user_id) === String(q.from?.id) &&
          allowed.includes(Number(order.amount)) && Number(q.total_amount) === Number(order.amount) &&
          order.currency === "XTR" && order.status === "pending";
      }
    }
    await botApi(token, "answerPreCheckoutQuery", {
      pre_checkout_query_id: q.id,
      ok,
      ...(!ok ? { error_message: "Заказ недействителен. Закройте счёт и попробуйте снова." } : {}),
    });
    return;
  }
  const message = update?.message;
  const payment = message?.successful_payment;
  if (!payment) return;
  const match = /^(vip7|coins|hints):([0-9a-f-]{36})$/i.exec(String(payment.invoice_payload || ""));
  if (!match || payment.currency !== "XTR" || !message.from?.id || !payment.telegram_payment_charge_id) {
    console.error("Rejected malformed VIP payment update");
    return;
  }
  const url = supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/apply_vip_stars_payment";
  const result = await dbFetch(url, secretKey, {
    method: "POST",
    body: JSON.stringify({
      p_order_id: match[2],
      p_telegram_user_id: String(message.from.id),
      p_charge_id: payment.telegram_payment_charge_id,
      p_amount: Number(payment.total_amount),
      p_currency: payment.currency,
    }),
  });
  if (!result.ok) {
    console.error("VIP payment fulfilment failed", result.status, await result.text());
    throw new Error("Could not fulfil VIP Stars payment");
  }
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const keysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    const secretKey = keysRaw ? JSON.parse(keysRaw)["default"] : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!token || !supabaseUrl || !secretKey) return json({ error: "Server configuration error" }, 500);

    const expectedWebhookSecret = await webhookSecret(token);
    if (req.headers.get("x-telegram-bot-api-secret-token") === expectedWebhookSecret) {
      const update = await req.json();
      await processUpdate(update, token, supabaseUrl, secretKey);
      return new Response("ok", { status: 200 });
    }

    const telegramUserId = await verifyTelegram(req.headers.get("x-telegram-init-data") || "", token);
    if (!telegramUserId) return json({ error: "Invalid or expired Telegram session" }, 401);
    const body = await req.json().catch(() => ({}));
    const base = supabaseUrl.replace(/\/$/, "");
    if (body.action === "status") {
      const result = await dbFetch(base + "/rest/v1/vip_entitlements?telegram_user_id=eq." +
        encodeURIComponent(telegramUserId) + "&select=vip_until&limit=1", secretKey);
      if (!result.ok) throw new Error("Could not read VIP status");
      const rows = await result.json();
      return json({ vip_until: rows[0]?.vip_until || null });
    }
    if (body.action === "order_status") {
      const orderId = String(body.order_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(orderId)) return json({ error: "Invalid order" }, 400);
      const orderResult = await dbFetch(base + "/rest/v1/vip_orders?id=eq." + encodeURIComponent(orderId) +
        "&telegram_user_id=eq." + encodeURIComponent(telegramUserId) +
        "&select=status,product_code&limit=1", secretKey);
      if (!orderResult.ok) throw new Error("Could not read purchase status");
      const orders = await orderResult.json();
      const order = orders[0];
      if (!order) return json({ error: "Order not found" }, 404);
      if (order.status !== "paid") return json({ status: order.status });
      const progressResult = await dbFetch(base + "/rest/v1/player_progress?telegram_user_id=eq." +
        encodeURIComponent(telegramUserId) + "&select=state&limit=1", secretKey);
      if (!progressResult.ok) throw new Error("Could not read player balance");
      const progressRows = await progressResult.json();
      return json({ status: "paid", product_code: order.product_code,
        coins: Number(progressRows[0]?.state?.coins || 0),
        hints: Number(progressRows[0]?.state?.inv?.l || 0) });
    }
    if (body.action !== "create_invoice") return json({ error: "Unknown action" }, 400);

    const products = {
      vip_7d: { amount: 39, title: "VIP на 7 дней — Буквоград", description: "7 дней игры без рекламы и бесплатный ежедневный сундук.", payload: "vip7:" },
      vip_30d: { amount: 99, title: "VIP на 30 дней — Буквоград", description: "30 дней игры без рекламы и бесплатный ежедневный сундук.", payload: "vip7:" },
      vip_90d: { amount: 249, title: "VIP на 90 дней — Буквоград", description: "90 дней игры без рекламы и бесплатный ежедневный сундук.", payload: "vip7:" },
      coins_100: { amount: 10, title: "100 монет — Буквоград", description: "100 монет для игры.", payload: "coins:" },
      coins_1000: { amount: 90, title: "1000 монет — Буквоград", description: "1000 монет для игры.", payload: "coins:" },
      coins_3000: { amount: 199, title: "3000 монет — Буквоград", description: "3000 монет для игры.", payload: "coins:" },
      hints_10: { amount: 49, title: "10 подсказок — Буквоград", description: "10 подсказок для прохождения уровней.", payload: "hints:" },
    } as const;
    const productCode = String(body.product || "vip_7d") as keyof typeof products;
    const product = products[productCode];
    if (!product) return json({ error: "Unknown product" }, 400);

    const orderId = crypto.randomUUID();
    const orderInsert = await dbFetch(base + "/rest/v1/vip_orders", secretKey, {
      method: "POST",
      headers: { "Prefer": "return=minimal" },
      body: JSON.stringify({
        id: orderId,
        telegram_user_id: telegramUserId,
        product_code: productCode,
        amount: product.amount,
        currency: "XTR",
        status: "pending",
      }),
    });
    if (!orderInsert.ok) {
      console.error("VIP order creation failed", orderInsert.status, await orderInsert.text());
      throw new Error("Could not create VIP order");
    }
    try {
      const invoiceUrl = await botApi(token, "createInvoiceLink", {
        title: product.title,
        description: product.description,
        payload: product.payload + orderId,
        currency: "XTR",
        prices: [{ label: product.title, amount: product.amount }],
      });
      return json({ invoice_url: invoiceUrl, order_id: orderId });
    } catch (error) {
      await dbFetch(base + "/rest/v1/vip_orders?id=eq." + orderId, secretKey, {
        method: "PATCH",
        headers: { "Prefer": "return=minimal" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      throw error;
    }
  } catch (error) {
    console.error("VIP Stars function error", error);
    return json({ error: "Не удалось подготовить оплату VIP. Попробуйте позже." }, 500);
  }
});