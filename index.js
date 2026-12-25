const WebSocket = require('ws');
const { randomUUID } = require('crypto');

const PORT = process.env.PORT || 3000;
const wss = new WebSocket.Server({ host: '0.0.0.0', port: PORT });
const waiting = [];
const rooms = new Map();
const sockets = new Map();

function send(ws, type, data={}) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({type, ...data}));
}
function broadcast(room, type, data={}) {
  room.players.forEach(p => send(p.ws, type, data));
}
function shuffledDeck() {
  const deck=[];
  for (let v=3; v<=15; v++) for (const s of ['♠','♥','♣','♦']) deck.push({v,s});
  deck.push({v:16,s:'',joker:'小王'},{v:17,s:'',joker:'大王'});
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
  return deck;
}
function sortHand(h){h.sort((a,b)=>a.v-b.v || '♠♥♣♦'.indexOf(a.s)-'♠♥♣♦'.indexOf(b.s));}
function publicState(room) {
  return room.players.map((p,i)=>({seat:i,name:p.name,count:p.hand.length,online:p.ws.readyState===WebSocket.OPEN}));
}
function startRoom(players) {
  const deck=shuffledDeck(), room={id:Math.random().toString(36).slice(2,8).toUpperCase(),players:[],turn:0,last:null,lastSeat:-1,passes:0,over:false};
  players.forEach((ws,i)=>{
    const p={ws,id:randomUUID(),name:`玩家${i+1}`,hand:deck.slice(i*17,(i+1)*17)};
    sortHand(p.hand); room.players.push(p); sockets.set(ws,{room,seat:i});
  });
  room.bottom=deck.slice(51); room.landlord=0; room.players[0].hand.push(...room.bottom); sortHand(room.players[0].hand);
  rooms.set(room.id,room);
  room.players.forEach((p,i)=>send(p.ws,'joined',{roomId:room.id,seat:i,hand:p.hand,landlord:0,turn:0,players:publicState(room)}));
  broadcast(room,'state',{players:publicState(room),turn:0,last:null,lastSeat:-1,message:'牌局开始：原型模式由1号位先手地主。'});
}
function rank(cards) {
  if(!cards.length) return null;
  const vals=cards.map(c=>c.v).sort((a,b)=>a-b), n=vals.length, counts={};
  vals.forEach(v=>counts[v]=(counts[v]||0)+1);
  const groups=Object.entries(counts).map(([v,c])=>({v:+v,c})).sort((a,b)=>b.c-a.c||b.v-a.v);
  const uniq=Object.keys(counts).length;
  let type='',main=0,kind=1;
  if(n===1){type='单张';main=vals[0];}
  else if(n===2&&uniq===1){type='对子';main=vals[0];}
  else if(n===2&&vals[0]===16&&vals[1]===17){type='王炸';main=99;kind=3;}
  else if(n===3&&uniq===1){type='三张';main=vals[0];}
  else if(n===4&&uniq===1){type='炸弹';main=vals[0];kind=2;}
  else if(n===4&&groups[0].c===3){type='三带一';main=groups[0].v;}
  else if(n===5&&groups[0].c===3){type='三带二';main=groups[0].v;}
  else if(n>=5&&uniq===n&&vals.at(-1)<=14&&vals.every((v,i)=>!i||v===vals[i-1]+1)){type='顺子';main=vals.at(-1);}
  else return null;
  return {type,main,n,kind};
}
function beats(a,b){if(!b)return true;if(a.kind!==b.kind)return a.kind>b.kind;if(a.n!==b.n)return false;return a.main>b.main;}
function removeCards(hand,cards) {
  const copy=hand.slice();
  for(const c of cards){const i=copy.findIndex(x=>x.v===c.v&&x.s===c.s);if(i<0)return null;copy.splice(i,1);}
  return copy;
}
function nextTurn(room){room.turn=(room.turn+1)%3;}
function publish(room,message='') {
  broadcast(room,'state',{players:publicState(room),turn:room.turn,last:room.last,lastSeat:room.lastSeat,message});
}
function handlePlay(room,seat,msg) {
  if(room.over||seat!==room.turn)return;
  const p=room.players[seat],cards=msg.cards;
  if(!Array.isArray(cards)||cards.length<1||cards.length>20)return send(p.ws,'error',{message:'请选择有效的牌。'});
  const remaining=removeCards(p.hand,cards);
  if(!remaining)return send(p.ws,'error',{message:'手牌校验失败。'});
  const combo=rank(cards);
  if(!combo)return send(p.ws,'error',{message:'暂不支持该牌型，或牌型不正确。'});
  if(room.lastSeat===seat && room.last)return send(p.ws,'error',{message:'当前由你领出，请开始新一轮。'});
  if(!beats(combo,room.last))return send(p.ws,'error',{message:'这手牌无法压过上一手。'});
  p.hand=remaining;send(p.ws,'hand',{hand:p.hand});room.last={...combo,cards};room.lastSeat=seat;room.passes=0;
  if(!p.hand.length){room.over=true;publish(room,`${p.name} 获胜！`);broadcast(room,'over',{winner:seat});return;}
  nextTurn(room);publish(room,`${p.name} 出了${combo.type}`);
}
function handlePass(room,seat) {
  if(room.over||seat!==room.turn||!room.last||room.lastSeat===seat)return;
  room.passes++;nextTurn(room);
  if(room.passes>=2){room.last=null;room.lastSeat=-1;room.passes=0;}
  publish(room,room.last?'玩家选择不要':'新一轮开始');
}
wss.on('connection',ws=>{
  send(ws,'hello',{message:'欢迎来到锦绣斗地主'});
  ws.on('message',raw=>{
    let msg;try{msg=JSON.parse(raw.toString());}catch{return send(ws,'error',{message:'消息格式错误'});}
    if(msg.type==='match'){
      if(waiting.includes(ws))return;
      waiting.push(ws);send(ws,'queue',{count:waiting.length});
      while(waiting.length>=3){const group=waiting.splice(0,3);startRoom(group);}
    } else {
      const info=sockets.get(ws);if(!info)return;
      if(msg.type==='play')handlePlay(info.room,info.seat,msg);
      if(msg.type==='pass')handlePass(info.room,info.seat);
    }
  });
  ws.on('close',()=>{
    const i=waiting.indexOf(ws);if(i>=0)waiting.splice(i,1);
    const info=sockets.get(ws);if(info){const room=info.room;broadcast(room,'state',{players:publicState(room),turn:room.turn,last:room.last,lastSeat:room.lastSeat,message:'有玩家断线；当前原型尚未实现断线续局。'});sockets.delete(ws);}
  });
});
console.log(`Jinxiu Dou Dizhu prototype listening on ${PORT}`);
