module.exports=({S,T,feet,col})=>{
const w=f=>({wait:f});
return{
 magma:[[26,11],[22,10],[4,10],w(()=>feet('magma')===5&&S.heroes.magma.onGround),[13,5]],
 ice:[[26,11],[22,10],w(()=>Math.abs(S.heroes.magma.x/T-4.4)<1.2&&feet('magma')===10),[8,10],w(()=>S.levers.l1),[20,8],[17,6],[14,5]],
}};
