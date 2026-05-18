module.exports = async function handler(req,res){
res.setHeader("Content-Type","application/json; charset=utf-8");
res.setHeader("Access-Control-Allow-Origin","*");
const url = req.query.url || "https://production-superbet-offer-br.freetls.fastly.net/v3/subscription/pt-BR/live";
try{
 const r = await fetch(url,{headers:{accept:"text/event-stream,application/json,text/plain,*/*",origin:"https://superbet.bet.br",referer:"https://superbet.bet.br/","user-agent":"Mozilla/5.0"}});
 if(!r.ok) throw new Error("Superbet HTTP "+r.status);
 const reader=r.body.getReader(), dec=new TextDecoder(); let text="", start=Date.now();
 while(Date.now()-start<4500){const x=await reader.read().catch(()=>({done:true})); if(x.done)break; text+=dec.decode(x.value,{stream:true}); if(text.length>2500000)break}
 try{reader.cancel()}catch{}
 const payloads=[];
 for(const block of String(text).split(/\n\s*\n/)){const lines=block.split(/\r?\n/).filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trim()); if(lines.length){try{payloads.push(JSON.parse(lines.join("\n")))}catch{}}}
 function walk(o,cb,p="",d=0){if(!o||typeof o!=="object"||d>12)return;cb(o,p); if(Array.isArray(o)){o.forEach((x,i)=>walk(x,cb,p+"["+i+"]",d+1));return} for(const[k,v]of Object.entries(o)) if(v&&typeof v==="object")walk(v,cb,p?p+"."+k:k,d+1)}
 function first(...v){return v.find(x=>x!==undefined&&x!==null&&x!=="")??null}
 function num(v){const n=Number(String(v??"").replace(",","."));return Number.isFinite(n)?n:null}
 function name(x){return first(x?.name,x?.caption,x?.label,x?.displayName,x?.title,x?.value,x?.text)}
 function mainId(o,p){return String(first(o.event_id,o.eventId,o.id,o.fixture_id,o.fixtureId,o.match_id,o.matchId,o.fixture?.id,o.fixture?.event_id,p))}
 function merge(t,s){if(!s||typeof s!=="object")return t;if(Array.isArray(s)){t.__arrays=(t.__arrays||[]).concat(s);return t}for(const[k,v]of Object.entries(s)){if(v&&typeof v==="object"&&!Array.isArray(v))t[k]=merge(t[k]||{},v);else if(t[k]===undefined||t[k]===null||t[k]==="")t[k]=v}return t}
 const teamsList=["Atlanta Hawks","Boston Celtics","Brooklyn Nets","Charlotte Hornets","Chicago Bulls","Cleveland Cavaliers","Dallas Mavericks","Denver Nuggets","Detroit Pistons","Golden State Warriors","Houston Rockets","Indiana Pacers","Los Angeles Lakers","Miami Heat","Minnesota Timberwolves","New York Knicks","Oklahoma City Thunder","Phoenix Suns","Toronto Raptors"];
 function strings(o){const a=[];walk(o,x=>{for(const v of Object.values(x))if(typeof v==="string"&&v.length>2&&v.length<180)a.push(v)});return [...new Set(a)]}
 function findTeams(o){const txt=strings(o).join(" | ");return teamsList.filter(t=>new RegExp(t,"i").test(txt))}
 const groups=new Map();
 for(const p of payloads){walk(p,(o,path)=>{if(!o||typeof o!=="object")return;const rel=("fixture" in o||"inplay_stats" in o||"markets" in o||"event_id" in o||"eventId" in o||"fixture_id" in o);if(!rel)return;const id=mainId(o,path);if(!id)return;if(!groups.has(id))groups.set(id,{id,obj:{},paths:[]});const g=groups.get(id);merge(g.obj,o);g.paths.push(path)})}
 function extract(g){
  const o=g.obj, fixture=o.fixture||o.event||o.match||o, stats=o.inplay_stats||o.stats||o.score||o, arr=[fixture?.competitors,fixture?.participants,o?.competitors,o?.participants].find(Array.isArray);
  let home=arr&&arr[0]?name(arr[0]):first(name(fixture?.home),name(fixture?.homeTeam),o.homeTeam,o.home);
  let away=arr&&arr[1]?name(arr[1]):first(name(fixture?.away),name(fixture?.awayTeam),o.awayTeam,o.away);
  const found=findTeams(o); if(!home&&found[0])home=found[0]; if(!away&&found[1])away=found[1];
  let homeScore=num(first(stats.home_score,stats.homeScore,stats.scoreHome,o.homeScore,o.scoreHome)), awayScore=num(first(stats.away_score,stats.awayScore,stats.scoreAway,o.awayScore,o.scoreAway)), homeQ1=num(first(stats.home_q1,stats.homeQ1,stats.q1Home,o.homeQ1,o.q1Home));
  let odd=null,line=null,totalLine=null,homeLine=null,awayLine=null;
  walk(o,x=>{const od=num(first(x.odd,x.odds,x.price,x.value,x.decimalOdds,x.coefficient,x.displayOdds)); const ln=num(first(x.line,x.point,x.total,x.handicap,x.spread,x.threshold,x.argument)); const lab=String(first(x.name,x.caption,x.marketName,x.outcomeName,x.label,x.description,x.type,"")).toLowerCase(); if(ln&&lab.includes("total"))totalLine??=ln; if(ln&&(lab.includes("home")||lab.includes("casa")))homeLine??=ln; if(ln&&(lab.includes("away")||lab.includes("fora")))awayLine??=ln; if(od&&od>1.01&&od<20&&(lab.includes("over")||lab.includes("acima")||lab.includes("total")||ln)){ if(!odd||Math.abs(od-1.72)<Math.abs(odd-1.72)){odd=od;line=ln}}});
  let homeProjection=homeLine?Math.round(homeLine+4):(homeQ1?Math.round(homeQ1*4):null), awayProjection=awayLine?Math.round(awayLine+4):null, totalProjection=totalLine?Math.round(totalLine+8):(homeProjection&&awayProjection?homeProjection+awayProjection:null);
  return {id:g.id,home:home||"Evento Superbet",away:away||"Aguardando nome",competition:first(fixture?.competition?.name,fixture?.competitionName,o.competitionName,o.tournamentName,"Superbet E-Sport Basquete"),period:first(stats.period,stats.currentPeriod,o.period,o.status,"Ao vivo"),homeScore,awayScore,homeQ1,teamTotalOdd:odd,teamTotalLine:line,totalLine,homeLine,awayLine,totalProjection,homeProjection,awayProjection};
 }
 const games=[...groups.values()].map(extract).filter(g=>g.id||g.teamTotalOdd||g.home!=="Evento Superbet").slice(0,150);
 res.end(JSON.stringify({connected:true,provider:"v17-premium-real",games,debug:{bytes:text.length,payloads:payloads.length,groups:groups.size,games:games.length}}));
}catch(e){res.statusCode=500;res.end(JSON.stringify({connected:false,games:[],error:e.message}))}
}