/* Gimnyeong Cheonggulmul: visual tide model independent of forecast calculations. */
(() => {
'use strict';
const assetBase=document.currentScript.src;
window.createGimnyeongCoast=()=>{
  let ctx;
  let seed=2904;
const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
const P=(x,y,z)=>[516+95*x+17*y,245+30*y-31*z], mesh=[];
const wetFaces=[];
function surface(pts,color,stroke=null,wet=null){mesh.push({pts,color,stroke,order:pts.reduce((s,p)=>s+p[1]+0.07*p[2],0)/pts.length});if(wet)wetFaces.push({pts,...wet});}
function polygon(pts,color,stroke){if(pts.length<3)return;ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.43;ctx.stroke();}}
const gray=(i)=>'rgb('+[i*.99,i*1.008,i*1.018].map(x=>Math.round(x)).join(',')+')';
function rock(x,y,z,r,height,n=6,grayBase=66,isEdge=false){let base=[],top=[];const rot=rnd()*6;for(let i=0;i<n;i++){const a=rot+i*6.283/n,v=r*(.75+rnd()*.37);base.push([x+Math.cos(a)*v,y+Math.sin(a)*v,isEdge?-.18:z]);top.push([x+Math.cos(a)*v*.76-.07,y+Math.sin(a)*v*.76,z+height*(.83+rnd()*.23)]);}for(let i=0;i<n;i++){let j=(i+1)%n;surface([base[i],base[j],top[j],top[i]],gray(grayBase-17+Math.round(17*Math.max(0,-.65*Math.cos(rot+(i+.5)*6.283/n)-.76*Math.sin(rot+(i+.5)*6.283/n)))+Math.round(4*Math.sin(i*2.39+rot))),'#263a36',isEdge?{kind:'foreground',nx:Math.cos(rot+(i+.5)*6.283/n),ny:Math.sin(rot+(i+.5)*6.283/n)}:null);}surface(top,gray(grayBase+12+rnd()*16),'#3c4941');}
// Uneven tidal platform under the water, with dark basalt outcrops at the landward edge.
for(let k=0;k<460;k++){const x=-6.7+rnd()*14,y=-3.3+rnd()*8;let z=-.22+.045*y+Math.sin(x*1.7+y)*.05;let h=.04+rnd()*.19;if(x>3.25&&y>.55){z+=(x-3.25)*.11+(y-.4)*.08;h+=.10;}if(y>2.8&&x<-.9){z+=(y-2.8)*.41;h+=.08;}rock(x,y,z,.10+rnd()*.37,h,5,Math.floor(42+rnd()*30));}
// From the aerial reference: asymmetric loop with two pools and a curved landward causeway.
const CX=-1.55,CY=.32,RX=2.64,RY=1.53;
const pt=(a,d,z)=>{const r=1+.045*Math.cos(2*a+.6)-.045*Math.sin(a);return [CX+(RX*r+d)*Math.cos(a)+.19*Math.sin(a),CY+(RY*r+d*.74)*Math.sin(a)-.22*Math.cos(a),z];};
let layers=[[-.12,.32,.46,.25],[.32,.87,.36,.21],[.87,1.13,.285,.23],[1.13,1.42,.283,.23]];
for(let [j,[lo,hi,outer,inner]] of layers.entries())for(let i=0;i<67;i++){const a=(i+j*.46)*6.2831853/67,b=a+.0915;const z=hi+(j<2?.075:.009)*Math.sin(i*1.91)+(j>=2?.035*Math.sin(a-1.0):0);let o=outer+(j<2?.095:.013)*Math.cos(i*2.37);const co=(j<2?68:102)+Math.floor(rnd()*(j<2?37:12)),d=-inner;
surface([pt(a,o+.045,lo),pt(b,o+.045,lo),pt(b,o,z),pt(a,o,z)],gray(co-21),'#40473d',{kind:'basin',nx:Math.cos(a),ny:Math.sin(a)});
surface([pt(a,d,lo),pt(b,d,lo),pt(b,d,z),pt(a,d,z)],gray(co-24),'#38443d',{kind:'basin',nx:-Math.cos(a),ny:-Math.sin(a)});
surface([pt(a,o,z),pt(b,o,z),pt(b,d,z),pt(a,d,z)],gray(co+(j<2?12:28)),j<2?null:'#59594e');}
const lerp=(a,b,t)=>a+(b-a)*t;
function bez(a,b,c,d,t){const s=1-t;return a.map((v,i)=>v*s*s*s+3*b[i]*t*s*s+3*c[i]*t*t*s+d[i]*t*t*t);}
function walk(coords,w0,w1,n,z0,z1,profile=()=>0,accessPath=false){function tile(t){const p=bez(...coords,t),q=bez(...coords,t+.001);const len=Math.hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/len,ny=(q[0]-p[0])/len; const w=lerp(w0,w1,t)/2,z=lerp(z0,z1,t)+profile(t)+Math.sin(t*20)*.006;return [[p[0]+nx*w,p[1]+ny*w,z],[p[0]-nx*w,p[1]-ny*w,z]];}
for(let i=0;i<n;i++){
// Skip the seaward divider cap while keeping later faces' wave phases stable.
if(accessPath==="divider"&&i===0){wetFaces.push(null,null);continue;}
const [a,b]=tile(i/n),[d,c]=tile((i+1)/n);const base=p=>[p[0],p[1],-.13];
const accessTag=accessPath===true?{u:i/n,z:(a[2]+d[2])*.5}:accessPath;
surface([a,d,base(d),base(a)],gray(63+i%4*6),'#3e4840',{kind:'basin',nx:a[0]-b[0],ny:a[1]-b[1],accessPath:accessTag});if(accessPath)mesh[mesh.length-1].accessPath=accessTag;surface([b,c,base(c),base(b)],gray(58+i%4*6),'#3e4840',{kind:'basin',nx:b[0]-a[0],ny:b[1]-a[1],accessPath:accessTag});if(accessPath)mesh[mesh.length-1].accessPath=accessTag;surface([a,b,c,d],gray(121+i%5*4),'#626459');if(accessPath)mesh[mesh.length-1].accessPath=accessTag;}}
walk([[-3.12,1.70],[-3.24,.85],[-1.73,-.74],[.30,-.77]],.45,.59,22,.95,1.04,()=>0,"divider");
// Local low point on the right-hand causeway. Visual relief only, not surveyed elevations.
function eastSaddle(t){
  const u=Math.min(1,Math.abs(t-.61)/.39);
  return -.235*(1-u*u)**2;
}
walk([[.28,-.76],[1.81,-1.78],[3.82,-2.17],[6.28,-.89]],.59,.65,23,1.04,1.13,eastSaddle,true);
walk([[6.265,-.898],[7.45,-.276],[8.62,-.39],[12.8,-.67]],.65,.72,28,1.13,1.31);
// A stable camera may show farther along the path on wide displays.
walk([[12.79,-.67],[17.7,-1.02],[26.8,-.86],[36.8,-1.05]],.72,.76,76,1.31,1.31);
// The coast sits behind the curving causeway, leaving an open bay beside the two pools.
for(let k=0;k<61;k++){const x=2.55+rnd()*5.4,y=-3.81+rnd()*1.27+x*.085;rock(x,y,.39+Math.max(0,(x-3.5)*.08),.19+rnd()*.32,.14+rnd()*.30,6,38+Math.floor(rnd()*25));}
for(let k=0;k<83;k++){
  const x=-6.1+rnd()*14.2,y=6.75+rnd()*2.5+.33*Math.sin(x*1.35);
  const z=.58+.22*(y-6.3)+rnd()*.12;
  rock(x,y,z,.19+rnd()*.49,.08+rnd()*.26,5+Math.floor(rnd()*3),31+Math.floor(rnd()*19),true);
}
{
  const frozenSeed=seed;seed=53309;
  const nx=31,rows=6,pts=[];
  for(let j=0;j<=rows;j++){
    const strip=[];
    for(let i=0;i<=nx;i++){
      const x=-8.6+i*.62+.16*Math.sin(i*2.15+j*1.8);
      const bank=7.29+.43*Math.sin(x*1.63)+.21*Math.sin(x*3.13)+.22*Math.sin(x*.49);
      const y=bank+j*1.03+.10*Math.sin(i*.59+j*.93);
      const top=.23+.060*j+.12*Math.sin(i*1.47+j*1.17)+.065*Math.cos(i*4.73-j*.69);
      strip.push([x,y,top]);
    }
    pts.push(strip);
  }
  for(let i=0;i<nx;i++){
    const a=pts[0][i],b=pts[0][i+1],drop=p=>[p[0],p[1]-.32,-.28];
    surface([drop(a),drop(b),b,a],gray(36+rnd()*16),'#14252d',{kind:'foreground',nx:.14*Math.sin(i),ny:-1});
  }
  for(let j=0;j<rows;j++)for(let i=0;i<nx;i++){
    const a=pts[j][i],b=pts[j][i+1],c=pts[j+1][i+1],d=pts[j+1][i],v=35+Math.round(9*rnd()+6*Math.sin(i*.41+j*.81));
    surface([a,b,d],gray(v));surface([b,c,d],gray(v+Math.round(rnd()*9)-3));
  }
  seed=frozenSeed;
}
mesh.sort((a,b)=>a.order-b.order);
// Intertidal growth in clusters, not a green outline around the structures.
const algae=[];
const growSeed=seed;seed=845939;
function sprig(x,y,z,density,mode,angle){let n=3+Math.floor(rnd()*density),fronds=[];for(let j=0;j<n;j++){
const a=angle+(rnd()-.5)*2.7,len=.04+rnd()*.22,dx=Math.cos(a)*len,dy=Math.sin(a)*len,w=.012+rnd()*.024;
const X=x+(rnd()-.5)*.13,Y=y+(rnd()-.5)*.10,Z=z+(rnd()-.5)*.045;
const dz=(mode==='wall'?-1:1)*(.045+rnd()*.09),lean=(rnd()-.5)*.075;
const colors=['#283b1d','#394d21','#485827','#526333','#5d6330','#606935','#6f7339','#344725'];
fronds.push({X,Y,Z,dx,dy,w,dz,lean,c:colors[Math.floor(rnd()*colors.length)],ph:rnd()*6.28});
}algae.push({x,y,z,fronds});}
for(const [a,L,n] of [[.32,.19,12],[.80,.31,26],[1.44,.20,18],[2.18,.24,21],[2.67,.19,18],[3.08,.11,8],[3.59,.16,8],[5.19,.16,9],[5.65,.17,12]]){
for(let i=0;i<n;i++){const t=a+(rnd()-.5)*L,z=.19+rnd()*.18;
const p=pt(t,.395-(z-.25)*.12,z);sprig(...p,5,'wall',t);}}
for(const [x,y,z,n] of [[-4.25,2.37,.18,12],[-3.25,2.69,.16,10],[-2.4,2.93,.15,14],[-1.05,2.86,.12,9],[.35,2.35,.21,13],[1.72,1.28,.24,12],[2.86,.33,.30,13],[3.21,1.55,.30,9],[4.29,1.74,.33,11]]) {
for(let i=0;i<n;i++)sprig(x+(rnd()-.5)*.41,y+(rnd()-.5)*.30,z+rnd()*.11,5,'rock',rnd()*6.28);}
seed=growSeed;
algae.sort((a,b)=>a.y-b.y);
function drawAlgae(h,t){
for(const a of algae){if(a.z+.16<h) continue;for(const f of a.fronds){
const {X,Y,Z,dx,dy,w,dz,lean,c,ph}=f,u=Math.sin(t*1.15+ph)*.018,
perp=Math.atan2(dy,dx)+Math.PI/2,wx=Math.cos(perp)*w,wy=Math.sin(perp)*w;
const p=[[X,Y,Z],[X+dx*.4+wx,Y+dy*.4+wy,Z+dz*.46],[X+dx*.76+wx*.48+u,Y+dy*.76+wy*.48,Z+dz*.77],[X+dx+u,Y+dy+lean,Z+dz],[X+dx*.7-wx*.60,Y+dy*.7-wy*.60,Z+dz*.76],[X+dx*.27-wx*.58,Y+dy*.27-wy*.58,Z+dz*.29]];
const exposed=clip(p,h,true);if(exposed.length>2){ctx.globalAlpha=Math.min(.91,.26+(Z+Math.max(dz,0)-h)*3);polygon(exposed.map(p=>P(...p)),c,null);ctx.globalAlpha=1;}
}}}


function clip(pts,h,over){let out=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],s=over?a[2]>=h:a[2]<h,t=over?b[2]>=h:b[2]<h;if(s)out.push(a);if(s!==t){let u=(h-a[2])/(b[2]-a[2]);out.push([a[0]+u*(b[0]-a[0]),a[1]+u*(b[1]-a[1]),h]);}}return out;}
function height(v){let a=[[-100,-.13],[-90,.12],[0,.67],[90,1.15],[100,1.32]];for(let i=1;i<a.length;i++)if(v<=a[i][0])return a[i-1][1]+(v-a[i-1][0])/(a[i][0]-a[i-1][0])*(a[i][1]-a[i-1][1]);return a[4][1];}

  for(const o of mesh){const z=o.pts.map(p=>p[2]);o.lo=Math.min(...z);o.hi=Math.max(...z);}
  const fieldBasalt=new Image(),fieldDressed=new Image();
  fieldBasalt.src=new URL("gim-basalt.webp",assetBase).href;fieldDressed.src=new URL("gim-stone.webp",assetBase).href;
  const fieldTiles=new WeakMap();
  const grain=document.createElement('canvas');grain.width=grain.height=177;
  const g=grain.getContext('2d');
  seed=28390;
  for(let i=0;i<1900;i++){const x=rnd()*177,y=rnd()*177,r=.25+rnd()*1.8;g.fillStyle=i%3?'#151e1f3b':'#d5d6bf55';g.beginPath();g.ellipse(x,y,r,r*(.52+rnd()*.5),rnd()*6,0,6.283);g.fill();}
  for(let j=0;j<280;j++){const x=rnd()*177,y=rnd()*177,r=rnd()*4+.45;
    g.strokeStyle=j%3?'#15232759':'#f1e5c76b';g.lineWidth=.35+rnd()*.48;
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+r*.32,y-r*.58,x+r,y+r*.25);g.stroke();}
  for(let i=0;i<110;i++){const x=rnd()*177,y=rnd()*177,a=.34+rnd()*2.4;const d=g.createRadialGradient(x,y,.15,x,y,a*5);d.addColorStop(0,i%4?'#1f282b37':'#ded7c459');d.addColorStop(1,'#34343400');g.fillStyle=d;g.fillRect(x-a*5,y-a*5,a*10,a*10);}
  const patterns=new WeakMap();
  const depthTint=(shade,wet)=>{
    const i=Number(shade.match(/\d+/)?.[0]??70);
    return wet?'rgb('+[Math.round(i*.44+12),Math.round(i*.64+26),Math.round(i*.50+23)].join(',')+')':shade;
  };
  // Broken light strands hug the shallow basalt shelf and fade as water deepens.
  const lightStrands=[];
  for(let j=0;j<175;j++){
    const x=-5.2+rnd()*9.7,y=-.45+rnd()*5.75;
    if(x>2.6&&y<1.65)continue;
    lightStrands.push({x,y,a:rnd()*6.283,len:.045+rnd()*.36,z:-.22+.048*y+Math.sin(x*1.7+y)*.05});
  }
  function floorLight(H,t,wind){
    ctx.save();ctx.lineCap='round';
    for(const c of lightStrands){
      const depth=H-c.z;if(depth<.04||depth>1.17)continue;
      const t1=t*(.51+wind*.58),phase=t1+c.a+c.x*.5+c.y*.41;
      const glow=Math.pow(.5+.5*Math.sin(phase),1.5)*(1-depth/1.31);
      const x=c.x+.051*Math.sin(phase*.86),y=c.y+.061*Math.cos(phase*.73);
      const p=P(x,y,c.z),q=P(x+c.len,y+Math.sin(c.a)*.093,c.z),hx=(q[0]+p[0])/2;
      ctx.strokeStyle='rgba(156,213,161,'+(glow*.62)+')';ctx.lineWidth=.95+glow*1.12;
      ctx.beginPath();ctx.moveTo(...p);ctx.quadraticCurveTo(hx,p[1]-.8-1.55*glow,q[0],q[1]);ctx.stroke();
    }
    ctx.restore();
  }
  function camera(w,h,horizon){
    if(w<=h){
      return {sx:w/1080,sy:Math.min(h*.46,w*.81)/550,ox:0,oy:horizon+Math.max(29,h*.073)};
    }
    // Scale both axes from one zoom in landscape. Expand the view instead of stretching the coast.
    const sx=Math.min(w/1080,h*1.34/1080),sy=sx*1.52;
    return {sx,sy,ox:w*.43-377*sx,oy:h*.677-245*sy};
  }
  let smoothV=null,accessCm=null,reportedCm=null;
  // Match the photo-backed renderer at 215 cm only for the right walkway mesh.
  function accessPlane(H){
    const anchors=[[145,1],[210,.900],[215,.964],[220,1.15],[235,2]];
    if(!Number.isFinite(accessCm)||accessCm<=145||accessCm>=235)return H;
    for(let i=1;i<anchors.length;i++)if(accessCm<=anchors[i][0]){
      const [lo,a]=anchors[i-1],[hi,b]=anchors[i];
      // Local display-only correction, peaking at the 174 cm field check.
      // Fade it out below 145 and by 210; the approved 215 cm anchor is unchanged.
      const fieldRelief=.112*Math.max(0,Math.min((accessCm-145)/29,(210-accessCm)/36));
      return Math.min(H,lerp(a,b,(accessCm-lo)/(hi-lo)))-fieldRelief;
    }
    return H;
  }
  function dividerPlane(H){
    const anchors=[[160,.79],[207,.957],[215,.984],[221,1.072],[237,1.43]];
    if(!Number.isFinite(reportedCm)||reportedCm<=160||reportedCm>=237)return H;
    for(let i=1;i<anchors.length;i++)if(reportedCm<=anchors[i][0]){
      const [lo,a]=anchors[i-1],[hi,b]=anchors[i];return Math.min(H,lerp(a,b,(reportedCm-lo)/(hi-lo)));
    }
    return H;
  }
  function visualPlane(kind,H){
    if(kind==="divider")return dividerPlane(H);
    if(!kind)return H;
    const plane=accessPlane(H);
    if(typeof kind!=="object"||!Number.isFinite(reportedCm))return plane;
    const clamp01=v=>Math.max(0,Math.min(1,v));
    const u=clamp01((kind.u-.055)/.37),fade=1-u*u*(3-2*u);
    const entryCap=kind.z+.009+.017*u+(reportedCm-215)*(reportedCm<215?.0039:.034);
    const local=plane-Math.max(0,plane-entryCap)*fade;
    const up=clamp01((reportedCm-175)/20),down=clamp01((210-reportedCm)/10);
    const relief=up*up*(3-2*up)*down*down*(3-2*down);
    return local-relief*Math.max(0,local-(kind.z-.025));
  }
  return {setAccessPathTide(cm,actual=cm){accessCm=Number.isFinite(cm)?cm:null;reportedCm=Number.isFinite(actual)?actual:null;},renderLayer(out,w,h,t,above,wind,horizon,spotLevel,dt){
    if(!above){
      const next=Number.isFinite(spotLevel)?Math.max(-100,Math.min(100,spotLevel)):0;
      if(smoothV===null||!dt||Math.abs(next-smoothV)>100)smoothV=next;
      else smoothV+=(next-smoothV)*(1-Math.exp(-dt*13));
    }
    ctx=out;
    const H=height(smoothV),{sx,sy,ox,oy}=camera(w,h,horizon);
    let pattern=patterns.get(ctx);if(!pattern){pattern=ctx.createPattern(grain,'repeat');patterns.set(ctx,pattern);}
    let tiles=fieldTiles.get(ctx);
    if(!tiles&&fieldBasalt.complete&&fieldDressed.complete&&fieldBasalt.naturalWidth&&fieldDressed.naturalWidth){
      const rough=ctx.createPattern(fieldBasalt,'repeat'),cut=ctx.createPattern(fieldDressed,'repeat');
      if(rough&&cut){
        if(typeof DOMMatrix==='function'&&rough.setTransform){rough.setTransform(new DOMMatrix().scale(.61,.63));cut.setTransform(new DOMMatrix().scale(.66,.75));}
        tiles={rough,cut};fieldTiles.set(ctx,tiles);
      }
    }
    ctx.save();ctx.translate(ox,oy);ctx.scale(sx,sy);
    for(const o of mesh){
      const plane=visualPlane(o.accessPath,H);
      if(above?o.hi<plane:o.lo>=plane)continue;
      const src=(above?o.lo>=plane:o.hi<plane)?o.pts:clip(o.pts,plane,above);
      if(src.length<3)continue;
      const p=src.map(pt=>P(...pt));
      if(p.every(v=>ox+v[0]*sx<-8)||p.every(v=>ox+v[0]*sx>w+8))continue;
      const yy=p.map(v=>v[1]),top=Math.min(...yy),bottom=Math.max(...yy);
      if(bottom-top<.2)continue;
      if(above){const depth=o.pts.reduce((s,v)=>s+v[2],0)/o.pts.length;
        const gr=ctx.createLinearGradient(0,top,0,bottom);
        const hue=Number(o.color.match(/\d+/)?.[0]??70);
        const topFace=o.pts.every(pt=>Math.abs(pt[2]-o.pts[0][2])<.27);
        const sunny=topFace?Math.min(1,Math.max(0,(hue-54)/79)):.12;
        const tint=(f,n,k)=>'rgb('+[Math.round(hue*f+n+sunny*k),Math.round(hue*f+n+1+sunny*k*.48),Math.round(hue*f+n+2-sunny*k*.24)].join(',')+')';
        gr.addColorStop(0,tint(1.16,8,17));gr.addColorStop(.52,tint(.97,1,11));gr.addColorStop(1,tint(!topFace&&depth-plane<.22?.58:.83,1,7));
        polygon(p,gr,o.stroke?'#27322e38':null);
        if(bottom-top>1.4){
          ctx.globalAlpha=hue>88?.46:.36;polygon(p,pattern,null);
          if(tiles){ctx.globalAlpha=topFace?.80:.57;polygon(p,hue>88?tiles.cut:tiles.rough,null);}
          ctx.globalAlpha=1;
        }
      }else{polygon(p,depthTint(o.color,true),null);if(bottom-top>3){ctx.globalAlpha=.31;polygon(p,tiles?.rough??pattern,null);ctx.globalAlpha=1;}}
    }
    if(above)drawAlgae(H,t);else floorLight(H,t,wind);
    ctx.restore();
  },contact(out,w,h,t,wind,horizon,dir){
    const H=height(smoothV),{sx,sy,ox,oy}=camera(w,h,horizon);

    const calm=Math.max(0,Math.min(1,wind));
    const direction=dir<0?-1:1;
    const azimuth=[.64*direction,-.77];
    function screen(x,y,z){const [u,v]=P(x,y,z);return [ox+u*sx,oy+v*sy];}
    function ringStroke(a,b,lift,alpha,shadow){
      out.beginPath();out.moveTo(a[0],a[1]);
      out.quadraticCurveTo((a[0]+b[0])/2,(a[1]+b[1])/2-lift,b[0],b[1]);
      out.lineWidth=shadow?1.4:.44+calm*.76;
      out.strokeStyle=shadow?'rgba(6,36,43,'+alpha+')':'rgba(192,237,222,'+alpha+')';out.stroke();
    }
    const groups=[];
    for(let i=0;i<wetFaces.length;i++){
      const face=wetFaces[i];if(!face)continue;
      const edge=[],plane=visualPlane(face.accessPath,H);
      if(face.kind==='foreground'&&face.ny>.73)continue;
      for(let k=0;k<face.pts.length;k++){
        const a=face.pts[k],b=face.pts[(k+1)%face.pts.length],lh=(a[2]-plane),rh=(b[2]-plane);
        if((lh<0)===(rh<0))continue;
        const f=lh/(lh-rh);edge.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]);
      }
      if(edge.length!==2)continue;
      const [a,b]=edge,x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
      const m=Math.hypot(face.nx,face.ny)||1,nx=face.nx/m,ny=face.ny/m;
      const pa=screen(a[0],a[1],plane),pb=screen(b[0],b[1],plane);
      if(Math.max(pa[0],pb[0])<-16||Math.min(pa[0],pb[0])>w+16)continue;
      if(Math.hypot(pa[0]-pb[0],pa[1]-pb[1])<.36)continue;
      const facing=.24+.76*Math.max(0,nx*azimuth[0]+ny*azimuth[1]);
      const cycle=(t*(.73+calm*.85)-x*azimuth[0]*.63-y*azimuth[1]*.63+.12*Math.sin(i*4.79));
      groups.push({face,a,b,pa,pb,nx,ny,facing,cycle,i,plane});
    }
    out.save();out.lineCap='round';
    for(const o of groups){
      const {face,a,b,pa,pb,nx,ny,facing,cycle,i,plane}=o;
      // Shoreward swash and a fainter reflected ripple move independently of the horizon.
      ringStroke(pa,pb,.0,.16,true);
      const phase=((cycle%1)+1)%1;
      const gust=.55+.45*Math.sin(t*.73+i*.027);
      const reach=(.15+calm*.57)*(.66+.34*facing);
      const pos=(phase<.68?1-phase/.68:(phase-.68)/.32*.68);
      const run=.019+reach*pos*pos;
      const alpha=(.031+.40*calm*facing)*Math.sin(Math.PI*phase)*(.73+.27*gust);
      if(alpha>.025){
        const p=screen(a[0]+nx*run,a[1]+ny*run,plane),q=screen(b[0]+nx*run,b[1]+ny*run,plane);
        ringStroke(p,q,.24+calm*.39,alpha,false);
        const outer=run+.045+calm*.21;
        ringStroke(screen(a[0]+nx*outer,a[1]+ny*outer,plane),screen(b[0]+nx*outer,b[1]+ny*outer,plane),.33,alpha*.40,false);

      }
      const sigh=(phase-.55)/.24;
      if(calm>.41&&facing>.60&&i%3!==0&&sigh>0&&sigh<1){
        const clump=(1-sigh),step=.035+sigh*(.12+.1*calm);
        const ab=[[.21,.8],[.58,.63],[.83,.43]];
        for(const [fraction,k] of ab){
          const p=screen(a[0]+(b[0]-a[0])*fraction+nx*step*k,a[1]+(b[1]-a[1])*fraction+ny*step*k,plane);
          out.fillStyle='rgba(222,246,231,'+(.76*calm*clump*facing)+')';
          out.beginPath();out.ellipse(p[0],p[1]-(1.9*calm*Math.sin(Math.PI*sigh)),.56+calm*k,.25+calm*.39,0,0,Math.PI*2);out.fill();
        }
      }
    }
    out.restore();

  }};
};
})();