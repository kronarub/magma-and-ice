module.exports=({S,T,feet,col})=>{
const w=f=>({wait:f}),at=(t,c0,c1,fr)=>()=>col(t)>=c0&&col(t)<=c1&&feet(t)===fr&&S.heroes[t].onGround;
const rest=(i,y)=>()=>S.plats[i].y>=y*T-1;
return{
 magma:[w(()=>col('ice')>=3&&col('ice')<=5),[17,15],w(()=>feet('ice')===10&&col('ice')>=6),[22,15],w(rest(1,14)),[25,14],w(()=>feet('magma')===10),[22,10],
   w(rest(2,9)),[20,9],w(()=>feet('magma')===5),[18,5],w(at('ice',19,21,9)),[16,5],w(()=>feet('ice')===5),[20,9],[25,14],[28,15],w(at('ice',14,16,10)),[25,14],w(()=>feet('magma')===10),[22,10],w(rest(2,9)),[20,9],w(()=>feet('magma')===5),[18,5],w(at('ice',19,21,9)),[16,5],w(()=>feet('ice')===5),[2,5]],
 ice:[[4,14],w(()=>feet('ice')===10),[7,10],[17,10],w(at('magma',24,26,14)),w(()=>feet('magma')===10&&col('magma')<=23),[18,10],w(at('magma',19,21,9)),[23,10],w(()=>feet('magma')===5),[22,10],w(rest(2,9)),[20,9],w(()=>feet('ice')===5),[20,9],[1,10],[7,10],[15,10],w(at('magma',24,26,14)),[17,10],w(()=>feet('magma')===10&&col('magma')<=23),[18,10],w(at('magma',19,21,9)),[23,10],w(()=>feet('magma')===5),[22,10],w(rest(2,9)),[20,9],w(()=>feet('ice')===5),[3,5]],
}};
