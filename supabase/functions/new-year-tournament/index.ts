const corsHeaders = {
  "Access-Control-Allow-Origin": "https://bukvograd.empmai.workers.dev",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-telegram-init-data",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const clean = (v: unknown, n: number) => typeof v === "string" ? v.trim().slice(0, n) : "";
function hex(bytes: Uint8Array) { return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""); }
async function verifyTelegram(initData: string, token: string) {
  if (!initData || initData.length > 8192) return null;
  const p = new URLSearchParams(initData), hash = p.get("hash");
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) return null;
  const pairs: string[] = [];
  for (const [k,v] of p.entries()) if (k !== "hash") pairs.push(k + "=" + v);
  pairs.sort();
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode("WebAppData"), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  const secret = await crypto.subtle.sign("HMAC", k, enc.encode(token));
  const vk = await crypto.subtle.importKey("raw", secret, {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  const actual = hex(new Uint8Array(await crypto.subtle.sign("HMAC", vk, enc.encode(pairs.join("\n")))));
  if (actual.length !== hash.length) return null;
  let diff = 0; for (let i=0;i<actual.length;i++) diff |= actual.charCodeAt(i) ^ hash.toLowerCase().charCodeAt(i);
  if (diff) return null;
  const authDate = Number(p.get("auth_date")), now = Math.floor(Date.now()/1000);
  if (!Number.isFinite(authDate) || authDate > now + 30 || now - authDate > 86400) return null;
  let user: any; try { user = JSON.parse(p.get("user") || "null"); } catch { return null; }
  if (!user?.id || !/^\d+$/.test(String(user.id))) return null;
  return { id: String(user.id) };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers:corsHeaders});
  if (req.method !== "GET") return json({error:"Method not allowed"},405);
  try {
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const url = Deno.env.get("SUPABASE_URL");
    const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
    const key = keys ? JSON.parse(keys).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!token || !url || !key) return json({error:"Server configuration error"},500);
    const user = await verifyTelegram(req.headers.get("x-telegram-init-data") || "", token);
    if (!user) return json({error:"Invalid or expired Telegram session"},401);
    const base = url.replace(/\/$/,"") + "/rest/v1/";
    const headers = {apikey:key, Authorization:"Bearer "+key, "Content-Type":"application/json"};
    const cfgRes = await fetch(base+"new_year_tournament?id=eq.1&select=title,starts_at,ends_at,status", {headers});
    if (!cfgRes.ok) throw new Error("Tournament settings unavailable");
    const cfgRows = await cfgRes.json(), cfg = cfgRows[0];
    if (!cfg) return json({error:"Tournament is not configured"},503);
    const query = new URLSearchParams({
      select:"telegram_user_id,claimed_stars,completed_at",
      completed_at:"gte."+cfg.starts_at,
      and:"(completed_at.lt."+cfg.ends_at+",duel_id.is.null)",
      order:"completed_at.asc",
      limit:"10000"
    });
    const sessionsRes = await fetch(base+"player_level_sessions?"+query.toString(), {headers});
    if (!sessionsRes.ok) throw new Error("Tournament scores unavailable");
    const sessions = await sessionsRes.json();
    const byUser = new Map<string,{points:number;levels:number;first:string}>();
    for (const row of sessions) {
      const id = String(row.telegram_user_id), stars = Math.max(1,Math.min(3,Number(row.claimed_stars)||1));
      const entry = byUser.get(id) || {points:0,levels:0,first:row.completed_at};
      entry.points += 10 + stars*5; entry.levels++;
      if (row.completed_at < entry.first) entry.first = row.completed_at;
      byUser.set(id,entry);
    }
    // Verified referrals created during the tournament award the inviter 100 bonus points each.
    const referralQuery = new URLSearchParams({
      select:"inviter_telegram_id,invitee_telegram_id,created_at,status",
      created_at:"gte."+cfg.starts_at,
      and:"(created_at.lt."+cfg.ends_at+",status.eq.rewarded)",
      limit:"10000"
    });
    const referralsRes = await fetch(base+"player_referrals?"+referralQuery.toString(),{headers});
    if (!referralsRes.ok) throw new Error("Tournament referral scores unavailable");
    const referrals = await referralsRes.json();
    for (const referral of referrals) {
      const id=String(referral.inviter_telegram_id);
      if (!/^\\d+$/.test(id)) continue;
      const entry=byUser.get(id)||{points:0,levels:0,first:referral.created_at};
      entry.points+=100;
      if (referral.created_at < entry.first) entry.first=referral.created_at;
      byUser.set(id,entry);
    }
    const ids = [...byUser.keys()];
    let profiles: any[] = [];
    if (ids.length) {
      const p = new URLSearchParams({select:"telegram_user_id,telegram_first_name,telegram_last_name,telegram_username",telegram_user_id:"in.("+ids.join(",")+")",limit:"10000"});
      const pr = await fetch(base+"player_progress?"+p.toString(),{headers});
      if (pr.ok) profiles = await pr.json();
    }
    const profileMap = new Map(profiles.map(p=>[String(p.telegram_user_id),p]));
    const ranked = ids.map(id=>{
      const score=byUser.get(id)!, profile:any=profileMap.get(id)||{};
      const name=[clean(profile.telegram_first_name,64),clean(profile.telegram_last_name,64)].filter(Boolean).join(" ") || (profile.telegram_username ? "@"+clean(profile.telegram_username,32) : "Игрок");
      return {id,name,username:clean(profile.telegram_username,32)||null,points:score.points,levels:score.levels,first:score.first,is_me:id===user.id};
    }).sort((a,b)=>b.points-a.points || a.first.localeCompare(b.first) || a.id.localeCompare(b.id))
      .map((p,i)=>({rank:i+1,...p}));
    const mine = ranked.find(p=>p.id===user.id);
    return json({
      title:cfg.title, starts_at:cfg.starts_at, ends_at:cfg.ends_at, status:cfg.status,
      active:cfg.status==="active" && Date.now()>=new Date(cfg.starts_at).getTime() && Date.now()<new Date(cfg.ends_at).getTime(),
      players:ranked.slice(0,100).map(({id,...p})=>p),
      my_rank:mine?.rank??null,my_points:mine?.points??0,my_levels:mine?.levels??0,
      total_players:ranked.length,
      prizes:[{place:1,prize:"3 месяца Telegram Premium"},{place:2,prize:"2 месяца Telegram Premium"},{place:3,prize:"1 месяц Telegram Premium"},{place:4,prize:"Подарок за 100 ⭐"},{place:5,prize:"Подарок за 50 ⭐"}]
    });
  } catch (e) { console.error("New Year tournament error",e); return json({error:"Could not load tournament"},500); }
});