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
    const expire=async()=>{
      const q=await fetch(url.replace(/\/$/,"")+"/rest/v1/rpc/expire_duel_invitations",{method:"POST",headers,body:"{}"});
      if(!q.ok) throw new Error("Duel expiry check failed: "+q.status);
    };
    const expireMatches=async()=>{
      const q=await fetch(url.replace(/\/$/,"")+"/rest/v1/rpc/expire_duel_matches",{method:"POST",headers,body:"{}"});
      if(!q.ok) throw new Error("Duel match expiry check failed: "+q.status);
    };
    const getById=async(id:string)=>{
      const q=await fetch(base+"?id=eq."+encodeURIComponent(id)+"&select=id,inviter_telegram_id,inviter_first_name,inviter_username,invitee_telegram_id,lang,stake,level_index,mode,status,created_at,accepted_at,expires_at,stake_refunded_at,inviter_level_session_id,invitee_level_session_id,match_started_at,match_deadline_at,inviter_submitted_at,invitee_submitted_at,inviter_score,invitee_score,inviter_words,invitee_words,inviter_time_ms,invitee_time_ms,winner_telegram_id,settled_at,rating_delta_inviter,rating_delta_invitee,rating_applied_at", {headers});
      if(!q.ok) throw new Error("Database read failed: "+q.status);
      const rows=await q.json();return rows[0]||null;
    };
    if(body.action==="create"){
      await expire();
      await expireMatches();
      const stake=Number(body.stake),level=Number(body.level_index),mode=body.mode==="expert"?"expert":"normal",lang=String(body.lang||""),requestId=String(body.request_id||"");
      if(![0,10,50].includes(stake)||!Number.isInteger(level)||level<0||level>999||!["ru","uk","en"].includes(lang)
         ||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) return reply({error:"Invalid duel settings"},400);
      const user=auth.user;
      const q=await fetch(url.replace(/\/$/,"")+"/rest/v1/rpc/create_duel_invitation",{method:"POST",headers,body:JSON.stringify({
        p_telegram_user_id:auth.id,p_first_name:String(user.first_name||"Игрок").slice(0,64),
        p_username:user.username?String(user.username).slice(0,64):null,p_stake:stake,p_level_index:level,p_mode:mode,p_lang:lang,p_request_id:requestId
      })});
      if(!q.ok){const detail=await q.text();console.error("Duel create failed",q.status,detail);return reply({error:detail.includes("Not enough coins")?"Not enough coins":"Could not create duel"},409)}
      const created=await q.json();
      const profile=await fetch(url.replace(/\/$/,"")+"/rest/v1/rpc/upsert_duel_player_profile",{
        method:"POST",headers,body:JSON.stringify({p_telegram_user_id:auth.id,p_first_name:String(user.first_name||"Игрок").slice(0,64),p_username:user.username?String(user.username).slice(0,64):null})
      });
      if(!profile.ok)console.warn("Duel creator profile update failed",profile.status,await profile.text());
      return reply(created);
    }
    if(body.action==="get"){
      await expire();
      await expireMatches();
      const id=String(body.id||"");
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply({error:"Invalid invitation link"},400);
      const duel=await getById(id);
      if(!duel) return reply({error:"Duel invitation not found"},404);
      if(duel.status!=="pending"||new Date(duel.expires_at||0).getTime()<=Date.now()) return reply({error:"This duel has already started, finished, or expired"},409);
      if(String(duel.inviter_telegram_id)===auth.id) return reply({error:"You cannot accept your own invitation"},409);
      if(duel.invitee_telegram_id&&String(duel.invitee_telegram_id)!==auth.id) return reply({error:"This invitation belongs to another player"},409);
      return reply({duel});
    }
    if(body.action==="accept"){
      await expire();
      await expireMatches();
      const id=String(body.id||"");
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply({error:"Invalid invitation link"},400);
      const q=await fetch(url.replace(/\/$/,"")+"/rest/v1/rpc/accept_duel_invitation",{
        method:"POST",headers,body:JSON.stringify({p_duel_id:id,p_telegram_user_id:auth.id})
      });
      if(!q.ok){
        const detail=await q.text();
        console.error("Duel accept failed",q.status,detail);
        if(detail.includes("Not enough coins")) return reply({error:"Not enough coins"},409);
        if(detail.includes("no longer available")||detail.includes("already been accepted")) return reply({error:"This invitation has already been accepted or expired"},409);
        if(detail.includes("cannot accept your own")) return reply({error:"You cannot accept your own invitation"},409);
        return reply({error:"Could not accept invitation"},500);
      }
      const accepted=await q.json();
      const user=auth.user;
      const profile=await fetch(url.replace(/\/$/,"")+"/rest/v1/rpc/upsert_duel_player_profile",{
        method:"POST",headers,body:JSON.stringify({p_telegram_user_id:auth.id,p_first_name:String(user.first_name||"Игрок").slice(0,64),p_username:user.username?String(user.username).slice(0,64):null})
      });
      if(!profile.ok)console.warn("Duel player profile update failed",profile.status,await profile.text());
      return reply(accepted);
    }
    if(body.action==="cancel"){
      await expire();
      await expireMatches();
      const id=String(body.id||"");
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply({error:"Invalid duel ID"},400);
      const q=await fetch(url.replace(/\/$/,"")+"/rest/v1/rpc/cancel_duel_invitation",{
        method:"POST",headers,body:JSON.stringify({p_duel_id:id,p_telegram_user_id:auth.id})
      });
      if(!q.ok){
        const detail=await q.text();
        console.error("Duel cancellation failed",q.status,detail);
        if(detail.includes("Only the creator")) return reply({error:"Only the creator can cancel this invitation"},403);
        if(detail.includes("Only pending")) return reply({error:"This invitation can no longer be cancelled"},409);
        return reply({error:"Could not cancel invitation"},500);
      }
      return reply(await q.json());
    }
    if(body.action==="progress"){
      const id=String(body.id||"");
      if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid duel ID"},400);
      const duel=await getById(id);
      if(!duel||duel.status!=="accepted"||![String(duel.inviter_telegram_id),String(duel.invitee_telegram_id)].includes(auth.id))return reply({error:"Duel is not active"},409);
      const inviterIsMe=String(duel.inviter_telegram_id)===auth.id;
      const mySession=inviterIsMe?duel.inviter_level_session_id:duel.invitee_level_session_id;
      const opponentSession=inviterIsMe?duel.invitee_level_session_id:duel.inviter_level_session_id;
      const readSession=async(sessionId:string|null)=>{
        if(!sessionId)return {found:0,finished:false,started:false};
        const q=await fetch(url.replace(/\/$/,"")+"/rest/v1/player_level_sessions?session_id=eq."+encodeURIComponent(sessionId)+"&select=duel_found_words,completed_at&limit=1",{headers});
        if(!q.ok)throw new Error("Duel progress read failed: "+q.status);
        const rows=await q.json(),row=rows[0];
        return {found:Array.isArray(row?.duel_found_words)?row.duel_found_words.length:0,finished:!!row?.completed_at,started:!!row};
      };
      const [mine,opponent]=await Promise.all([readSession(mySession),readSession(opponentSession)]);
      return reply({my_found_words:mine.found,opponent_found_words:opponent.found,my_finished:mine.finished,opponent_finished:opponent.finished,opponent_started:opponent.started});
    }
    if(body.action==="complete"){
      await expireMatches();
      const id=String(body.id||""),sessionId=String(body.session_id||"");
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
         ||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) return reply({error:"Invalid duel result"},400);
      const q=await fetch(url.replace(/\/$/,"")+"/rest/v1/rpc/submit_duel_result",{
        method:"POST",headers,body:JSON.stringify({p_duel_id:id,p_telegram_user_id:auth.id,p_session_id:sessionId})
      });
      if(!q.ok){
        const detail=await q.text();
        console.error("Duel result submission failed",q.status,detail);
        if(detail.includes("Verified duel level is not completed")) return reply({error:"Complete the duel level first"},409);
        if(detail.includes("not active")||detail.includes("not a participant")) return reply({error:"Duel is not active"},409);
        return reply({error:"Could not submit duel result"},500);
      }
      return reply(await q.json());
    }
    if(body.action==="ranking"){
      const statsBase=url.replace(/\/$/,"")+"/rest/v1/duel_player_stats";
      const fields="select=telegram_user_id,first_name,username,rating,matches,wins,losses,draws,current_streak,best_streak";
      const [playersResponse,meResponse]=await Promise.all([
        fetch(statsBase+"?matches=gt.0&"+fields+"&order=rating.desc,wins.desc,matches.desc&limit=50",{headers}),
        fetch(statsBase+"?telegram_user_id=eq."+encodeURIComponent(auth.id)+"&"+fields+"&limit=1",{headers})
      ]);
      if(!playersResponse.ok||!meResponse.ok)return reply({error:"Could not load duel rating"},500);
      const [players,meRows]=await Promise.all([playersResponse.json(),meResponse.json()]);
      return reply({players,me:meRows[0]||null});
    }
    if(body.action==="list"){
      await expire();
      await expireMatches();
      const fields="select=id,inviter_telegram_id,inviter_first_name,inviter_username,invitee_telegram_id,lang,stake,level_index,mode,status,created_at,accepted_at,expires_at,stake_refunded_at,inviter_level_session_id,invitee_level_session_id,match_started_at,match_deadline_at,inviter_submitted_at,invitee_submitted_at,inviter_score,invitee_score,inviter_words,invitee_words,inviter_time_ms,invitee_time_ms,winner_telegram_id,settled_at,rating_delta_inviter,rating_delta_invitee,rating_applied_at";
      const ownFilter="or=(inviter_telegram_id.eq."+auth.id+",invitee_telegram_id.eq."+auth.id+")";
      const now=encodeURIComponent(new Date().toISOString());
      const [ownResponse,openResponse]=await Promise.all([
        fetch(base+"?"+ownFilter+"&"+fields+"&order=created_at.desc&limit=50",{headers}),
        fetch(base+"?status=eq.pending&invitee_telegram_id=is.null&inviter_telegram_id=neq."+encodeURIComponent(auth.id)+"&expires_at=gt."+now+"&"+fields+"&order=created_at.desc&limit=50",{headers})
      ]);
      if(!ownResponse.ok||!openResponse.ok){
        console.error("Duel list failed",ownResponse.status,openResponse.status);
        return reply({error:"Could not load duels"},500);
      }
      const [ownDuels,openDuels]=await Promise.all([ownResponse.json(),openResponse.json()]);
      const byId=new Map<string,any>();
      for(const duel of [...ownDuels,...openDuels])byId.set(String(duel.id),duel);
      const duels=Array.from(byId.values()).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
      const opponentIds=Array.from(new Set(duels.map((duel:any)=>String(duel.inviter_telegram_id)===auth.id?duel.invitee_telegram_id:duel.inviter_telegram_id).filter((id:any)=>id&&/^\d+$/.test(String(id))).map(String)));
      if(opponentIds.length){
        const profileUrl=url.replace(/\/$/,"")+"/rest/v1/player_progress?telegram_user_id=in.("+opponentIds.map(encodeURIComponent).join(",")+")&select=telegram_user_id,telegram_first_name,telegram_last_name,telegram_username";
        const profilesResponse=await fetch(profileUrl,{headers});
        if(profilesResponse.ok){
          const profiles=await profilesResponse.json();
          const profileMap=new Map((Array.isArray(profiles)?profiles:[]).map((profile:any)=>[String(profile.telegram_user_id),{first_name:profile.telegram_first_name,last_name:profile.telegram_last_name,username:profile.telegram_username}]));
          for(const duel of duels){
            const opponentId=String(duel.inviter_telegram_id)===auth.id?duel.invitee_telegram_id:duel.inviter_telegram_id;
            const profile=profileMap.get(String(opponentId));
            duel.opponent_first_name=profile?.first_name||duel.inviter_first_name||null;
            duel.opponent_username=profile?.username||duel.inviter_username||null;
          }
        }else console.warn("Could not load duel opponent profiles",profilesResponse.status);
      }
      const progress=await fetch(url.replace(/\/$/,"")+"/rest/v1/player_progress?telegram_user_id=eq."+encodeURIComponent(auth.id)+"&select=state&limit=1",{headers});
      if(!progress.ok) throw new Error("Wallet read failed: "+progress.status);
      const progressRows=await progress.json();
      const walletCoins=Math.max(0,Number(progressRows[0]?.state?.coins)||0);
      return reply({duels,wallet_coins:walletCoins});
    }
    return reply({error:"Unknown action"},400);
  }catch(e){console.error("Duel API error",e);return reply({error:"Internal server error"},500)}
});