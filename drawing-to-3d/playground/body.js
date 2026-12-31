// Makes any two-legged character fit the walking engine: he is measured in human size (legs as long as a grown person's),
// his arms hang down as far as his belly allows, and balls of the right thickness stand in for his body.
import {sub,add,mul,len,norm,rot,qmul} from './engine.js';
export const HIP=.94,ARM=13*Math.PI/180;
export function fit(rig){
  const at=Object.fromEntries(rig.bones.map(b=>[b.name,b])),k=HIP/at.thighL.p[1],P=n=>mul(at[n].p,k),box=n=>at[n].lo?{lo:mul(at[n].lo,k),hi:mul(at[n].hi,k),r:(at[n].r||0)*k}:null,J={},turn={};
  for(const b of rig.bones)J[b.name]=P(b.name);
  // arms: from the drawn pose down to a resting one, without the hands going into the body
  for(const[s,g]of[['L',1],['R',-1]]){const a=J['arm'+s],h=J['hand'+s],d=sub(h,a),now=Math.atan2(d[0]*g,-d[1]),l=Math.hypot(d[0],d[1]),th=(box('hand'+s)||{r:.05}).r;let to=Math.min(now,ARM);
    for(;to<now;to+=.02){const y=a[1]-Math.cos(to)*l,x=Math.abs(a[0])+Math.sin(to)*l;if(['pelvis','spine'].every(n=>{const b=box(n);return!b||y<b.lo[1]-.05||x>b.hi[0]+th*.9}))break}
    const q=[0,0,Math.sin((to-now)*g/2),Math.cos((to-now)*g/2)];turn['arm'+s]=turn['fore'+s]=turn['hand'+s]=q;for(const n of['fore','hand'])J[n+s]=add(a,rot(q,sub(J[n+s],a)))}
  const S={},ball=(x,y,z,r)=>({p:[x,y,z],r}),mid=(a,b,t)=>add(mul(a,1-t),mul(b,t));
  for(const n of['pelvis','spine','chest','head']){const b=box(n);if(!b)continue;const c=mul(add(b.lo,b.hi),.5),h=mul(sub(b.hi,b.lo),.5);
    if(n==='head'){const r=Math.min(h[0],h[1],h[2])*.95;S[n]=[ball(0,b.lo[1]+r,c[2],r),ball(0,Math.max(b.hi[1]-r,b.lo[1]+r),c[2],r)]}
    else{const r=Math.max(.09,Math.min(h[0],h[2])*.92),e=Math.max(0,h[0]-r);S[n]=[ball(e,c[1],c[2],r),ball(-e,c[1],c[2],r)]}}
  for(const s of['L','R']){const chain=(n,m,r,ts)=>{S[n+s]=ts.map(t=>{const q=mid(J[n+s],J[m+s],t);return ball(...q,r)})},R=(n,d)=>Math.min(d*1.8,Math.max(d*.7,(box(n+s)||{r:d}).r));
    chain('arm','fore',R('arm',.062),[.3,.65,1]);chain('fore','hand',R('fore',.052),[.35,.7,1]);chain('thigh','shin',R('thigh',.082),[.25,.6,.95]);chain('shin','foot',R('shin',.062),[.25,.6,.85]);
    const d=norm(sub(J['hand'+s],J['fore'+s])),r=R('hand',.05);S['hand'+s]=[ball(...add(J['hand'+s],mul(d,r)),r)]}
  const f=box('footL'),a=J.footL,toe=f?Math.max(.1,f.hi[2]-a[2]-.03):.17,heel=f?Math.min(-.04,f.lo[2]-a[2]+.03):-.07,w=f?Math.max(.03,Math.min(.09,(f.hi[0]-f.lo[0])/2-.03)):.04;
  for(const s of['L','R']){const a=J['foot'+s];S['foot'+s]=[ball(a[0]+w,.031,a[2]+heel,.03),ball(a[0]-w,.031,a[2]+heel,.03),ball(a[0]+w,.031,a[2]+toe,.03),ball(a[0]-w,.031,a[2]+toe,.03),ball(a[0],.09,a[2]+.06,.055)]}
  return{k,turn,rig:{bones:rig.bones.map(b=>({name:b.name,parent:b.parent,p:J[b.name]}))},opt:{shapes:S,toe:Math.min(toe,.34),heel:Math.max(heel,-.13)}}}
