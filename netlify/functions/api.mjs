import crypto from 'node:crypto';
import {getStore} from '@netlify/blobs';
const bank={Food:[['Pizza','Burger'],['Pancakes','Waffles'],['Pasta','Noodles'],['Taco','Burrito']],Sports:[['Football','Rugby'],['Tennis','Badminton'],['Cricket','Baseball']],Space:[['Mars','Venus'],['Saturn','Jupiter'],['Rocket','Spaceship']],Christmas:[['Santa','Elf'],['Santa','Reindeer'],['Santa','Sleigh'],['Santa','Father Christmas'],['Christmas Tree','Wreath'],['Present','Stocking']],Halloween:[['Ghost','Skeleton'],['Pumpkin','Lantern'],['Witch','Vampire']],Easter:[['Easter Bunny','Rabbit'],['Easter Egg','Chocolate Egg'],['Chick','Duckling']],Thanksgiving:[['Turkey','Chicken'],['Pumpkin Pie','Apple Pie'],['Stuffing','Gravy']],Animals:[['Lion','Tiger'],['Wolf','Fox'],['Eagle','Hawk']],Technology:[['Phone','Tablet'],['Laptop','Desktop'],['Keyboard','Mouse']]};
const rand=n=>crypto.randomInt(n);const token=()=>crypto.randomBytes(24).toString('hex');
function send(res,status,data){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data))}
function error(res,message,status=400){send(res,status,{error:message})}
function snapshot(r,p){const reveal=r.phase==='results';return {code:r.code,phase:r.phase,host:p.host,me:p.id,players:r.players.map(x=>({id:x.id,name:x.name,score:x.score,voted:r.phase==='vote'&&Object.hasOwn(r.votes,x.id)})),mode:r.mode,category:r.category,round:r.round,word:r.phase==='lobby'?null:reveal?null:p.imposter?(r.mode==='classic'?'NO WORD':r.alt):r.word,role:r.phase==='lobby'||r.mode==='hidden'||reveal?null:(p.imposter?'Imposter':'Normal'),order:r.phase==='lobby'?[]:r.order.map(id=>r.players.find(x=>x.id===id)?.name).filter(Boolean),result:reveal?r.result:null}}
function update(r){r.updated=Date.now()}
function action(r,p,op,data){if(op==='start'){if(!p.host)throw Error('Only the host can start.');if(r.players.length<3)throw Error('At least 3 players required.');if(r.phase!=='lobby'&&r.phase!=='results')throw Error('Finish this round first.');const count=Math.min(Math.max(1,Number(data.count)||1),r.players.length-2);r.mode=['classic','undercover','hidden'].includes(data.mode)?data.mode:'hidden';r.category=Object.hasOwn(bank,data.category)?data.category:'Food';let pair=bank[r.category][rand(bank[r.category].length)];if(rand(2))pair=[...pair].reverse();[r.word,r.alt]=pair;r.players.forEach(x=>{x.imposter=false});const ids=r.players.map(x=>x.id);for(let i=ids.length-1;i>0;i--){let j=rand(i+1);[ids[i],ids[j]]=[ids[j],ids[i]]}ids.slice(0,count).forEach(id=>r.players.find(x=>x.id===id).imposter=true);r.order=[...ids];if(r.mode!=='hidden'){const normal=r.order.find(id=>!r.players.find(x=>x.id===id).imposter);r.order=[normal,...r.order.filter(id=>id!==normal)]}r.votes={};r.round++;r.phase='clues';r.result=null;return}
if(op==='voteStart'){if(!p.host||r.phase!=='clues')throw Error('Only the host can open voting after clues.');r.votes={};r.phase='vote';return}
if(op==='vote'){if(r.phase!=='vote')throw Error('Voting is not open.');const target=data.target;if(target!==null&&(!r.players.some(x=>x.id===target)||target===p.id))throw Error('Invalid vote.');r.votes[p.id]=target;return}
if(op==='finish'){if(!p.host||r.phase!=='vote')throw Error('Only the host can finish voting.');if(Object.keys(r.votes).length!==r.players.length)throw Error('Waiting for everyone to vote.');const counts={};for(const target of Object.values(r.votes))if(target)counts[target]=(counts[target]||0)+1;const max=Math.max(0,...Object.values(counts));const tied=Object.keys(counts).filter(id=>counts[id]===max);const eliminated=tied.length===1?tied[0]:null;const caught=eliminated&&r.players.find(x=>x.id===eliminated).imposter;for(const voter of r.players){if(r.votes[voter.id]&&r.players.find(x=>x.id===r.votes[voter.id]).imposter)voter.score+=3;if(caught&&!voter.imposter)voter.score+=4;if(!caught&&voter.imposter)voter.score+=5}r.result={eliminated:eliminated?r.players.find(x=>x.id===eliminated).name:null,caught:!!caught,normalWord:r.word,imposterWord:r.mode==='classic'?'No word':r.alt,imposters:r.players.filter(x=>x.imposter).map(x=>x.name),votes:r.players.map(x=>({name:x.name,target:r.votes[x.id]?r.players.find(y=>y.id===r.votes[x.id]).name:'Skipped'}))};r.phase='results';return}
throw Error('Unknown action.')}

const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const fail=(message,status=400)=>json({error:message},status);
export default async function handler(request){
 if(request.method!=='POST')return fail('Method not allowed',405);
 try{
  const d=await request.json();
  const store=getStore({name:'imposter-rooms',consistency:'strong'});
  if(d.op==='create'){
   const name=String(d.name||'').trim().slice(0,28);
   if(!name)return fail('Enter your name.');
   for(let attempt=0;attempt<12;attempt++){
    const code=String(crypto.randomInt(100000,1000000));
    const id=token();
    const r={code,players:[{id,name,host:true,score:0,imposter:false}],phase:'lobby',round:0,mode:'hidden',category:'Food',votes:{},order:[],result:null,updated:Date.now()};
    const {modified}=await store.setJSON(code,r,{onlyIfNew:true});
    if(modified)return json({code,id});
   }
   return fail('Could not create a room. Try again.',503);
  }
  const code=String(d.code||'');
  if(!/^[0-9]{6}$/.test(code))return fail('Enter a six-digit room code.');
  for(let attempt=0;attempt<5;attempt++){
   const entry=await store.getWithMetadata(code,{type:'json',consistency:'strong'});
   if(!entry)return fail('Room not found or expired.',404);
   const r=entry.data;
   if(Date.now()-r.updated>4*60*60*1000)return fail('Room expired.',404);
   let p;
   if(d.op==='join'){
    const name=String(d.name||'').trim().slice(0,28);
    if(r.phase!=='lobby')return fail('This game has already started.');
    if(!name||r.players.some(x=>x.name.toLowerCase()===name.toLowerCase()))return fail('Enter a unique player name.');
    if(r.players.length>=20)return fail('Room full.');
    p={id:token(),name,host:false,score:0,imposter:false};r.players.push(p);
   }else{
    p=r.players.find(x=>x.id===d.id);
    if(!p)return fail('Invalid player session.',403);
    if(d.op==='state')return json(snapshot(r,p));
    try{action(r,p,d.op,d)}catch(e){return fail(e.message)}
   }
   update(r);
   const result=await store.setJSON(code,r,{onlyIfMatch:entry.etag});
   if(result.modified)return json(d.op==='join'?{code,id:p.id}:snapshot(r,p));
  }
  return fail('Room was busy. Please retry.',409);
 }catch(e){console.error('Room request failed',e);return fail('Request could not be completed.',500)}
}
