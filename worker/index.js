import bcrypt from "bcryptjs";
import { calculateIndicators } from "../server/indicators.js";
import { runBacktest } from "../server/backtest.js";
import { evaluateSignal } from "../server/performance.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const text = (value) => String(value ?? "").trim();
const base64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const fromBase64url = (value) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4-value.length%4)%4)), c => c.charCodeAt(0));
async function signToken(user, secret) {
  const header = base64url(new TextEncoder().encode(JSON.stringify({alg:"HS256",typ:"JWT"})));
  const payload = base64url(new TextEncoder().encode(JSON.stringify({id:user.id,email:user.email,name:user.name,exp:Math.floor(Date.now()/1000)+604800})));
  const key = await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature = await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(header+"."+payload));
  return header+"."+payload+"."+base64url(signature);
}
async function verifyToken(token, secret) {
  const [header,payload,signature] = String(token||"").split(".");
  if(!header||!payload||!signature) throw new Error("Invalid token");
  const h=JSON.parse(new TextDecoder().decode(fromBase64url(header)));
  const p=JSON.parse(new TextDecoder().decode(fromBase64url(payload)));
  if(h.alg!=="HS256"||!p.exp||p.exp<=Math.floor(Date.now()/1000)) throw new Error("Expired token");
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  if(!await crypto.subtle.verify("HMAC",key,fromBase64url(signature),new TextEncoder().encode(header+"."+payload))) throw new Error("Invalid signature");
  return p;
}
async function googleIdentity(credential, clientId) {
  const parts=String(credential||"").split(".");
  if(parts.length!==3) throw new Error("Invalid Google credential");
  const header=JSON.parse(new TextDecoder().decode(fromBase64url(parts[0])));
  const claims=JSON.parse(new TextDecoder().decode(fromBase64url(parts[1])));
  if(header.alg!=="RS256"||!header.kid) throw new Error("Unsupported Google credential");
  const keys=await fetch("https://www.googleapis.com/oauth2/v3/certs").then(r=>{if(!r.ok)throw new Error("Google verification unavailable");return r.json()});
  const jwk=keys.keys?.find(k=>k.kid===header.kid);
  if(!jwk) throw new Error("Google signing key not found");
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  const valid=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,fromBase64url(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]));
  const now=Math.floor(Date.now()/1000);
  if(!valid||claims.aud!==clientId||!["accounts.google.com","https://accounts.google.com"].includes(claims.iss)||claims.exp<=now||claims.iat>now+60||!claims.email_verified||!claims.sub||!claims.email) throw new Error("Google identity verification failed");
  return claims;
}
const publicUser=u=>({id:u.id,name:u.name,email:u.email});
async function requireUser(request, env) {
  const token=(request.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
  return verifyToken(token,env.JWT_SECRET);
}
async function marketCandles(symbol, outputsize="100", interval="5m") {
  const limit=Math.max(60,Math.min(288,Number(outputsize)||100));
  const url=new URL(`https://biquote.io/api/${encodeURIComponent(symbol)}/ohlc`);
  url.search=new URLSearchParams({interval,limit:String(limit)});
  const response=await fetch(url,{headers:{accept:"application/json"},signal:AbortSignal.timeout(12000)});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!Array.isArray(data?.bars)) {
    const message=data?.message||data?.error||`BiQuote returned HTTP ${response.status}`;
    throw new Error(message);
  }
  const candles=data.bars.slice().reverse().map(v=>{
    const datetime=String(v.openTime||"");
    const values=[v.open,v.high,v.low,v.close].map(Number);
    if(!datetime||values.some(n=>!Number.isFinite(n)||n<=0)) return null;
    return {time:datetime.slice(11,16),datetime,open:values[0],high:values[1],low:values[2],close:values[3],isOpen:Boolean(v.isOpen)};
  }).filter(Boolean);
  if(candles.length<60) throw new Error(`BiQuote returned only ${candles.length} valid five-minute candles; at least 60 are required`);
  return candles;
}
function buildTradeLevels(signal,candles,pair) {
  if(!["BUY","SELL"].includes(signal.action)||candles.length<15) return null;
  const recent=candles.slice(-14);
  const ranges=recent.map((c,i)=>{
    const previous=candles[candles.length-14+i-1]?.close ?? c.open;
    return Math.max(c.high-c.low,Math.abs(c.high-previous),Math.abs(c.low-previous));
  });
  const atr=ranges.reduce((sum,value)=>sum+value,0)/ranges.length;
  if(!Number.isFinite(atr)||atr<=0) return null;
  const entry=candles.at(-1).close, risk=atr*1.5, reward=risk*2;
  const decimals=pair==="XAU/USD"?2:pair.endsWith("JPY")?3:5;
  const round=value=>Number(value.toFixed(decimals));
  const buy=signal.action==="BUY";
  return {entryPrice:round(entry),stopLoss:round(buy?entry-risk:entry+risk),takeProfit:round(buy?entry+reward:entry-reward),riskRewardRatio:"1:2",atr14:round(atr),method:"ATR(14) · 1.5× stop distance · 2R target",basis:"Reference level from the latest completed/returned candle; not an executed order."};
}
async function api(request, env) {
  const url=new URL(request.url), path=url.pathname, method=request.method;
  const body=method==="POST"?await request.json().catch(()=>({})): {};
  if(path==="/api/health"&&method==="GET") return json({ok:true,service:"AI Forex Worker",database:"configured"});
  if(path==="/api/auth/register"&&method==="POST") {
    const name=text(body.name), email=text(body.email).toLowerCase(), password=String(body.password||"");
    if(!name||!/^\S+@\S+\.\S+$/.test(email)||password.length<8||password.length>128) return json({error:"Enter your name, valid email and password (8–128 characters)"},400);
    const hash=await bcrypt.hash(password,12);
    try {
      const result=await env.DB.prepare("INSERT INTO users(name,email,password_hash) VALUES(?,?,?)").bind(name,email,hash).run();
      const user={id:Number(result.meta.last_row_id),name,email};
      return json({token:await signToken(user,env.JWT_SECRET),user});
    } catch(e) { return json({error:/unique/i.test(e.message)?"An account with this email already exists":"Could not create account"},400); }
  }
  if(path==="/api/auth/login"&&method==="POST") {
    const email=text(body.email).toLowerCase();
    const user=await env.DB.prepare("SELECT id,name,email,password_hash FROM users WHERE email=?").bind(email).first();
    if(!user||!user.password_hash||!await bcrypt.compare(String(body.password||""),user.password_hash)) return json({error:"Incorrect email or password"},401);
    return json({token:await signToken(user,env.JWT_SECRET),user:publicUser(user)});
  }
  if(path==="/api/auth/google"&&method==="POST") {
    if(!env.GOOGLE_CLIENT_ID) return json({error:"Google sign-in is not configured yet"},503);
    try {
      const claims=await googleIdentity(body.credential,env.GOOGLE_CLIENT_ID);
      const email=text(claims.email).toLowerCase();
      let user=await env.DB.prepare("SELECT id,name,email,google_id,password_hash FROM users WHERE email=?").bind(email).first();
      if(user&&user.google_id&&user.google_id!==claims.sub) return json({error:"This email is linked to a different Google account"},409);
      if(!user) {
        const result=await env.DB.prepare("INSERT INTO users(name,email,google_id) VALUES(?,?,?)").bind(claims.name||email.split("@")[0],email,claims.sub).run();
        user={id:Number(result.meta.last_row_id),name:claims.name||email.split("@")[0],email};
      } else if(!user.google_id) await env.DB.prepare("UPDATE users SET google_id=? WHERE id=?").bind(claims.sub,user.id).run();
      return json({token:await signToken(user,env.JWT_SECRET),user:publicUser(user)});
    } catch { return json({error:"Google identity verification failed"},401); }
  }
  if(path==="/api/auth/me"&&method==="GET") {
    let identity;try{identity=await requireUser(request,env)}catch{return json({error:"Please sign in again"},401)}
    const user=await env.DB.prepare("SELECT id,name,email FROM users WHERE id=?").bind(identity.id).first();
    return user?json({user}):json({error:"User not found"},404);
  }
  if(path==="/api/profile"&&method==="PUT") {
    let identity;try{identity=await requireUser(request,env)}catch{return json({error:"Please sign in again"},401)}
    const name=text(body.name);
    if(name.length<2||name.length>80) return json({error:"Name must be between 2 and 80 characters"},400);
    await env.DB.prepare("UPDATE users SET name=? WHERE id=?").bind(name,identity.id).run();
    const user=await env.DB.prepare("SELECT id,name,email FROM users WHERE id=?").bind(identity.id).first();
    return json({user});
  }
  let identity;try{identity=await requireUser(request,env)}catch{return json({error:"Please sign in again"},401)}
  if(path==="/api/signals/history"&&method==="GET") {
    const symbol=text(url.searchParams.get("symbol")||"EUR/USD");
    const rows=await env.DB.prepare("SELECT id,symbol,action,confidence,price,trend,rsi,reason,created_at,candle_time,outcome,exit_price,return_pct,evaluated_at FROM signal_history WHERE user_id=? AND symbol=? ORDER BY id DESC LIMIT 100").bind(identity.id,symbol).all();
    const stats=await env.DB.prepare("SELECT COUNT(*) AS evaluated,SUM(CASE WHEN outcome='WIN' THEN 1 ELSE 0 END) AS wins,SUM(CASE WHEN outcome='LOSS' THEN 1 ELSE 0 END) AS losses,SUM(CASE WHEN outcome='BREAKEVEN' THEN 1 ELSE 0 END) AS breakeven FROM signal_history WHERE user_id=? AND symbol=? AND outcome IN ('WIN','LOSS','BREAKEVEN')").bind(identity.id,symbol).first();
    const wins=stats.wins||0,losses=stats.losses||0,scored=wins+losses;
    return json({signals:rows.results||[],performance:{evaluated:stats.evaluated||0,wins,losses,breakeven:stats.breakeven||0,winRate:scored?Number((wins/scored*100).toFixed(1)):null,horizonMinutes:15}});
  }
  if(path==="/api/market"&&method==="GET"||path==="/api/backtest"&&method==="GET") {
    const raw=text(url.searchParams.get("symbol")||"EUR/USD").replace("/","");
    if(!/^[A-Z]{6}$/.test(raw)) return json({error:"Unsupported currency pair"},400);
    const pair=raw.slice(0,3)+"/"+raw.slice(3);
    try {
      if(path==="/api/backtest") {
        const candles=await marketCandles(raw,"288","5m");
        return json({symbol:pair,source:"BiQuote historical candles",candleCount:candles.length,interval:"5m",...runBacktest(candles)});
      }
      const chartInterval=text(url.searchParams.get("chartInterval")||"5m");
      const supportedIntervals=["1m","5m","15m","30m","1h","4h","1d"];
      if(!supportedIntervals.includes(chartInterval)) return json({error:"Unsupported chart timeframe"},400);
      const chartCandles=await marketCandles(raw,"100",chartInterval);
      const signalCandles=chartInterval==="5m"?chartCandles:await marketCandles(raw,"100","5m");
      const last=signalCandles.at(-1), signal=calculateIndicators(signalCandles);
      const pending=await env.DB.prepare("SELECT id,action,price,candle_time FROM signal_history WHERE user_id=? AND symbol=? AND outcome IS NULL AND action IN ('BUY','SELL') AND candle_time IS NOT NULL").bind(identity.id,pair).all();
      const byTime=new Map(signalCandles.map((c,i)=>[c.datetime,i]));
      for(const record of pending.results||[]) {
        const index=byTime.get(record.candle_time), exit=index===undefined?null:signalCandles[index+3];
        if(exit) {
          const outcome=evaluateSignal(record.action,record.price,exit.close);
          await env.DB.prepare("UPDATE signal_history SET outcome=?,exit_price=?,return_pct=?,evaluated_at=CURRENT_TIMESTAMP WHERE id=? AND outcome IS NULL").bind(outcome.outcome,exit.close,outcome.returnPct,record.id).run();
        }
      }
      await env.DB.prepare("INSERT OR IGNORE INTO signal_history(user_id,symbol,action,confidence,price,trend,rsi,reason,candle_time) VALUES(?,?,?,?,?,?,?,?,?)").bind(identity.id,pair,signal.action,signal.confidence,last.close,signal.trend||"Unknown",signal.rsi??null,signal.reason,last.datetime).run();
      const tradeLevels=buildTradeLevels(signal,signalCandles,pair);
      return json({symbol:pair,price:last.close,candles:chartCandles,chartInterval,signalInterval:"5m",signal,tradeLevels,source:"BiQuote",updatedAt:new Date().toISOString()});
    } catch(e) { return json({error:"Unable to retrieve market data: "+e.message},502); }
  }
  return json({error:"Not found"},404);
}
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(url.pathname.startsWith("/api/")) {
      try { return await api(request,env); }
      catch(error) { console.error("API error",error); return json({error:"Unexpected server error"},500); }
    }
    return env.ASSETS.fetch(request);
  }
};
