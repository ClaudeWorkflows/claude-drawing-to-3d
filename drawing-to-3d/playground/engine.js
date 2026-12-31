// Push-around engine. No libraries. Give it a list of joints and it makes a body
// that stands, walks, runs, catches itself, falls and gets up again.
// Units: metres, kilograms, seconds. y is up, the character looks along +z, +x is his left.

/* ---------- small maths ---------- */
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const mad=(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], len=a=>Math.hypot(a[0],a[1],a[2]);
export const norm=a=>{const l=len(a);return l>1e-9?mul(a,1/l):[0,0,0]}, lerp=(a,b,t)=>a+(b-a)*t, clamp=(x,a,b)=>x<a?a:x>b?b:x;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}, vlerp=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
export const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
export const qinv=q=>[-q[0],-q[1],-q[2],q[3]], qnorm=q=>{const l=1/Math.hypot(q[0],q[1],q[2],q[3]);return[q[0]*l,q[1]*l,q[2]*l,q[3]*l]};
export const rot=(q,v)=>{const x=q[0],y=q[1],z=q[2],w=q[3],a=2*(y*v[2]-z*v[1]),b=2*(z*v[0]-x*v[2]),c=2*(x*v[1]-y*v[0]);return[v[0]+w*a+y*c-z*b,v[1]+w*b+z*a-x*c,v[2]+w*c+x*b-y*a]};
export const irot=(q,v)=>rot([-q[0],-q[1],-q[2],q[3]],v);
export const qexp=r=>{const a=len(r);if(a<1e-7)return qnorm([r[0]/2,r[1]/2,r[2]/2,1]);const s=Math.sin(a/2)/a;return[r[0]*s,r[1]*s,r[2]*s,Math.cos(a/2)]};
export const qlog=q=>{const s=q[3]<0?-1:1,l=Math.hypot(q[0],q[1],q[2]);if(l<1e-7)return[2*s*q[0],2*s*q[1],2*s*q[2]];const a=2*Math.atan2(l,q[3]*s)/l*s;return[q[0]*a,q[1]*a,q[2]*a]};
export const slerp=(a,b,t)=>qnorm(qmul(qexp(mul(qlog(qmul(b,qinv(a))),t)),a));
const qyaw=y=>[0,Math.sin(y/2),0,Math.cos(y/2)], wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// rotation that takes (dir0, pole0) onto (dir1, pole1)
const basis=(d,p)=>{const y=norm(d),x=norm(cross(y,p));return[x,y,cross(x,y)]};
const qbasis=(d0,p0,d1,p1)=>{const A=basis(d0,p0),B=basis(d1,p1),m=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)m.push(B[0][i]*A[0][j]+B[1][i]*A[1][j]+B[2][i]*A[2][j]);
  const[a,b,c,d,e,f,g,h,k]=m,t=a+e+k;let q;if(t>0){const s=.5/Math.sqrt(t+1);q=[(h-f)*s,(c-g)*s,(d-b)*s,.25/s]}else if(a>e&&a>k){const s=2*Math.sqrt(1+a-e-k);q=[.25*s,(b+d)/s,(c+g)/s,(h-f)/s]}else if(e>k){const s=2*Math.sqrt(1+e-a-k);q=[(b+d)/s,.25*s,(f+h)/s,(c-g)/s]}else{const s=2*Math.sqrt(1+k-a-e);q=[(c+g)/s,(f+h)/s,.25*s,(d-b)/s]}return qnorm(q)};

/* ---------- rigid bodies ---------- */
export class Body{
  constructor(o){Object.assign(this,{x:[0,0,0],q:[0,0,0,1],v:[0,0,0],w:[0,0,0],m:1,I:[1,1,1],shapes:[],mu:.7,e:0,drag:.05,f:[0,0,0],tq:[0,0,0],sleep:0,asleep:false},o);
    this.im=this.m>0?1/this.m:0;this.iI=this.m>0?this.I.map(i=>1/i):[0,0,0];this.xp=[...this.x];this.qp=[...this.q];this.R=this.box?len(this.box):this.shapes.reduce((r,s)=>Math.max(r,len(s.o)+s.r),0)}
  iw(v){const a=irot(this.q,v);return rot(this.q,[a[0]*this.iI[0],a[1]*this.iI[1],a[2]*this.iI[2]])}
  wp(l){return add(this.x,rot(this.q,l))}
  vel(r){return add(this.v,cross(this.w,r))}
  weight(r,n){const c=cross(r,n);return this.im+dot(c,this.iw(c))}
  turn(d){const q=this.q,k=qmul([d[0],d[1],d[2],0],q);this.q=qnorm([q[0]+.5*k[0],q[1]+.5*k[1],q[2]+.5*k[2],q[3]+.5*k[3]])}
  movePos(p,r){if(!this.im)return;this.x=mad(this.x,p,this.im);this.turn(this.iw(cross(r,p)))}
  kick(p,r){if(!this.im)return;this.v=mad(this.v,p,this.im);this.w=add(this.w,this.iw(cross(r,p)))}
  wake(){this.asleep=false;this.sleep=0}
}
const boxInertia=(m,h)=>[m/3*(h[1]**2+h[2]**2),m/3*(h[0]**2+h[2]**2),m/3*(h[0]**2+h[1]**2)];

export class World{
  constructor(){this.bodies=[];this.joints=[];this.g=9.81;this.steps=10;this.hits=[];this.self=[];this.beforeStep=null;this.t=0}
  addBox(p,h,density=70,o={}){const m=8*h[0]*h[1]*h[2]*density,s=[];for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)if(Math.abs(i)+Math.abs(j)+Math.abs(k)>1)s.push({o:[i*(h[0]-.012),j*(h[1]-.012),k*(h[2]-.012)],r:.012});
    const b=new Body({x:p,m,I:boxInertia(m,h),box:h,shapes:s,mu:.6,kind:'box',...o});this.bodies.push(b);return b}
  addBall(p,r,m,o={}){const b=new Body({x:p,m,I:[1,1,1].map(()=>.4*m*r*r),shapes:[{o:[0,0,0],r}],mu:.5,e:.45,kind:'ball',...o});this.bodies.push(b);return b}
  remove(b){this.bodies=this.bodies.filter(x=>x!==b)}
  pairs(){const P=[],B=this.bodies;for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],b=B[j];if(a.char&&a.char===b.char)continue;const sp=(len(a.v)+len(b.v))*.034+.03,d=sub(a.x,b.x);if(dot(d,d)<(a.R+b.R+sp)**2){
      if((a.asleep||!a.im)&&(b.asleep||!b.im))continue;if(a.asleep&&len(b.v)>.15)a.wake();if(b.asleep&&len(a.v)>.15)b.wake();P.push([a,b])}}
    for(const[a,b]of this.self){const md=a.char.mode;if(md==='rise'||md==='stand'&&/thigh|shin|foot/.test(a.name)&&/shin|foot|thigh/.test(b.name))continue;const d=sub(a.x,b.x);if(dot(d,d)<(a.R+b.R+.05)**2)P.push([a,b])}return P}
  frame(dt){const P=this.pairs(),n=this.steps,h=dt/n;this.hits=[];for(let i=0;i<n;i++)this.sub(h,P);
    for(const b of this.bodies){b.f=[0,0,0];b.tq=[0,0,0];if(!b.char&&b.im){if(dot(b.v,b.v)+dot(b.w,b.w)*.05<.004){b.sleep+=dt;if(b.sleep>.6){b.asleep=true;b.v=[0,0,0];b.w=[0,0,0]}}else b.sleep=0}}this.t+=dt}
  sub(h,P){
    const B=this.bodies;if(this.beforeStep)this.beforeStep(h);
    for(const b of B){b.xp=b.x;b.qp=b.q;if(!b.im||b.asleep)continue;const k=1-b.drag*h;b.v=[(b.v[0]+b.f[0]*b.im*h)*k,(b.v[1]+(b.f[1]*b.im-this.g)*h)*k,(b.v[2]+b.f[2]*b.im*h)*k];
      b.w=mul(add(b.w,mul(b.iw(b.tq),h)),k);const s=len(b.w);if(s>40)b.w=mul(b.w,40/s);const u=len(b.v);if(u>45)b.v=mul(b.v,45/u);b.x=mad(b.x,b.v,h);b.turn(mul(b.w,h))}
    for(const j of this.joints)j.solve(h);
    const C=[];
    for(const b of B){if(!b.im||b.asleep)continue;if(b.x[1]-b.R>.02)continue;for(const s of b.shapes){const c=b.wp(s.o);if(c[1]<s.r)this.contact(C,b,null,[c[0],c[1]-s.r,c[2]],[c[0],0,c[2]],[0,1,0],s.r-c[1],h)}}
    for(const[a,b]of P){if((a.asleep||!a.im)&&(b.asleep||!b.im))continue;if(a.box&&b.box){this.boxPts(C,a,b,h);this.boxPts(C,b,a,h)}else if(b.box)this.boxPts(C,a,b,h);else if(a.box)this.boxPts(C,b,a,h);
      else for(const s of a.shapes)for(const t of b.shapes){const p=a.wp(s.o),q=b.wp(t.o),d=sub(p,q),l=len(d),R=s.r+t.r;if(l<R&&l>1e-6){const n=mul(d,1/l);this.contact(C,a,b,mad(p,n,-s.r),mad(q,n,t.r),n,R-l,h)}}}
    for(const b of B){if(!b.im||b.asleep)continue;b.v=mul(sub(b.x,b.xp),1/h);const d=qmul(b.q,qinv(b.qp)),s=(d[3]<0?-2:2)/h;b.w=[d[0]*s,d[1]*s,d[2]*s]}
    for(const c of C)this.contactVel(c,h);
    for(const j of this.joints)j.damp(h)}
  boxPts(C,a,b,h){const H=b.box;for(const s of a.shapes){const p=a.wp(s.o),l=irot(b.q,sub(p,b.x));if(Math.abs(l[0])>H[0]+s.r||Math.abs(l[1])>H[1]+s.r||Math.abs(l[2])>H[2]+s.r)continue;
      const c=[clamp(l[0],-H[0],H[0]),clamp(l[1],-H[1],H[1]),clamp(l[2],-H[2],H[2])];let d=sub(l,c),L=len(d),n,pen;if(L>1e-6){if(L>=s.r)continue;n=mul(d,1/L);pen=s.r-L}else{let k=0,m=1e9;for(let i=0;i<3;i++){const g=H[i]-Math.abs(l[i]);if(g<m){m=g;k=i}}n=[0,0,0];n[k]=Math.sign(l[k])||1;c[k]=n[k]*H[k];pen=m+s.r}
      n=rot(b.q,n);this.contact(C,a,b,mad(p,n,-s.r),b.wp(c),n,pen,h)}}
  contact(C,a,b,pa,pb,n,d,h){
    const ra=sub(pa,a.x),rb=b?sub(pb,b.x):null,la=irot(a.q,ra),lb=b?irot(b.q,rb):null;let vr=a.vel(ra);if(b)vr=sub(vr,b.vel(rb));const vn=dot(vr,n);
    const wa=a.weight(ra,n),wb=b?b.weight(rb,n):0,W=wa+wb;if(!W)return;const L=Math.min(d,.9*d+.0002)/W,p=mul(n,L);a.movePos(p,ra);if(b)b.movePos(mul(p,-1),rb);
    // static friction: undo the sideways slip of this step if the grip allows it
    const mu=b?Math.sqrt(a.mu*b.mu):a.mu;let dp=sub(a.wp(la),add(a.xp,rot(a.qp,la)));if(b)dp=sub(dp,sub(b.wp(lb),add(b.xp,rot(b.qp,lb))));dp=mad(dp,n,-dot(dp,n));const s=len(dp);
    if(s>1e-7){const t=mul(dp,1/s),wt=a.weight(ra,t)+(b?b.weight(rb,t):0),Lt=s/wt;if(Lt<mu*L){const q=mul(t,-Lt);a.movePos(q,ra);if(b)b.movePos(mul(q,-1),rb)}}
    C.push({a,b,la,lb,n,vn,L,mu});
    if(vn<-1.2)this.hits.push({a,b,p:pa,n,v:-vn,j:-vn/W})}
  contactVel(c,h){const{a,b,n}=c,ra=rot(a.q,c.la),rb=b?rot(b.q,c.lb):null;let v=a.vel(ra);if(b)v=sub(v,b.vel(rb));const vn=dot(v,n),vt=mad(v,n,-vn),s=len(vt);let dv=[0,0,0];
    if(s>1e-6)dv=mul(vt,-Math.min(c.mu*c.L/h*(a.weight(ra,n)+(b?b.weight(rb,n):0)),s)/s);const e=c.vn<-.6?Math.max(a.e,b?b.e:0):0;dv=mad(dv,n,-vn+Math.max(-e*c.vn,0));if(vn>0&&e===0)dv=mad(dv,n,vn-Math.min(vn,.4));
    const l=len(dv);if(l<1e-7)return;const d=mul(dv,1/l),p=mul(d,l/(a.weight(ra,d)+(b?b.weight(rb,d):0)));a.kick(p,ra);if(b)b.kick(mul(p,-1),rb)}
}

/* ---------- a joint with a muscle in it ---------- */
export class Joint{
  constructor(a,b,at,lim,k,max){this.a=a;this.b=b;this.la=irot(a.q,sub(at,a.x));this.lb=irot(b.q,sub(at,b.x));this.lo=lim[0];this.hi=lim[1];this.k=k;this.max=max;this.goal=[0,0,0,1];this.gw=[0,0,0];this.pow=1;this.soft=0;this.I=.1;this.z=1.1}
  ang(phi,h,k,max){const t=len(phi);if(t<1e-6)return;const n=mul(phi,1/t),a=this.a,b=this.b,w=dot(n,a.iw(n))+dot(n,b.iw(n));let L=t/(w+(k?1/(k*h*h):0));if(max)L=Math.min(L,max*h*h);a.turn(mul(a.iw(n),-L));b.turn(mul(b.iw(n),L))}
  solve(h){const{a,b}=this;
    const qr=qmul(qinv(a.q),b.q),p=this.pow*(1-this.soft);if(p>.002)this.ang(rot(a.q,qlog(qmul(this.goal,qinv(qr)))),h,this.k*p,this.max*Math.max(p,.05));
    const q2=qmul(qinv(a.q),b.q),r=qlog(q2),c=[clamp(r[0],this.lo[0],this.hi[0]),clamp(r[1],this.lo[1],this.hi[1]),clamp(r[2],this.lo[2],this.hi[2])];if(c[0]!==r[0]||c[1]!==r[1]||c[2]!==r[2])this.ang(rot(a.q,qlog(qmul(qexp(c),qinv(q2)))),h,3000,0);
    for(let i=0;i<2;i++){const ra=rot(a.q,this.la),rb=rot(b.q,this.lb),d=sub(add(b.x,rb),add(a.x,ra)),l=len(d);if(l<1e-7)return;const n=mul(d,1/l),P=mul(n,l/(a.weight(ra,n)+b.weight(rb,n)));a.movePos(P,ra);b.movePos(mul(P,-1),rb)}}
  damp(h){const{a,b}=this,p=this.pow*(1-this.soft),d=sub(sub(b.w,a.w),mul(rot(a.q,this.gw),p)),l=len(d);if(l<1e-6)return;const n=mul(d,1/l),w=dot(n,a.iw(n))+dot(n,b.iw(n)),c=(2*this.z*Math.sqrt(this.k*p*this.I)+this.loose)*h,k=l*c/(1+c*w);a.w=add(a.w,mul(a.iw(n),k));b.w=sub(b.w,mul(b.iw(n),k))}
}

/* ---------- how people walk and run ----------
   Angles in degrees from the vertical, measured on people: thigh and knee while the foot is in the air (0 = toe leaves the ground,
   1 = heel lands) and the tilt of the foot in the air and on the ground (minus = toes up, plus = heel up). */
const curve=(...p)=>x=>{x=clamp(x,p[0],p[p.length-2]);let i=0;while(x>p[i+2]&&i<p.length-4)i+=2;const X=k=>p[clamp(k,0,p.length/2-1)*2],Y=k=>p[clamp(k,0,p.length/2-1)*2+1],k=i/2,h=X(k+1)-X(k),t=(x-X(k))/h,sl=n=>n<=0||n>=p.length/2-1?0:(Y(n+1)-Y(n-1))/(X(n+1)-X(n-1)),m0=sl(k)*h,m1=sl(k+1)*h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*Y(k)+(t3-2*t2+t)*m0+(3*t2-2*t3)*Y(k+1)+(t3-t2)*m1};
const RAD=Math.PI/180,GAIT={
  walk:{thigh:curve(0,-12,.2,4,.45,20,.65,26,.85,25,1,22),knee:curve(0,40,.2,58,.32,62,.55,45,.75,20,.92,4,1,4),foot:curve(0,58,.15,55,.4,30,.62,4,.85,-17,1,-20),ground:curve(0,-20,.07,-9,.14,0,.5,0,.68,7,.84,26,1,58)},
  run:{thigh:curve(0,-22,.15,-12,.3,8,.5,32,.65,42,.8,40,.9,34,1,27),knee:curve(0,22,.15,55,.3,88,.42,98,.55,88,.7,60,.85,27,.95,15,1,15),foot:curve(0,62,.2,80,.42,66,.65,28,.85,2,1,-7),ground:curve(0,-7,.1,0,.42,0,.62,13,.8,36,1,62)}};

/* ---------- the character ---------- */
const M={pelvis:15,spine:11,chest:27,neck:2,head:6.5,arm:3.2,fore:2,hand:.8,thigh:10.5,shin:5,foot:1.8};
const S=(x,y,z,r)=>({p:[x,y,z],r});
export class Character{
  constructor(world,rig,o={}){
    this.world=world;this.J={};for(const b of rig.bones)this.J[b.name]=b.p;this.par={};for(const b of rig.bones)this.par[b.name]=b.parent;
    this.power=1;this.hold=1;this.mode='stand';this.modeT=0;this.input={move:[0,0],run:false,crouch:false,jump:false,wave:false};this.look=null;this.log=[];
    const J=this.J,B=this.B={},mid=(a,b,t=.5)=>vlerp(a,b,t),mk=(n,com,m,h,sh)=>{if(o.shapes&&o.shapes[n])sh=o.shapes[n];const b=new Body({x:[...com],m,I:boxInertia(m,h).map(i=>Math.max(i,m*.0035)),shapes:sh.map(s=>({o:sub(s.p,com),r:s.r})),mu:.75,drag:.12,char:this,name:n,com:[...com]});B[n]=b;world.bodies.push(b)};
    this.toe=o.toe||.15;this.heel=o.heel||-.07;this.flat=Math.min(1,.16/this.toe);   // long shoes roll less
    const w=o.width||1,X=x=>x*w;
    mk('pelvis',[0,J.pelvis[1]-.01,0],M.pelvis,[.16,.1,.11],[S(X(.08),J.pelvis[1]-.03,0,.115),S(X(-.08),J.pelvis[1]-.03,0,.115)]);
    mk('spine',[0,J.spine[1]+.05,0],M.spine,[.16,.1,.11],[S(X(.07),J.spine[1]+.05,.01,.13),S(X(-.07),J.spine[1]+.05,.01,.13)]);
    mk('chest',[0,J.chest[1]+.1,-.02],M.chest,[.2,.15,.14],[S(X(.12),J.chest[1]+.14,-.01,.13),S(X(-.12),J.chest[1]+.14,-.01,.13),S(X(.08),J.chest[1]+.02,.05,.13),S(X(-.08),J.chest[1]+.02,.05,.13),S(0,J.chest[1]+.03,-.14,.13)]);
    mk('neck',mid(J.neck,J.head),M.neck,[.06,.06,.06],[]);
    mk('head',add(J.head,[0,.1,.01]),M.head,[.1,.13,.12],[S(0,J.head[1]+.125,-.01,.14),S(0,J.head[1]+.02,.03,.1)]);
    for(const s of['L','R']){const k=s==='L'?1:-1,limb=(n,a,b,m,r,ts)=>mk(n+s,mid(a,b),m,[r,len(sub(a,b))/2,r],ts.map(t=>({p:mid(a,b,t),r})));
      limb('arm',J['arm'+s],J['fore'+s],M.arm,.062,[.25,.6,1]);limb('fore',J['fore'+s],J['hand'+s],M.fore,.052,[.35,.7,1]);
      const hd=norm(sub(J['hand'+s],J['fore'+s])),ht=mad(J['hand'+s],hd,.13);this['ht'+s]=ht;mk('hand'+s,mid(J['hand'+s],ht),M.hand,[.045,.09,.05],[S(...mid(J['hand'+s],ht,.55),.052)]);
      limb('thigh',J['thigh'+s],J['shin'+s],M.thigh,.082,[.25,.6,.95]);limb('shin',J['shin'+s],J['foot'+s],M.shin,.062,[.25,.6,.9]);
      const f=J['foot'+s],zf=o.toe||.17,zb=o.heel||-.07;mk('foot'+s,[f[0],f[1]*.45,f[2]+.05],M.foot,[.05,.05,.13],[S(f[0]+.035,.031,f[2]+zb,.03),S(f[0]-.035,.031,f[2]+zb,.03),S(f[0]+.04,.031,f[2]+zf,.03),S(f[0]-.04,.031,f[2]+zf,.03),S(f[0],.09,f[2]+.06,.055)])}
    const j=this.jt={},jn=(n,lo,hi,k,max)=>{const p=B[this.par[n]];j[n]=new Joint(p,B[n],J[n],[lo,hi],k,max);j[n].name=n;world.joints.push(j[n])};
    jn('spine',[-.35,-.35,-.35],[.7,.35,.35],1100,420);jn('chest',[-.3,-.4,-.35],[.6,.4,.35],1100,420);jn('neck',[-.5,-.6,-.4],[.5,.6,.4],420,170);jn('head',[-.5,-.7,-.4],[.5,.7,.4],380,150);
    for(const s of['L','R']){const m=(a,b)=>s==='L'?[a,b]:[[a[0],-b[1],-b[2]],[b[0],-a[1],-a[2]]],l=(n,a,b,k,x)=>{const[p,q]=m(a,b);jn(n+s,p,q,k,x)};
      l('arm',[-2.7,-1.2,-.12],[.95,1.2,1.9],230,150);l('fore',[-2.35,-.5,-.05],[0,.5,.05],150,100);l('hand',[-.6,-.4,-.5],[.6,.4,.5],45,25);
      l('thigh',[-2.05,-.5,-.25],[.45,.5,.75],900,420);l('shin',[0,-.06,-.06],[2.4,.06,.06],700,380);l('foot',[-.55,-.25,-.25],[.75,.25,.25],220,160)}
    // each muscle is damped for the weight it really carries, so nothing swings like a spring
    const kids=n=>[n,...Object.keys(this.par).filter(k=>this.par[k]===n&&B[k]).flatMap(kids)];
    for(const n in j){let I=0;for(const k of kids(n)){const d=sub(B[k].x,J[n]);I+=B[k].m*dot(d,d)+B[k].I[0]}if(/spine|chest/.test(n))I=Math.min(I,3);j[n].I=I;j[n].z=/neck|head/.test(n)?1.9:/arm|fore|hand/.test(n)?1.5:1.15;j[n].loose=.9*Math.sqrt(I*B[n].m)*.35}
    const self=[['foreL','chest'],['foreR','chest'],['foreL','pelvis'],['foreR','pelvis'],['handL','pelvis'],['handR','pelvis'],['handL','chest'],['handR','chest'],['handL','thighL'],['handR','thighR'],['handL','head'],['handR','head'],['foreL','spine'],['foreR','spine'],['shinL','shinR'],['thighL','thighR'],['footL','footR'],['shinL','footR'],['shinR','footL'],['foreL','foreR'],['handL','handR'],['thighL','chest'],['thighR','chest'],['foreL','thighL'],['foreR','thighR']];
    for(const[a,b]of self)world.self.push([B[a],B[b]]);
    this.list=Object.values(B);this.mass=this.list.reduce((a,b)=>a+b.m,0);
    this.L1=len(sub(J.shinL,J.thighL));this.L2=len(sub(J.footL,J.shinL));this.ank=J.footL[1];this.hipY=J.thighL[1];this.standY=B.pelvis.x[1];this.stance=J.footL[0]*.92;
    this.pushes=[];this.grab=null;this.pose={};for(const n in j)this.pose[n]=[0,0,0];
    this.reset()}
  reset(p=[0,0],yaw=0){const q=qyaw(yaw);for(const b of this.list){b.q=[...q];b.x=add(rot(q,b.com),[p[0],0,p[1]]);b.v=[0,0,0];b.w=[0,0,0];b.xp=b.x;b.qp=b.q}
    this.R=[p[0],this.standY,p[1]];this.V=[0,0,0];this.yaw=yaw;this.acc=[0,0,0];this.lean=[0,0];this.unst=0;this.bad=0;this.last=1;this.dip=0;this.dipV=0;this.wave=0;this.phase=0;this.runf=0;this.arms=0;this.hand=[0,0];this.crouch=0;
    this.Vc=[0,0,0];this.feet=[1,-1].map((k,i)=>({k,n:i?'R':'L',p:add([p[0],0,p[1]],rot(q,[k*this.stance,0,this.J.footL[2]])),yaw:yaw+k*.12,swing:false,t:0,dur:.3,pitch:0,lift:0,since:1}));
    this.Q=q;this.root={x:[...this.B.pelvis.x],q,k:1};for(const n in this.jt){this.jt[n].goal=[0,0,0,1];this.jt[n].pow=1;this.jt[n].soft=0}this.set('stand');this.pushes=[];this.grab=null}
  set(m){if(m!==this.mode)this.log.push([+this.world.t.toFixed(2),m]);this.mode=m;this.modeT=0}
  com(){let x=[0,0,0],v=[0,0,0];for(const b of this.list){x=mad(x,b.x,b.m);v=mad(v,b.v,b.m)}return[mul(x,1/this.mass),mul(v,1/this.mass)]}
  // a push: impulse in newton seconds, at a world point on one part of the body
  push(name,point,J,dur=.11){const b=this.B[name];this.pushes.push({b,l:irot(b.q,sub(point,b.x)),J,t:dur,dur});this.soften(name,.75);this.touched=1;const j=len(J),leg=/thigh|shin|foot/.test(name);if(this.mode!=='fall'&&(leg&&j>190*this.power||name==='head'&&j>260*this.power))this.trip=leg?.06:.1}
  soften(name,k0){for(const n in this.jt){const j=this.jt[n],k=/neck|head/.test(n)&&this.mode!=='fall'?k0*.4:k0;if(n===name||this.par[n]===name)j.soft=Math.max(j.soft,k);else if(this.par[name]&&(n===this.par[name]))j.soft=Math.max(j.soft,k*.5)}}

  // runs before every small physics step
  forces(h){
    for(const p of this.pushes){if(p.t<=0)continue;const F=mul(p.J,1/p.dur),own=Math.min(1,p.b.m/14),r=rot(p.b.q,p.l);p.b.kick(mul(F,own*h),r);if(own<1){const rest=mul(F,(1-own)*h),c=this.B.chest,q=this.B.pelvis;c.kick(mul(rest,.6),[0,0,0]);q.kick(mul(rest,.4),[0,0,0])}p.t-=h}
    if(this.grab){const g=this.grab,b=g.b,r=rot(b.q,g.l),d=sub(g.to,add(b.x,r)),v=b.vel(r);let f=mad(mul(d,2600),v,-Math.min(260,b.m*60));const l=len(f),mx=g.max||2200;if(l>mx)f=mul(f,mx/l);b.kick(mul(f,h),r)}
    const k=this.root.k*this.hold;if(k<=.001)return;const P=this.B.pelvis,R=this.root,m=this.mass;
    // legs and balance as one spring that carries the hips
    const e=sub(R.x,P.x),wh=11,wv=17;let f=[m*(wh*wh*e[0]+2*wh*(R.v[0]-P.v[0])*.8),m*(wv*wv*e[1]+2*wv*(R.v[1]-P.v[1])*.8+this.world.g),m*(wh*wh*e[2]+2*wh*(R.v[2]-P.v[2])*.8)];
    const mx=[3200,4200,3200].map(x=>x*this.power);f=f.map((x,i)=>clamp(x,i===1?0:-mx[i],mx[i])*k);
    // shared out over the trunk so that it does not hang from the hips
    const C=this.B.chest,Sg=this.B.spine;P.kick(mul(f,.42*h),[0,0,0]);Sg.kick(mul(f,.13*h),[0,0,0]);C.kick(mul(f,.45*h),[0,0,0]);
    const up=(b,q,w,dz,s)=>{const a=qlog(qmul(q,qinv(b.q)));b.w=add(b.w,add(mul(a,w*w*h*s),mul(sub(this.root.w,b.w),Math.min(1,2*dz*w*h)*s)))};up(P,R.q,44,1.3,k);up(C,R.qc||R.q,42,1.8,k*(1-.9*this.jt.chest.soft));
    for(const f of this.feet){if(!f.tx)continue;const b=this.B['foot'+f.n],s=k*f.hold;if(s<=0)continue;const an=b.wp(sub(this.J['foot'+f.n],b.com)),r=sub(an,b.x),d=sub(f.tx,an),w=f.swing?34:46,v=b.vel(r),me=4.5;let F=mad(mul(d,me*w*w),sub(f.tv,v),me*1.7*w);if(!f.swing)F[1]=Math.max(F[1],-60);const l=len(F),mx=(f.swing?900:1500)*this.power;if(l>mx)F=mul(F,mx/l);
      b.kick(mul(F,h*s*.6),[0,0,0]);this.B['shin'+f.n].kick(mul(F,h*s*.4),[0,0,0]);const a=qlog(qmul(f.tq,qinv(b.q)));b.w=add(b.w,add(mul(a,900*h*s),mul(b.w,-Math.min(1,45*h)*s)))}
    if(this.mode==='rise'&&this.hands)for(const g of this.hands){if(!g.tx)continue;const b=this.B['hand'+g.n],r=rot(b.q,sub(this.J['hand'+g.n],b.com)),d=sub(g.tx,add(b.x,r));let F=mad(mul(d,2.4*34*34),sub(g.tv,b.vel(r)),2.4*1.7*34);const l=len(F),mx=320*this.power;if(l>mx)F=mul(F,mx/l);b.kick(mul(F,h*k*g.w*.45),r);this.B['fore'+g.n].kick(mul(F,h*k*g.w*.55),[0,0,0])}}

  // thinks once per picture
  think(dt){
    if(dt<=0)return;const B=this.B,g=this.world.g;this.modeT+=dt;this.pushes=this.pushes.filter(p=>p.t>0);for(const n in this.jt){const j=this.jt[n];j.soft*=Math.exp(-dt*5);if(j.soft<.01)j.soft=0}
    const[c,cv]=this.com();this.c=c;this.cv=cv;
    for(const h of this.world.hits){const b=h.a.char===this?h.a:h.b&&h.b.char===this?h.b:null,o=b===h.a?h.b:h.a;if(b&&o&&o.char!==this&&h.v>1.5){this.soften(b.name,clamp(h.v*o.m*.03,.1,.85));if(h.v*o.m>12)this.touched=1;if(h.v*o.m>230*this.power&&!this.trip&&this.mode!=='fall')this.trip=.07;if(b.name==='head'&&h.j>150*this.power&&!this.trip)this.trip=.05}}
    if(this.trip){this.trip-=dt;if(this.trip<=0){this.trip=0;this.fallNow('swept')}}
    if(this.mode==='stand')this.stand(dt);else if(this.mode==='air')this.air(dt);else if(this.mode==='fall')this.fall(dt);else this.rise(dt);
    this.apply(dt)}
  fallNow(why){if(this.mode==='fall')return;this.why=why;this.set('fall');this.quiet=0}

  stand(dt){
    const B=this.B,P=B.pelvis,I=this.input,g=this.world.g,pw=this.power,cv=this.cv;
    // what the player wants
    const want=len([I.move[0],0,I.move[1]]),sp=I.run?3.9:1.36,top=I.crouch?.9:sp,Vd=want>.05?mul([I.move[0]/want,0,I.move[1]/want],top*Math.min(1,want)):[0,0,0];
    const sw_=rot(qyaw(this.yaw),[this.sway||0,0,0]),e=sub(sub(P.x,this.R),sw_),hv=[cv[0],0,cv[2]],follow=1-Math.exp(-dt*9);this.V=vlerp(this.V,hv,follow*(this.touched?1:.55));
    const calm=lerp(1,smooth(.045,.11,len([e[0],0,e[2]])),this.touched>.02||this.grab?0:this.gait||0);e[0]*=calm;e[2]*=calm;const pull=this.grab?16:7;this.V=add(this.V,mul([e[0],0,e[2]],pull*dt));
    if(want>.05){const wy=wrap(Math.atan2(Vd[0],Vd[2])-this.yaw),aw_=Math.abs(wy),go=lerp(1,.38,smooth(.6,1.7,aw_)*(1-smooth(1.5,3,len(this.V)))),dir=this.yaw+clamp(wy,-.75,.75),sp_=len(Vd)*go,kk=1-smooth(1.5,3,len(this.V));Vd[0]=lerp(Vd[0],Math.sin(dir)*sp_,kk);Vd[2]=lerp(Vd[2],Math.cos(dir)*sp_,kk)}
    const gA=(want>.05?(I.run?5:lerp(2.1,3.2,smooth(.5,1.1,len(this.Vc||[0,0,0])))):len(this.Vc||[0,0,0])>2?4.4:4)*Math.min(1,g/7),cd=sub(Vd,this.Vc||(this.Vc=[0,0,0])),cl=len(cd);this.Vc=mad(this.Vc,cd,cl?Math.min(1,gA*dt/cl):0);const Vc=this.Vc;
    const dv=sub(Vc,this.V),hurt=Math.min(1,(this.touched||0)*1.3),grip=(want>.05?lerp(I.run?9:6.5,4.5,hurt):lerp(6,2.7,hurt))*Math.min(1,g/7)*(.35+.65*pw),aw=Math.min(len(dv)*7,grip),a=mul(norm(dv),aw);this.V=mad(this.V,a,dt);this.acc=vlerp(this.acc,a,1-Math.exp(-dt*8));
    this.R[0]+=this.V[0]*dt+e[0]*Math.min(1,dt*6);this.R[2]+=this.V[2]*dt+e[2]*Math.min(1,dt*6);
    const v=len(this.V);this.speed=v;this.touched=Math.max(0,(this.touched||0)-dt*1.25);
    // turn to where he goes
    if(want>.05){const t=Math.atan2(Vd[0],Vd[2]),d=wrap(t-this.yaw),mx=lerp(3.6,6.5,smooth(.8,2.6,v)),tg=clamp(d*6,-mx,mx);this.yv=(this.yv||0)+clamp(tg-(this.yv||0),-dt*26,dt*26)}else this.yv=(this.yv||0)*Math.exp(-dt*9);this.yaw+=this.yv*dt;
    const Y=qyaw(this.yaw),fwd=rot(Y,[0,0,1]),left=rot(Y,[1,0,0]);
    // is he losing it?
    const F=this.feet,down=F.filter(f=>!f.swing),sup=down.length?mul(down.reduce((s,f)=>add(s,f.p),[0,0,0]),1/down.length):this.R,ex=sub(hv,Vc);
    const T0=Math.sqrt(.95/Math.max(g,2.5)),off=sub(this.c,sup),cp=[off[0]*.45+ex[0]*T0,0,off[2]*.45+ex[2]*T0],tilt=1-rot(B.chest.q,[0,1,0])[1];
    this.unst=len(cp);const wantHelp=len(Vc)>.5&&dot(ex,Vc)<0?.3:0;const lim=(.58+wantHelp)*(.4+.6*pw)*(this.touched>.05?1:2);
    if(this.unst>lim)this.bad+=dt;else this.bad=Math.max(0,this.bad-dt*2);
    if(pw<.13&&this.modeT>.1)return this.fallNow('asleep');if(this.modeT>.3){if(this.bad>.07)return this.fallNow('balance');if(tilt>.62)return this.fallNow('tilt');if(P.x[1]<this.R[1]-.3)return this.fallNow('knees');if(P.x[1]>this.standY+.22)return this.fallNow('lifted');
      for(const f of F)if(!f.swing&&f.tx){const an=B['foot'+f.n].x,d=Math.hypot(an[0]-f.p[0],an[2]-f.p[2]);if(d>.42){if(this.touched>.05)return this.fallNow('swept');f.p=[an[0],0,an[2]]}}}
    // steps
    const stumbleNow=dot(ex,ex)>1.2;const rf=this.runf=lerp(this.runf,smooth(2.2,3.6,v),1-Math.exp(-dt*6)),slow=Math.pow(9.81/Math.max(g,2),.25),stumble=want<.05||dot(ex,ex)>1.2;
    const lost=dot(ex,ex)>1.2||this.touched>.25,gait=this.gait=lost?0:smooth(.35,.85,v)*(1-smooth(.02,.12,this.crouch)),vs=want>.05&&!stumbleNow?Math.max(v,Math.min(len(Vd),v+.75)):v,Tw=clamp(.585/Math.sqrt(Math.max(vs,.3)),.36,.68);
    const old=stumble&&v>.35?lerp(.30,.24,smooth(.4,2,v)):lerp(.42,.33,smooth(.4,1.4,vs)),dur=slow*(rf>.5?.48:lerp(old,.8*Tw,gait)),dbl=slow*lerp(lerp(stumble?.03:.055,.2*Tw,gait),0,rf),lap=lerp(1,.73,rf);
    const stT=lerp(dur+2*dbl,(2*lap-1)*dur,rf),lead=lerp(.41,.335,rf)*stT;   // how long a foot stays down, and how far ahead of the hips it lands
    const home=f=>add([this.R[0],0,this.R[2]],rot(Y,[f.k*this.stance*lerp(lerp(1,.55,smooth(.6,3,v)),lerp(.46,.38,rf),gait),0,this.J.footL[2]]));
    const Va=want>.05&&!stumbleNow?vlerp(this.V,Vd,.8*(1-smooth(.9,1.3,v))):this.V,aim=(f,left_)=>{const Ts=lerp(rf>.5?.13:dur*.5+dbl,lead,gait);let t=mad(add(home(f),mul(fwd,-this.J.footL[2]*gait)),Va,Math.min(left_+Ts*(stumble&&!(want>.05)&&gait<.5?1.25:1),.85));let d=sub(t,home(f)),l=len(d),mx=lerp(.62,1.35,rf);if(l>mx)t=mad(home(f),d,mx/l);
      const o=F[f.k>0?1:0],sd=dot(sub(t,o.p),left)*f.k,fd=Math.abs(dot(sub(t,o.p),fwd));if(sd<.15&&fd<.32&&!o.swing)t=mad(t,left,f.k*(.15-sd));return t};
    for(const f of F){if(f.swing){const o=F[f.k>0?1:0],far=o.swing?0:Math.hypot(this.R[0]-o.p[0],this.R[2]-o.p[2])/(this.L1+this.L2);f.t+=dt/f.dur*(1+1.6*(1-rf)*smooth(.52,.72,far));f.to=vlerp(f.to,aim(f,(1-f.t)*f.dur),Math.min(1,dt*18)*(f.t<.75?1:0));if(f.t>=1){f.swing=false;f.p=[...f.to];f.since=(f.t-1)*f.dur;f.land=v;this.dipV-=(.12+.10*Math.min(v,4)*(.4+.6*rf))*(1-.8*gait);this.step=1+v}}else f.since+=dt}
    const err=f=>len(sub(f.p,home(f))),yer=f=>Math.abs(wrap(f.yaw-this.yaw-f.k*.12)),need=v>.16||F.some(f=>err(f)>.085||yer(f)>.3);
    const sw=F.find(f=>f.swing);
    if(need&&!this.jumpT){let pick=null;if(!sw){if(Math.min(F[0].since,F[1].since)>dbl-dt*.5){if(v>.25&&stumble&&this.idle>.12){const s=dot(this.V,left);pick=Math.abs(s)>.55*v?F[s>0?0:1]:err(F[0])>err(F[1])?F[0]:F[1]}else pick=v>.25?F[this.last>0?1:0]:(err(F[0])+yer(F[0])*.3>err(F[1])+yer(F[1])*.3?F[0]:F[1])}}else if(sw.t>lap){const o=F[sw.k>0?1:0];if(!o.swing)pick=o}
      if(pick){Object.assign(pick,{swing:true,t:clamp((sw?(sw.t-lap)*sw.dur:F[0].since+dt<9&&gait>.5?Math.min(F[0].since,F[1].since)-dbl:0)/dur,0,.05),dur,from:[...pick.p],y0:pick.yaw,to:aim(pick,dur),p0:pick.pitch,a0:pick.tx?[...pick.tx]:null,h0:null,g:pick.tx?gait:0});this.last=pick.k}}
    this.idle=F.some(f=>f.swing)?0:(this.idle||0)+dt;
    // jump
    this.jq=I.jump&&!this.jh?.35:Math.max(0,(this.jq||0)-dt);this.jh=I.jump;if(this.jq>0&&!this.jumpT&&(!sw||v>.8)){this.jumpT=v>.8?.08:.0001;this.jq=0}
    if(this.jumpT){this.jumpT+=dt;if(this.jumpT>.2){this.jumpT=0;this.set('air');this.vy=2.9*(.6+.4*pw);this.y0=this.R[1];return}}
    // height of the hips: as tall as the legs allow
    this.crouch=lerp(this.crouch,I.crouch?.3:this.jumpT?.24:0,1-Math.exp(-dt*(this.jumpT?16:9)));
    let y=this.standY-.012-lerp(.012*gait,.052,rf)-this.crouch-.10*smooth(.15,.6,this.unst)*(stumble?1:0);const Lm=(this.L1+this.L2)*.992,hipo=this.hipY-this.standY;
    for(const f of F){const q=f.tx&&gait>.3&&(!f.swing||f.g>.5)?[f.tx[0],0,f.tx[2]]:f.swing?f.cur||f.p:f.p,hp=add([this.R[0],0,this.R[2]],rot(Y,[f.k*this.J.thighL[0],0,.016])),dx=Math.hypot(hp[0]-q[0],hp[2]-q[2]),up=f.tx&&gait>.3&&(!f.swing||f.g>.5)?f.tx[1]:this.ank+(f.up||0);if(!f.swing||f.t>.8)y=Math.min(y,Math.sqrt(Math.max(.05,Lm*Lm-dx*dx))+up-hipo)}
    if(!I.crouch&&!this.jumpT&&this.after<.05){const yl=this.standY-.115-this.crouch;if(y<yl){y=yl;for(const f of F)if(!f.swing){const dx=[this.R[0]-f.p[0],0,this.R[2]-f.p[2]],l=len(dx),mx=Math.sqrt(Math.max(.04,Lm*Lm-(yl-this.ank-.06+hipo)**2))+.03;if(l>mx)f.p=mad(f.p,dx,(l-mx)/l)}}}
    const las=F[0].since<F[1].since?F[0]:F[1];if(sw){const p=sw.t;y+=(1-rf)*lerp(.012*Math.sin(Math.PI*p)*smooth(.3,1.2,v),.019*Math.cos(2*Math.PI*(p-.5)/1.25),gait)+rf*.036*Math.cos(2*Math.PI*(p-(1+lap)/2)/lap)}else y-=(1-rf)*.019*gait;
    {const side=F[0].swing&&!F[1].swing?-1:F[1].swing&&!F[0].swing?1:0;this.sway=lerp(this.sway||0,side*.012*gait*(1-rf*.6),1-Math.exp(-dt*7))}
    this.dipV+=(-this.dip*190-this.dipV*17)*dt;this.dip=clamp(this.dip+this.dipV*dt,-.14,.05);
    this.after=Math.max(0,(this.after||0)-dt*1.3);this.hy=lerp(this.hy||y,y,1-Math.exp(-dt*lerp(lerp(16,34,gait),5.5,smooth(0,.6,this.after))));this.R[1]=clamp(this.hy+this.dip,.42,this.standY+.06);
    // feet
    for(const f of F){const b=smooth(.1,2,v);if(f.swing){const s=f.t,e_=s<.5?2*s*s:1-2*(1-s)*(1-s),m=lerp(s,e_,lerp(1,.55,rf));f.cur=vlerp(f.from,f.to,m);f.lift=Math.sin(Math.PI*Math.pow(s,.85))*(lerp(.055,.10,b)+rf*.12+(this.unst>.25?.03:0));f.yaw=f.y0+wrap(this.yaw+f.k*.12-f.y0)*smooth(0,.8,s);
        const off_=lerp(.35,.95,b)+rf*.35,on=-lerp(.05,.28,b)*(1-rf*.6);f.pitch=s<.3?lerp(f.p0,off_,smooth(0,.3,s)):lerp(off_,on,smooth(.3,.92,s));if(dot(this.V,fwd)<-.1)f.pitch*=.25;
        f.g=Math.min(f.g||0,dot(this.V,fwd)<.3*v?0:lost?Math.max(0,(f.g||0)-dt*8):1);if(f.g>0){const G=(n,x)=>lerp(GAIT.walk[n](x),GAIT.run[n](x),rf)*(n==='foot'?this.flat:1),leg=x=>{const a=G('thigh',x)*RAD,b=a-G('knee',x)*RAD;return[this.L1*Math.sin(a)+this.L2*Math.sin(b),-this.L1*Math.cos(a)-this.L2*Math.cos(b)]};
          const hp=add([this.R[0],this.R[1]+hipo,this.R[2]],rot(Y,[f.k*this.J.thighL[0]*.6,0,.016])),rel=p=>{const d=sub(p,hp);return[dot(d,fwd),d[1],dot(d,left)]};if(!f.h0)f.h0=rel(f.a0);
          const c=leg(s),c0=leg(0),c1=leg(1),pe=G('foot',1)*RAD,la=this.roll(pe),L=rel(add([f.to[0]-this.V[0]*(1-s)*f.dur,la[1],f.to[2]-this.V[2]*(1-s)*f.dur],mul(fwd,la[2]))),w0=1-smooth(0,.55,s),w1=smooth(.3,1,s);
          const z=c[0]+(f.h0[0]-c0[0])*w0+(L[0]-c1[0])*w1;let h=c[1]+(f.h0[1]-c0[1])*w0+(L[1]-c1[1])*w1;const x=lerp(f.h0[2],L[2],smooth(.05,.8,s));f.pitch=lerp(f.p0,G('foot',0)*RAD,smooth(0,.2,s))+(G('foot',s)-G('foot',0))*RAD;
          const free=this.ank-.02-this.roll(f.pitch)[1],need_=-hp[1]+this.ank+Math.max(0,this.toe*Math.sin(f.pitch),this.heel*Math.sin(f.pitch))*1+.018*Math.sin(Math.PI*clamp(s,0,1));if(s>.12)h=Math.max(h,lerp(h,need_,smooth(.12,.3,s)));
          const an=add(hp,add(add(mul(fwd,z),mul(left,x)),[0,h,0]));f.an=an;f.cur=vlerp(f.cur,[an[0],0,an[2]],f.g);f.lift=lerp(f.lift,Math.max(0,an[1]-this.ank),f.g)}else f.an=null}
      else{f.cur=f.p;f.lift=0;const beh=-dot(sub(f.p,home(f)),fwd)-this.J.footL[2]*gait;const tgt=v>.3&&dot(this.V,fwd)>0?smooth(.10,.5,beh)*lerp(.55,.95,rf):0;const u=clamp((lead*v+beh)/Math.max(.2,stT*v),0,1),gr=lerp(GAIT.walk.ground(u),GAIT.run.ground(u),rf)*RAD*this.flat;f.pitch=lerp(f.pitch,lerp(tgt*this.flat,gr,dot(this.V,fwd)>.3*v?gait:0),1-Math.exp(-dt*lerp(f.since<.12?26:14,45,gait)));f.an=null}
      f.hold=1}
    // trunk, arms, head
    const A=this.acc,lf=clamp(dot(A,fwd)*.02+dot(this.V,fwd)*lerp(.028,.016,gait)+rf*.05,-.25,.34),ls=clamp(dot(A,left)*.022,-.2,.2),k=1-Math.exp(-dt*7);this.lean[0]=lerp(this.lean[0],lf,k);this.lean[1]=lerp(this.lean[1],ls,k);
    const fa=f=>clamp(dot(sub(f.cur,this.R),fwd)-this.J.footL[2],-.6,.6),l0=fa(F[0]),l1=fa(F[1]),tw=clamp((l1-l0)*lerp(.22,.12,gait),-.2,.2),t=this.world.t,br=Math.sin(t*1.7),wob=smooth(.2,.5,this.unst)*(this.touched>.03||this.unst>(want>.05?.55:.3)?1:want>.05?.1:.3);this.arms=lerp(this.arms,wob,1-Math.exp(-dt*(wob>this.arms?11:2.2)));
    const rl=clamp((F[0].lift-F[1].lift)*.35,-.07,.07),roll=this.rl=lerp(this.rl||0,lerp(rl,clamp(-(this.sway||0)*3.4,-.05,.05),gait),1-Math.exp(-dt*14));
    this.root.q=qmul(Y,qmul(qexp([this.lean[0]*.55+this.crouch*.9,0,-this.lean[1]*.5+roll]),qyaw(tw)));this.root.qc=qmul(Y,qexp([this.lean[0]+this.crouch*1.1,-tw*.9,-this.lean[1]]));
    const S_=this.pose;S_.spine=[this.lean[0]*.25+.01*br+this.crouch*.1,-tw*.95,-roll*.6];S_.chest=[this.lean[0]*.2+.012*br,-tw*.95,-roll*.4];
    const w=smooth(.2,1.4,v),bk=dot(cp,fwd),sd=dot(cp,left),ar=this.arms;
    for(const f of F){const o=F[f.k>0?1:0],sgn=f.k,reach=clamp(-(fa(o)-fa(f))*.5,-.6,.6)*-1,n=f.n;let x=-(-reach)*lerp(.75,1.35,rf)*-1;x=-clamp((fa(o)-fa(f))*.5,-.6,.6)*lerp(.95,1.3,rf)+.22*rf;
      let el=-(.12+.22*w*(1-rf)+1.25*rf)-Math.max(0,-x)*lerp(.45,.3,rf),z=.02+.02*br*(1-w)+.06*rf;
      // windmill when he is about to go over
      const ph=t*7.5+(sgn>0?0:1.4);x=lerp(x,(bk<0?-.75:.2)+Math.sin(ph)*.38,ar*.8);z=lerp(z,.95+.25*Math.cos(ph)+sgn*sd*-.5,ar*.9);el=lerp(el,-.55,ar);
      S_['arm'+n]=[x,-rf*.25*sgn,sgn*z];S_['fore'+n]=[el,0,0];S_['hand'+n]=[-.1,0,0]}
    this.wave=lerp(this.wave,I.wave?1:0,1-Math.exp(-dt*7));if(this.wave>.01){const q=this.wave;S_.armR=vlerp(S_.armR,[-1.05,.55,-1.18],q);S_.foreR=vlerp(S_.foreR,[-2.05,0,0],q);S_.handR=vlerp(S_.handR,[0,0,0],q)}
    this.headLook(dt,1);
    this.muscle=lerp(this.muscle||1,1,dt*4)}

  // where the ankle is when the foot rolls over its heel or its ball
  roll(pt){const pv=pt>0?this.toe:this.heel,piv=[0,0,pv];return add([0,.02,0],add(piv,rot(qexp([pt,0,0]),sub([0,this.ank-.02,0],piv))))}
  headLook(dt,k){let p=0,y=0;const C=this.B.chest;if(this.look){const d=irot(C.q,sub(this.look,this.B.head.x));y=clamp(Math.atan2(d[0],d[2]),-1.1,1.1);p=clamp(-Math.atan2(d[1],Math.hypot(d[0],d[2])),-.6,.6);const back=smooth(-.1,-.6,d[2]/(len(d)||1));y*=1-back;p*=1-back}
    const f=1-Math.exp(-dt*(this.touched>.4?2:4.5));this.hand[0]=lerp(this.hand[0],p*k,f);this.hand[1]=lerp(this.hand[1],y*k,f);this.pose.neck=[this.hand[0]*.4,this.hand[1]*.45,0];this.pose.head=[this.hand[0]*.55,this.hand[1]*.5,0]}

  air(dt){const g=this.world.g,Y=qyaw(this.yaw),F=this.feet;const e=sub(this.B.pelvis.x,this.R);this.vy-=g*dt;this.R=add(this.R,[this.V[0]*dt+e[0]*dt*4,this.vy*dt,this.V[2]*dt+e[2]*dt*4]);const up=this.vy>0,k=1-Math.exp(-dt*10);
    const land=this.R[1]<this.y0-.02&&!up;for(const f of F){f.swing=true;f.cur=add([this.R[0],0,this.R[2]],rot(Y,[f.k*this.stance,0,this.J.footL[2]+(up?-.05:.06)]));f.lift=Math.max(0,this.R[1]-this.standY+(up?.03:.10));f.pitch=lerp(f.pitch,up?.7:.1,k);f.yaw=this.yaw+f.k*.12;f.hold=1;f.t=.5}
    const S_=this.pose;for(const f of F){S_['arm'+f.n]=vlerp(S_['arm'+f.n],up?[-1.2,0,f.k*.4]:[-.5,0,f.k*.9],k);S_['fore'+f.n]=[-.7,0,0]}this.root.q=qmul(Y,qexp([.08,0,0]));this.root.qc=this.root.q;this.headLook(dt,1);
    const tilt=1-rot(this.B.chest.q,[0,1,0])[1];if(tilt>.7||Math.hypot(e[0],e[2])>.4)return this.fallNow('air');
    if(land){for(const f of F){f.swing=false;f.p=[f.cur[0],0,f.cur[2]];f.since=0;f.lift=0}this.dipV=Math.max(-1.9,this.vy*.55);this.dip=0;this.hy=this.R[1];this.step=4;this.set('stand')}}

  fall(dt){const B=this.B,P=B.pelvis,S_=this.pose,f_=rot(P.q,[0,0,1]),cv=this.cv,d=irot(P.q,cv),t=this.modeT;for(const f of this.feet)f.tx=null;
    // arms go to where the ground comes from, chin in, knees soft
    const fr=clamp(d[2]*.8,-1,1),lw=[P.x[1],B.head.x[1]],high=smooth(.35,.8,Math.max(...lw)),face=f_[1],flail=Math.sin(this.world.t*11)*.4*high;
    for(const s of['L','R']){const k=s==='L'?1:-1;S_['arm'+s]=fr>0?[-1.35*fr*high-.25+flail*k*.4,0,k*(.35+.35*high)]:[.35*-fr*high-.2+flail*k,0,k*(.4+.6*high)];S_['fore'+s]=[-.55-.3*high,0,0];S_['hand'+s]=[-.2,0,0];S_['thigh'+s]=[-.35-.25*high*(k>0?1:.5),0,k*.12];S_['shin'+s]=[.45+.35*high*(k>0?1:.6),0,0];S_['foot'+s]=[.15,0,0]}
    S_.spine=[fr>0?.0:.22,0,0];S_.chest=[fr>0?-.05:.22,0,0];S_.neck=[fr>0?-.25:.4,0,0];S_.head=[fr>0?-.2:.35,0,0];
    this.muscle=lerp(.34,.10,smooth(.5,1.6,t))*(.3+.7*this.power);
    const e=dot(cv,cv)+.02*this.list.reduce((a,b)=>a+dot(b.w,b.w),0)/this.list.length;if((e<.10||t>1.7&&e<.6)&&this.c[1]<.55&&!this.grab)this.quiet+=dt;else this.quiet=Math.max(0,this.quiet-dt*.5);
    if(this.quiet>(this.down||.55)&&this.power>.15)this.startRise()}

  /* ---- getting up ----
     One timeline without stops. z points to where he will face, x to his left, heights in metres for a hip height of 0.97 (scaled for others).
     hips: time, height, z, x, pitch, roll. trunk: time, bend of spine and chest, neck. feet and hands: when they move and where they then stay. */
  startRise(){const B=this.B,P=B.pelvis,up=rot(P.q,[0,1,0]),fr=rot(B.chest.q,[0,0,1]);const prone=fr[1]<0,h=sub(B.head.x,P.x),d=prone?h:mul(h,-1);this.yaw=Math.atan2(d[0],d[2]);const Y=qyaw(this.yaw),u=this.hipY/.97,st=this.stance;
    // the side: the leg that is already further forward steps first, otherwise he changes sides
    const kn=n=>dot(sub(B['shin'+n].wp(sub(this.J['shin'+n],B['shin'+n].com)),P.x),rot(Y,[0,0,1])),dk=kn('L')-kn('R');this.sd=Math.abs(dk)>.12?Math.sign(dk):-(this.sd||-1);const top=this.standY/u;
    const plan=prone?{T:2.75,
      hips:[[0,.15,0,0,1.5,0],[.42,.17,-.01,0,1.45,0],[.66,.30,-.07,0,1.36,.02],[.98,.40,-.09,-.01,1.14,.03],[1.35,.46,-.02,-.03,1.05,.05],[1.8,.58,.11,0,.66,.02],[2.25,.83,.24,.01,.42,0],[2.75,top-.02,.32,0,.10,0]],
      trunk:[[0,0,0],[.42,-.16,-.35],[.95,.02,-.5],[1.35,.26,-.55],[1.8,.14,-.3],[2.25,.08,-.15],[2.75,.02,0]],
      foot:{A:[[.25,.80,.13,-.62,1.05,0],[.82,1.40,.15,.36,0,.10]],B:[[.30,.98,-.13,-.52,1.05,0],[1.35,1.75,-.13,-.50,.95,0],[2.08,2.6,-st,.29,0,.07]]},
      hand:{A:[[.05,.42,.27,.44],[1.12]],B:[[.0,.38,-.27,.45],[1.40]]},knee:[1.25,1.62,2.1],
      arms:[[0,-.4,.3,-1.2],[1.2,-.55,.12,-.5],[1.8,-.35,.12,-.45],[2.3,-.02,.10,-.30],[2.75,.02,.06,-.16]]}
    :{T:2.75,
      hips:[[0,.14,0,0,-1.45,0],[.5,.135,0,0,-.78,.10],[.88,.15,.03,-.03,-.10,.42],[1.2,.36,.09,-.05,.28,.58],[1.6,.50,.17,-.02,.64,.22],[2.15,.78,.29,0,.50,.02],[2.75,top-.02,.35,0,.10,0]],
      trunk:[[0,.1,.3],[.5,.42,.35],[.9,.34,.05],[1.22,.26,-.2],[1.62,.18,-.3],[2.15,.10,-.15],[2.75,.02,0]],
      foot:{A:[[.10,.62,.17,.38,0,.05]],B:[[.22,.75,-.02,.30,.0,.03],[.98,1.48,-.15,-.36,1.0,.04],[2.0,2.55,-st,.32,0,.07]]},
      hand:{A:[],B:[[.08,.55,-.46,-.20],[1.12]]},knee:[1.2,1.6,2.1],
      arms:[[0,-.2,.35,-.4],[.5,-.85,.10,-.6],[1.22,-.75,.12,-.8],[1.62,-.45,.12,-.5],[2.2,-.04,.10,-.30],[2.75,.02,.06,-.16]]};
    this.plan=plan;this.u=u;this.org=[P.x[0],0,P.x[2]];this.rt=0;
    // a smooth curve through the keys (no stop at a key, no overshoot)
    const line=(K,i)=>{const t=K.map(k=>k[0]),y=K.map(k=>k[i]),n=t.length,m=y.map((_,a)=>{if(!a||a===n-1)return 0;const d0=(y[a]-y[a-1])/(t[a]-t[a-1]),d1=(y[a+1]-y[a])/(t[a+1]-t[a]);return d0*d1<=0?0:2*d0*d1/(d0+d1)});
      return x=>{x=clamp(x,t[0],t[n-1]);let a=0;while(a<n-2&&x>t[a+1])a++;const h=t[a+1]-t[a],s=(x-t[a])/h,s2=s*s,s3=s2*s;return(2*s3-3*s2+1)*y[a]+(s3-2*s2+s)*h*m[a]+(3*s2-2*s3)*y[a+1]+(s3-s2)*h*m[a+1]}};
    this.cu={hips:[1,2,3,4,5].map(i=>line(plan.hips,i)),trunk:[1,2].map(i=>line(plan.trunk,i)),arms:[1,2,3].map(i=>line(plan.arms,i))};
    const H=this.hipsAt(0);this.off={x:sub(P.x,H.x),q:qmul(P.q,qinv(H.q)),qc:[...B.chest.q]};const s={};for(const n in this.jt){const j=this.jt[n];s[n]=qmul(qinv(j.a.q),j.b.q)}this.from=s;
    for(const f of this.feet){const b=B['foot'+f.n];f.a1=b.wp(sub(this.J['foot'+f.n],b.com));f.q1=[...b.q];f.tx=null;f.swing=false;const l=irot(Y,sub(f.a1,this.org));f.s0=[l[0],l[2]-this.J.footL[2]]}
    this.hands=['L','R'].map(n=>{const b=B['hand'+n];return{n,k:n==='L'?1:-1,w:0,x0:b.wp(sub(this.J['hand'+n],b.com)),tx:null}});
    for(const n of['L','R']){const f=this.jt['fore'+n],g=this.jt['hand'+n];f.keep=f.keep||[f.lo,f.hi];g.keep=g.keep||[g.lo,g.hi];f.lo=[-2.5,-1.6,-.1];f.hi=[0,1.6,.1];g.lo=[-1.5,-.6,-1.5];g.hi=[1.5,.6,1.5]}
    this.set('rise');this.prone=prone}
  hipsAt(t){const c=this.cu.hips,u=this.u,sd=this.sd;return{x:add([this.org[0],c[0](t)*u,this.org[2]],rot(qyaw(this.yaw),[c[2](t)*u*sd,0,c[1](t)*u])),q:qmul(qyaw(this.yaw),qexp([c[3](t),0,c[4](t)*sd])),pitch:c[3](t)}}
  rise(dt){const B=this.B,P=B.pelvis,pw=.45+.55*this.power,plan=this.plan,Y=qyaw(this.yaw),u=this.u,sd=this.sd;this.rt+=dt*pw;const t=Math.min(this.rt,plan.T),w0=1-smooth(0,.5,t);
    const H=this.hipsAt(t),x=add(H.x,mul(this.off.x,w0)),q=qmul(qexp(mul(qlog(this.off.q),w0)),H.q),bend=this.cu.trunk[0](t),nk=this.cu.trunk[1](t);x[1]=Math.max(x[1],.12);this.R=x;this.root.q=q;this.root.qc=slerp(qmul(q,qexp([bend,0,0])),this.off.qc,w0);
    const c=this.cu.arms.map(f=>f(t)),G={spine:[bend*.5,0,0],chest:[bend*.5,0,0],neck:[nk*.5,0,0],head:[nk*.5,0,0]};for(const n of['L','R']){const k=n==='L'?1:-1;G['arm'+n]=[c[0],0,k*c[1]];G['fore'+n]=[c[2],0,0];G['hand'+n]=[-.1,0,0]}
    this.gs={};for(const n in G)this.gs[n]=slerp(this.from[n],qexp(G[n]),smooth(0,.45,t));
    // feet: drag, step, stay
    for(const f of this.feet){const A=f.k===sd,ks=plan.foot[A?'A':'B'];let p=f.s0,pt=.9,lf=0;for(const[a,b,X,z,pi,li]of ks){if(t<a)break;const m=smooth(0,1,(t-a)/(b-a)),to=[X*u*sd,z*u-this.J.footL[2]];lf=Math.sin(Math.PI*m)*li*u;p=[lerp(p[0],to[0],m),lerp(p[1],to[1],m)];pt=lerp(pt,pi,m)}
      const g=add([this.org[0],0,this.org[2]],rot(Y,[p[0],0,p[1]+this.J.footL[2]]));f.p=[g[0],0,g[2]];f.cur=f.p;f.pitch=pt;f.lift=lf;f.yaw=this.yaw+f.k*.12;f.mix=smooth(0,1,(t-ks[0][0])/(ks[0][1]-ks[0][0]));f.hold=smooth(0,.4,t)}
    // hands: on the floor, on the knee, free
    for(const h of this.hands){const A=h.k===sd,ks=plan.hand[A?'A':'B'];let w=0,x=null,flat=1;if(ks.length){const[[a,b,X,z],[off]]=ks,m=smooth(0,1,(t-a)/(b-a)),to=add([this.org[0],.062,this.org[2]],rot(Y,[X*u*sd,0,z*u]));x=vlerp(h.x0,to,m);x[1]+=Math.sin(Math.PI*m)*.05;w=smooth(0,.15,t)*(1-smooth(off,off+.32,t));if(t>off)x=add(x,[0,smooth(off,off+.32,t)*.12,0])}
      if(A&&t>plan.knee[0]){const[a,b,e]=plan.knee,kw=smooth(a,b,t)*(1-smooth(e,e+.4,t)),s=B['shin'+h.n],kp=add(s.wp(sub(this.J['shin'+h.n],s.com)),rot(Y,[.0,.115,-.05]));if(kw>.001&&kw>w){x=kp;w=kw;flat=0}}
      h.w=w;h.x=x;h.q=qmul(Y,qbasis([0,-1,0],[-h.k,0,0],norm(flat?[h.k*.25,-.12,1]:[-h.k*.3,-.75,.7]),flat?[0,-1,0]:[0,-.7,-.75]))}
    this.muscle=lerp(.35,1,smooth(0,.5,this.modeT))*pw;this.root.k=smooth(0,.4,this.modeT);this.riseV=this.riseX?mul(sub(x,this.riseX),1/dt):[0,0,0];this.riseX=x;
    const dev=len(sub(P.x,x));if(this.modeT>.5&&(dev>.4||this.grab&&dev>.22)){this.quiet=0;this.endRise();return this.fallNow('rise')}
    // somebody who wants to go does not stand still first: the back leg makes the first step
    const go=len([this.input.move[0],0,this.input.move[1]])>.05&&t>plan.T-.72;
    if(t>=plan.T||go){for(const f of this.feet){f.swing=false;f.since=1;f.up=0;f.lift=0;f.p0=f.pitch}this.R=[x[0],x[1],x[2]];this.hy=x[1];const v=this.riseV;this.V=[v[0],0,v[2]];this.Vc=[v[0],0,v[2]];this.lean=[H.pitch*1.5,0];this.after=1;this.last=sd;this.dip=0;this.dipV=0;this.bad=0;this.arms=0;this.touched=0;this.gait=0;this.idle=0;this.endRise();this.set('stand')}}
  endRise(){this.riseX=null;this.hands=null;for(const n of['L','R'])for(const m of['fore','hand']){const j=this.jt[m+n];if(j.keep){[j.lo,j.hi]=j.keep;j.keep=null}}}

  // hands goals to the joints
  apply(dt){const B=this.B,j=this.jt,J=this.J,P=B.pelvis,up=this.mode!=='fall',R=this.root;const px=R.x||P.x;
    if(up){const nx=add(this.R,rot(qyaw(this.yaw),[this.mode==='stand'?this.sway||0:0,0,0]));R.v=R.lx&&this.modeT>dt*1.5?mul(sub(nx,R.lx),1/dt):[0,0,0];const vl=len(R.v);if(vl>8)R.v=mul(R.v,8/vl);R.lx=nx;R.x=nx;const w=R.lq?mul(qlog(qmul(R.q,qinv(R.lq))),1/dt):[0,0,0];R.w=len(w)<12?w:[0,0,0];R.lq=R.q;if(this.mode!=='rise')R.k=Math.min(1,(R.k||0)+dt*5)}else{R.k=0;R.lx=null;R.lq=null}
    const ik={};
    for(const f of this.feet){const n=f.n;let an,fq;if(!up){f.tx=null;continue}
      {const c=f.cur||f.p,Yf=qyaw(f.yaw),pt=f.pitch,pv=pt>0?this.toe:this.heel,q=qexp([pt,0,0]),a0=[0,this.ank-.02,0],piv=[0,-(0)+0,pv],r=add(piv,rot(q,sub(a0,piv)));f.up=r[1]-a0[1];an=add([c[0],c[1]+f.lift+.02,c[2]],rot(Yf,[0,r[1],r[2]]));fq=qmul(Yf,q);if(f.swing&&f.an&&f.g>0&&this.mode==='stand')an=vlerp(an,f.an,f.g);if(this.mode==='rise'&&f.mix<1){an=vlerp(f.a1,an,f.mix);an[1]=Math.max(an[1],.07);fq=slerp(f.q1,fq,f.mix)}}
      f.tv=f.tx?mul(sub(an,f.tx),1/dt):[0,0,0];const vl=len(f.tv);if(vl>12)f.tv=mul(f.tv,12/vl);f.tx=an;f.tq=fq;
      // two-bone leg: hip to ankle, knee to the front
      const hip=P.wp(sub(J['thigh'+n],P.com));let d=sub(an,hip),l=clamp(len(d),.25,(this.L1+this.L2)*.998);d=norm(d);const pole=rot(slerp(P.q,fq,.45),[f.k*.10,0,1]),pp=norm(mad(pole,d,-dot(pole,d))),ca=clamp((this.L1**2+l*l-this.L2**2)/(2*this.L1*l),-1,1),sa=Math.sqrt(1-ca*ca),kn=add(mul(d,ca*this.L1),mul(pp,sa*this.L1)),sh=sub(mul(d,l),kn);
      const t0=sub(J['shin'+n],J['thigh'+n]),s0=sub(J['foot'+n],J['shin'+n]),tq=qbasis(t0,[0,0,1],kn,pp),sq=qbasis(s0,[0,0,1],sh,pp);ik['thigh'+n]=qmul(qinv(P.q),tq);ik['shin'+n]=qmul(qinv(tq),sq);ik['foot'+n]=qmul(qinv(sq),fq)}
    // arms that hold on to something: shoulder to wrist, elbow to the back and outside
    if(this.mode==='rise'&&this.hands)for(const h of this.hands){if(!h.x||h.w<.001){h.tx=null;continue}const n=h.n,C=B.chest,sh=C.wp(sub(J['arm'+n],C.com)),l1=len(sub(J['fore'+n],J['arm'+n])),l2=len(sub(J['hand'+n],J['fore'+n]));let d=sub(h.x,sh),l=clamp(len(d),.16,(l1+l2)*.995);d=norm(d);
      const pole=rot(slerp(C.q,qyaw(this.yaw),.5),[h.k*.55,.1,-1]),pp=norm(mad(pole,d,-dot(pole,d))),ca=clamp((l1*l1+l*l-l2*l2)/(2*l1*l),-1,1),sa=Math.sqrt(1-ca*ca),el=add(mul(d,ca*l1),mul(pp,sa*l1)),fo=sub(mul(d,l),el);
      const aq=qbasis(sub(J['fore'+n],J['arm'+n]),[0,0,-1],el,pp),s0=norm(sub(J['hand'+n],J['fore'+n]));let sq=qbasis(s0,[0,0,-1],fo,pp);const r_=qmul(qinv(sq),h.q),k_=r_[0]*s0[0]+r_[1]*s0[1]+r_[2]*s0[2],tw=clamp(wrap(2*Math.atan2(k_,r_[3])),-1.5,1.5);sq=qmul(sq,qexp(mul(s0,tw*.85)));
      const G={['arm'+n]:qmul(qinv(C.q),aq),['fore'+n]:qmul(qinv(aq),sq),['hand'+n]:qmul(qinv(sq),h.q)};for(const g in G)ik[g]=slerp(this.gs[g],G[g],h.w);h.tv=h.tx?mul(sub(h.x,h.tx),1/dt):[0,0,0];if(len(h.tv)>8)h.tv=[0,0,0];h.tx=h.x}
    for(const n in j){const G=ik[n]||(this.mode==='rise'&&this.gs&&this.gs[n])||qexp(this.pose[n]||[0,0,0]),o=j[n];const w=mul(qlog(qmul(G,qinv(o.goal))),1/dt),l=len(w);o.gw=l<14?w:mul(w,14/l);o.goal=G;const tgt=(this.muscle??1)*(up?.3+.7*this.power:1);o.pow=lerp(o.pow,tgt,Math.min(1,dt*12))}}

  // rest-pose bone (its joint) in the world, for drawing
  bone(n){const b=this.B[n];return{x:b.wp(sub(this.J[n],b.com)),q:b.q}}
}
