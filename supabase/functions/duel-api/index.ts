const cors = {
  "Access-Control-Allow-Origin": "https://bukvograd.empmai.workers.dev",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-telegram-init-data",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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
  const authDate=Number(p.get("auth_date")), now=Math.floor(Date.now()/1000);
  if(!Number.isFinite(authDate)||authDate>now+30||now-authDate>86400) return null;
  let user:any; try{user=JSON.parse(p.get("user")||"null")}catch{return null}
  if(!user?.id||!/^\d+$/.test(String(user.id))) return null;
  return {id:String(user.id),user};
}
Deno.serve(async req=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  if(req.method!=="POST") return reply({error:"Method not allowed"},405);
  try{
    const token=Deno.env.get("TELEGRAM_BOT_TOKEN");
    const url=Deno.env.get("SUPABASE_URL");
    const raw=Deno.env.get("SUPABASE_SECRET_KEYS");
    const key=raw?JSON.parse(raw)["default"]:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!token||!url||!key) return reply({error:"Server configuration error"},500);
    const auth=await verify(req.headers.get("x-telegram-init-data")||"",token);
    if(!auth) return reply({error:"Invalid Telegram session"},401);
    const body=await req.json().catch(()=>null);
    if(!body||typeof body!=="object") return reply({error:"Invalid request"},400);
    const base=url.replace(/\/$/,"")+"/rest/v1/duel_invitations";
    const headers={"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json","Prefer":"return=representation"};
    const getById=async(id:string)=>{
      const q=await fetch(base+"?id=eq."+encodeURIComponent(id)+"&select=id,inviter_telegram_id,inviter_first_name,inviter_username,invitee_telegram_id,stake,level_index,mode,status,created_at,accepted_at", {headers});
      if(!q.ok) throw new Error("Database read failed: "+q.status);
      const rows=await q.json();return rows[0]||null;
    };
    if(body.action==="create"){
      const stake=Number(body.stake),level=Number(body.level_index),mode=body.mode==="expert"?"expert":"normal";
      if(![0,10,50].includes(stake)||!Number.isInteger(level)||level<0||level>10000) return reply({error:"Invalid duel settings"},400);
      const user=auth.user;
      const payload={inviter_telegram_id:auth.id,inviter_first_name:String(user.first_name||"Игрок").slice(0,64),inviter_username:user.username?String(user.username).slice(0,64):null,stake,level_index:level,mode};
      const q=await fetch(base,{method:"POST",headers,body:JSON.stringify(payload)});
      if(!q.ok){console.error("Duel create failed",q.status,await q.text());return reply({error:"Could not create duel"},500)}
      const rows=await q.json();return reply({duel:rows[0]});
    }
    if(body.action==="get"){
      const id=String(body.id||"");
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply({error:"Invalid invitation link"},400);
      const duel=await getById(id);
      if(!duel) return reply({error:"Duel invitation not found"},404);
      if(duel.status!=="pending"&&String(duel.inviter_telegram_id)!==auth.id&&String(duel.invitee_telegram_id)!==auth.id) return reply({error:"This invitation is no longer available"},409);
      if(String(duel.inviter_telegram_id)===auth.id) return reply({error:"You cannot accept your own invitation"},409);
      return reply({duel});
    }
    if(body.action==="accept"){
      const id=String(body.id||"");
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply({error:"Invalid invitation link"},400);
      const q=await fetch(base+"?id=eq."+encodeURIComponent(id)+"&status=eq.pending&invitee_telegram_id=is.null&inviter_telegram_id=neq."+encodeURIComponent(auth.id),{method:"PATCH",headers,body:JSON.stringify({invitee_telegram_id:auth.id,status:"accepted",accepted_at:new Date().toISOString(),updated_at:new Date().toISOString()})});
      if(!q.ok){console.error("Duel accept failed",q.status,await q.text());return reply({error:"Could not accept invitation"},500)}
      const rows=await q.json();
      if(rows[0]) return reply({duel:rows[0]});
      const current=await getById(id);
      if(current&&String(current.invitee_telegram_id)===auth.id&&current.status==="accepted") return reply({duel:current});
      return reply({error:"This invitation has already been accepted or expired"},409);
    }
    if(body.action==="list"){
      const filter="or=(inviter_telegram_id.eq."+auth.id+",invitee_telegram_id.eq."+auth.id+")";
      const q=await fetch(base+"?"+filter+"&select=id,inviter_telegram_id,inviter_first_name,inviter_username,invitee_telegram_id,stake,level_index,mode,status,created_at,accepted_at&order=created_at.desc&limit=50",{headers});
      if(!q.ok){console.error("Duel list failed",q.status,await q.text());return reply({error:"Could not load duels"},500)}
      return reply({duels:await q.json()});
    }
    return reply({error:"Unknown action"},400);
  }catch(e){console.error("Duel API error",e);return reply({error:"Internal server error"},500)}
});