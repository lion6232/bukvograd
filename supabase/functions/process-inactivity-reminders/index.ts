const corsHeaders={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-cron-secret","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
  const url=Deno.env.get("SUPABASE_URL")||"https://pvfptzqevtgaxdohgjyi.supabase.co";
  const raw=Deno.env.get("SUPABASE_SECRET_KEYS");
  const key=raw?JSON.parse(raw)["default"]:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const token=Deno.env.get("TELEGRAM_BOT_TOKEN");
  if(!key||!token)return json({error:"Server configuration error"},500);
  const headers={"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json"};
  const supplied=req.headers.get("x-cron-secret")||"";
  const check=await fetch(url+"/rest/v1/rpc/verify_inactivity_cron_secret",{method:"POST",headers,body:JSON.stringify({p_secret:supplied})});
  if(!check.ok||(await check.json())!==true)return json({error:"Unauthorized"},401);
  const batch=await fetch(url+"/rest/v1/rpc/take_inactivity_reminder_batch",{method:"POST",headers,body:"{}"});
  if(!batch.ok){console.error("Could not claim inactivity reminder batch",batch.status,await batch.text());return json({error:"Could not load reminder batch"},500)}
  const ids=await batch.json() as Array<{telegram_user_id:number|string}>;
  let sent=0,failed=0;
  const message="🐱 Мяу! Я уже соскучился!\n\nКуда ты пропал? 🥺 Я тут без тебя совсем заскучал…\n\nВ Буквограде тебя ждут новые уровни, интересные слова и приключения!\n\nЗаходи поиграть, я буду очень рад тебя видеть! 💛\n\nТвой котик из Буквограда 🐾";
  for(const row of ids){
   const userId=String(row.telegram_user_id);
   try{
    const payload={chat_id:userId,text:message,reply_markup:{inline_keyboard:[[{text:"🎮 Играть",web_app:{url:"https://bukvograd.empmai.workers.dev/"}}]]}};
    const tg=await fetch("https://api.telegram.org/bot"+token+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data=await tg.json().catch(()=>null);
    if(!tg.ok||!data?.ok){failed++;console.warn("Inactivity reminder could not be sent",userId,data?.description||tg.status);continue}
    await fetch(url+"/rest/v1/rpc/mark_inactivity_reminder_sent",{method:"POST",headers,body:JSON.stringify({p_telegram_user_id:userId})});
    sent++;
   }catch(error){failed++;console.warn("Inactivity reminder delivery error",userId,error)}
  }
  return json({ok:true,processed:ids.length,sent,failed});
 }catch(error){console.error("Inactivity reminder worker failed",error);return json({error:"Internal server error"},500)}
});