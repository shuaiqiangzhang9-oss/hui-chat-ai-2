Page({
 data:{room:'',seat:0,hand:[],selected:{},players:[],turn:0,turnLabel:'等待',message:'牌局已连接'},
 onLoad(){
  const app=getApp();this.setData({room:app.globalData.room,seat:app.globalData.seat,hand:app.globalData.hand});
  const ws=app.globalData.socket;
  ws.onMessage(({data})=>{
   let m;try{m=JSON.parse(data)}catch(e){return}
   if(m.type==='hand')this.setData({hand:m.hand,selected:{}});\n   if(m.type==='state')this.setData({players:m.players,turn:m.turn,turnLabel:`${m.turn+1}号位`,message:m.message||''});
   if(m.type==='error')wx.showToast({title:m.message,icon:'none'});
   if(m.type==='over')wx.showModal({title:'本局结束',content:`${m.winner+1}号位获胜`,showCancel:false});
  });
 },
 toggle(e){const i=e.currentTarget.dataset.index,s={...this.data.selected};s[i]=!s[i];this.setData({selected:s});},
 play(){
  const ids=Object.keys(this.data.selected).filter(k=>this.data.selected[k]).map(Number);
  if(!ids.length)return wx.showToast({title:'请先选择手牌',icon:'none'});
  const cards=ids.map(i=>this.data.hand[i]);
  getApp().globalData.socket.send({data:JSON.stringify({type:'play',cards})});
  const h=this.data.hand.slice();ids.sort((a,b)=>b-a).forEach(i=>h.splice(i,1));
  this.setData({hand:h,selected:{}});
 },
 pass(){getApp().globalData.socket.send({data:JSON.stringify({type:'pass'})});}
});
