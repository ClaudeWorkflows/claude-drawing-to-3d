// node check.mjs path/to/rig.json     stands, walks, runs, is pushed from 8 sides: does he stay up, fall and get up again?
import fs from 'fs';import * as E from './engine.js';import {fit} from './body.js';
const F=fit(JSON.parse(fs.readFileSync(process.argv[2]||'rig.json'))),run=(sec,f)=>{const w=new E.World(),m=new E.Character(w,F.rig,F.opt);w.beforeStep=h=>m.forces(h);let nan=0;for(let i=0;i<sec*60;i++){f(m,i/60,i);m.think(1/60);w.frame(1/60);if(!isFinite(m.B.pelvis.x[0])){nan=1;break}}return{m,nan}},fell=m=>m.log.filter(l=>l[1]==='fall').length;
let bad=0;const say=(n,ok,t)=>{if(!ok)bad++;console.log(ok?'ok ':'BAD',n,t||'')};
{const{m,nan}=run(4,()=>{});say('stands',!nan&&!fell(m),`hips ${m.B.pelvis.x[1].toFixed(2)} of ${m.standY.toFixed(2)}`)}
for(const r of[false,true]){let x0=0,h=[];const{m,nan}=run(6,(m,t)=>{m.input={move:[0,1],run:r};if(t>3){x0=x0||m.B.pelvis.x[2];h.push(m.B.pelvis.x[1])}});say(r?'runs':'walks',!nan&&!fell(m)&&m.B.pelvis.x[2]-x0>3*(r?2.5:.9),`${((m.B.pelvis.x[2]-x0)/3).toFixed(2)} m/s, hips move ${((Math.max(...h)-Math.min(...h))*100).toFixed(1)} cm ${fell(m)?m.why:''}`)}
{const{m,nan}=run(7,(m,t)=>{const a=Math.floor(t/1.4)*2.2;m.input={move:[Math.sin(a),Math.cos(a)]}});say('turns',!nan&&!fell(m),fell(m)?m.why:'')}
for(const J of[100,150,350]){let f=0,up=0,n=0,why='';for(let a=0;a<8;a++){const A=a*Math.PI/4,{m,nan}=run(8,(m,t,i)=>{if(i===30)m.push('chest',m.B.chest.x,[Math.sin(A)*J,J*.06,Math.cos(A)*J])});n+=nan;f+=fell(m)>0;up+=m.mode==='stand'&&fell(m)<2;if(fell(m)>1)why+=' '+a+':'+m.why}say('push '+J,!n&&up===8,`falls ${f} of 8, on his feet at the end ${up} of 8${why}`)}
process.exit(bad?1:0);
