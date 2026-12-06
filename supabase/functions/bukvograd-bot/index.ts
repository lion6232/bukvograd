const APP_URL = "https://bukvograd.empmai.workers.dev/";

const SETUP_KEY = Deno.env.get("BOT_SETUP_KEY") || "";
function hex(bytes: Uint8Array) { return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""); }
async function webhookSecret(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("bukvograd-vip-webhook:" + token));
  return hex(new Uint8Array(digest));
}

const json = (data: unknown, status=200) => new Response(JSON.stringify(data), {status,headers:{"content-type":"application/json"}});
async function telegram(method:string, token:string, body:Record<string,unknown>) {
  const r=await fetch("https://api.telegram.org/bot"+token+"/"+method,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
  const data=await r.json();
  if(!r.ok || !data.ok) throw new Error(method+" failed: "+JSON.stringify(data));
  return data;
}
Deno.serve(async req=>{
  const url=new URL(req.url);
  const token=Deno.env.get("TELEGRAM_BOT_TOKEN");
  if(!token) return json({ok:false,error:"Bot token is not configured"},500);
  if(req.method==="GET" && url.pathname.endsWith("/setup")) {
    if(!SETUP_KEY || url.searchParams.get("key")!==SETUP_KEY) return json({ok:false},403);
    const webhookUrl="https://pvfptzqevtgaxdohgjyi.supabase.co/functions/v1/bukvograd-bot";
    const result=await telegram("setWebhook",token,{url:webhookUrl,secret_token:await webhookSecret(token),allowed_updates:["message","pre_checkout_query"],drop_pending_updates:false});
    return json({ok:true,result});
  }
  if(req.method!=="POST") return json({ok:false},405);
  if(req.headers.get("x-telegram-bot-api-secret-token")!==await webhookSecret(token)) return json({ok:false},403);
  try {
    const update=await req.json();

    if (update?.pre_checkout_query || update?.message?.successful_payment) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL") || "https://pvfptzqevtgaxdohgjyi.supabase.co";
      const forwarded = await fetch(supabaseUrl + "/functions/v1/vip-stars", {
        method: "POST",
        headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": await webhookSecret(token) },
        body: JSON.stringify(update),
      });
      if (!forwarded.ok) {
        console.error("VIP update forwarding failed", forwarded.status, await forwarded.text());
        return json({ok:false}, 500);
      }
      return json({ok:true});
    }
    const message=update?.message;
    const chatId=message?.chat?.id;
    const text=String(message?.text||"");
    if(!chatId) return json({ok:true});
    const match=text.match(/^\/start(?:@\w+)?(?:\s+(.+))?$/i);
    if(match) {
      const payload=String(match[1]||"").trim();
      const referral=/^ref_(\d{1,20})$/.test(payload)?payload:"";
      const appUrl=APP_URL+(referral?"?ref="+encodeURIComponent(referral):"");
      const greeting=referral
        ?"Привет! Тебя пригласили в «Буквоград» 🎉\nНажми кнопку ниже, чтобы начать играть."
        :"Привет! Добро пожаловать в «Буквоград»! Собирай слова, проходи уровни и получай награды.";
      await telegram("sendMessage",token,{
        chat_id:chatId,
        text:greeting,
        reply_markup:{inline_keyboard:[[{text:"🎮 Играть",web_app:{url:appUrl}}]]}
      });
      return json({ok:true});
    }
    await telegram("sendMessage",token,{
      chat_id:chatId,
      text:"Чтобы начать играть, нажми кнопку ниже 👇",
      reply_markup:{inline_keyboard:[[{text:"🎮 Играть",web_app:{url:APP_URL}}]]}
    });
    return json({ok:true});
  } catch(error) {
    console.error("Bot webhook error",error);
    return json({ok:false},500);
  }
});