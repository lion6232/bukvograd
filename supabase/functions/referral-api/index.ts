const cors = {
  "Access-Control-Allow-Origin": "https://bukvograd.empmai.workers.dev",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-telegram-init-data, x-referral-start-param",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const reply = (data: unknown, status=200) => new Response(JSON.stringify(data), {
  status, headers: {...cors, "Content-Type":"application/json"}
});
function hex(bytes: Uint8Array) {
  return Array.from(bytes, b=>b.toString(16).padStart(2,"0")).join("");
}
async function verify(initData: string, token: string) {
  if (!initData || initData.length>8192) return null;
  const p=new URLSearchParams(initData), hash=p.get("hash");
  if ([...p.keys()].length !== new Set(p.keys()).size) return null;
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) return null;
  const pairs:string[]=[];
  for (const [k,v] of p.entries()) if(k!=="hash") pairs.push(k+"="+v);
  pairs.sort();
  const enc=new TextEncoder();
  const k1=await crypto.subtle.importKey("raw",enc.encode("WebAppData"),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const secret=await crypto.subtle.sign("HMAC",k1,enc.encode(token));
  const k2=await crypto.subtle.importKey("raw",secret,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const calc=hex(new Uint8Array(await crypto.subtle.sign("HMAC",k2,enc.encode(pairs.join("\n")))));
  if(calc.length!==hash.length) return null;
  let mismatch=0; for(let i=0;i<calc.length;i++) mismatch|=calc.charCodeAt(i)^hash.toLowerCase().charCodeAt(i);
  if(mismatch) return null;
  const auth=Number(p.get("auth_date")), now=Math.floor(Date.now()/1000);
  if(!Number.isFinite(auth)||auth>now+30||now-auth>86400) return null;
  let user:any; try{user=JSON.parse(p.get("user")||"null")}catch{return null}
  if(!user?.id||!/^\d+$/.test(String(user.id))) return null;
  return {id:String(user.id), startParam:p.get("start_param")||""};
}
Deno.serve(async req=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  if(!["GET","POST"].includes(req.method)) return reply({error:"Method not allowed"},405);
  try{
    const token=Deno.env.get("TELEGRAM_BOT_TOKEN");
    const url=Deno.env.get("SUPABASE_URL");
    const raw=Deno.env.get("SUPABASE_SECRET_KEYS");
    const key=raw?JSON.parse(raw)["default"]:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!token||!url||!key) return reply({error:"Server configuration error"},500);
    const auth=await verify(req.headers.get("x-telegram-init-data")||"",token);
    if(!auth) return reply({error:"Invalid Telegram session"},401);
    const base=url.replace(/\/$/,"")+"/rest/v1";
    const headers={"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json"};
    const headerStart = req.headers.get("x-referral-start-param") || "";
    const referralStart = auth.startParam || (/^ref_\d{1,20}$/.test(headerStart) ? headerStart : "");
    if(req.method==="POST" && referralStart.startsWith("ref_")){
      const inviter=referralStart.slice(4);
      if(/^\d{1,20}$/.test(inviter) && inviter!==auth.id){
        const rpc=await fetch(base+"/rpc/process_player_referral",{method:"POST",headers,body:JSON.stringify({p_inviter:inviter,p_invitee:auth.id})});
        if(!rpc.ok) console.error("Referral processing failed",rpc.status,await rpc.text());
      }
    }
    const q=await fetch(base+"/player_referrals?inviter_telegram_id=eq."+encodeURIComponent(auth.id)+"&status=eq.rewarded&select=invitee_telegram_id,created_at,rewarded_at,reward_coins,vip_rewarded_at&order=rewarded_at.desc", {headers});
    if(!q.ok){console.error("Referral stats failed",q.status,await q.text());return reply({error:"Could not load referrals"},500)}
    const rows=await q.json();
    return reply({invited:rows.length,earned:rows.reduce((sum:number,r:any)=>sum+Number(r.reward_coins||100),0),vip_days:rows.filter((r:any)=>!!r.vip_rewarded_at).length,friends:rows.map((r:any)=>({joined_at:r.created_at,coins:Number(r.reward_coins||100),vip_days:r.vip_rewarded_at?1:0}))});
  }catch(e){console.error("Referral API error",e);return reply({error:"Internal server error"},500)}
});