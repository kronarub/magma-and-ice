module.exports=({S,T,feet,col})=>{
const w=f=>({wait:f}),at=(t,c0,c1,fr)=>()=>col(t)>=c0&&col(t)<=c1&&feet(t)===fr&&S.heroes[t].onGround;
const open=(i,y)=>()=>S.plats[i].y>=y*T-1;
return{
 magma:[[6,15],w(at('ice',12,12,15)),[10,15],w(at('ice',12,12,15)),
   [16,15],w(at('ice',22,22,15)),[21,15],[28,11],[24,10],[21,10],w(at('ice',15,15,10)),[16,10],
   [11,10],w(at('ice',5,5,10)),[3,9],w(()=>feet('magma')===5),[9,5],w(at('ice',2,4,9)),[7,5],w(()=>feet('ice')===5&&col('ice')>=5),[12,5],w(at('ice',18,18,5)),[26,5]],
 ice:[w(at('magma',6,6,15)),w(open(0,15)),[12,15],w(at('magma',10,10,15)),
   [12,15],w(at('magma',16,16,15)),w(open(1,15)),[22,15],w(at('magma',21,21,15)),
   [28,11],[24,10],w(at('magma',21,21,10)),w(open(2,11)),[15,10],w(at('magma',11,11,10)),w(open(3,11)),[5,10],w(at('magma',2,4,9)),
   [6,10],w(()=>feet('magma')===5),[7,10],w(()=>S.plats[4].y>=9*T-1),[3,9],w(()=>feet('ice')===5),[6,5],w(at('magma',12,12,5)),[18,5],w(at('magma',22,29,5)),[27,5]],
}};
