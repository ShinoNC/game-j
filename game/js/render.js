// render.js — canvas drawing: layered sea, Leviathan cross-section, plots, colonists, fx.
// MiMo UI Spec v3.0 §5: 7 parallax layers, fixed warm key light #FFD9A0 @25% top-left,
// cyan bioluminescent rim #35E0C8 @18% from below, biome palette crossfade 400ms.
import {BIOMES, BUILDINGS, RECIPES, RES_LABEL, COLS, ROWS, hostMax, DAY_SECONDS} from './state.js';
import {biome} from './sim.js';
import {stripEmoji} from './icons.js';

const RM = typeof matchMedia!=='undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function hexRgb(h){ const n=parseInt(h.slice(1),16); return [n>>16&255, n>>8&255, n&255]; }
function mix(a,b,k){ return `rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*k)).join(',')})`; }
// Palette crossfade: displayed palette eases toward the target biome over ~400ms (never a hard cut).
let _pal=null, _palT=0;
function paletteFor(b, t){
  const target={sky0:hexRgb(b.sky[0]), sky1:hexRgb(b.sky[1]), water:hexRgb(b.sea), fog:hexRgb(b.fog||'#2E8C82'), accent:hexRgb(b.accent||'#7CE8B0')};
  if(!_pal){ _pal=target; _palT=t; return {sky0:b.sky[0],sky1:b.sky[1],water:b.sea,fog:b.fog,accent:b.accent}; }
  const dt=Math.min(0.05, Math.max(0, t-_palT)); _palT=t;
  const k=1-Math.exp(-dt/0.13); // ~400ms to settle
  for(const key of Object.keys(target)) _pal[key]=_pal[key].map((v,i)=>v+(target[key][i]-v)*k);
  const css={}; for(const key of Object.keys(target)) css[key]=mix(_pal[key],_pal[key],0);
  return css;
}

// Number labels glued onto objects — solid pill + IBM Plex Mono (Spec §3: numbers in Plex Mono).
function pill(ctx, cx, y, text, fg='#fff', bg='rgba(6,34,46,.88)', size=14){
  ctx.font=`600 ${size}px 'IBM Plex Mono',monospace`; ctx.textAlign='center';
  const w=ctx.measureText(text).width;
  ctx.fillStyle=bg; ctx.beginPath(); ctx.roundRect(cx-w/2-6, y-size+2, w+12, size+7, 5); ctx.fill();
  ctx.fillStyle=fg; ctx.fillText(text, cx, y+2);
}
// Compact output-rate label for a building plot (the mechanic's number, on the object).
const RES_SHORT={driedKrill:'dry',rope:'rope',thatch:'thatch',shellPlate:'shell',kelpPaste:'paste',ration:'ration',tools:'tools',anchorKit:'anchor'};
const BUILD_TAG={tent:'+2 beds',brazier:'warmth',cistern:'+water',trough:'feed +15',tower:'guards'};
function buildTag(key){
  const r=RECIPES[key];
  if(r){ const [ok,ov]=Object.entries(r.out)[0]; return `+${ov} ${RES_SHORT[ok]||ok}/${r.cycle}s`; }
  return BUILD_TAG[key]||'';
}

// Vector building glyphs drawn on plots (replace emoji text): simple ink shapes, brass on wood.
function drawBuildingIcon(ctx,key,cx,cy,s){
  ctx.save(); ctx.translate(cx,cy); ctx.scale(s/24,s/24);
  ctx.strokeStyle='#ffe9a8'; ctx.fillStyle='rgba(255,233,168,.9)'; ctx.lineWidth=2; ctx.lineCap='round'; ctx.lineJoin='round';
  const line=(x1,y1,x2,y2)=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
  switch(key){
    case 'tent': ctx.beginPath();ctx.moveTo(-9,8);ctx.lineTo(0,-8);ctx.lineTo(9,8);ctx.closePath();ctx.stroke(); ctx.beginPath();ctx.moveTo(0,-1);ctx.lineTo(-3.5,8);ctx.lineTo(3.5,8);ctx.closePath();ctx.fill(); break;
    case 'rack': line(-8,9,-8,-7); line(8,9,8,-7); line(-8,-5,8,-5); line(-8,1,8,1); line(-4,-5,-4,-2); line(0,-5,0,-2); line(4,-5,4,-2); break;
    case 'loom': ctx.strokeRect(-7,-8,14,16); line(-7,-3,7,-3); line(-7,2,7,2); line(-7,6,7,6); break;
    case 'vat': ctx.beginPath();ctx.moveTo(-5,-7);ctx.lineTo(5,-7);ctx.lineTo(4,-3);ctx.lineTo(5,6);ctx.quadraticCurveTo(5,9,2,9);ctx.lineTo(-2,9);ctx.quadraticCurveTo(-5,9,-5,6);ctx.lineTo(-4,-3);ctx.closePath();ctx.stroke(); ctx.beginPath();ctx.moveTo(-4.5,1);ctx.quadraticCurveTo(-2,-1,0,1);ctx.quadraticCurveTo(2,3,4.5,1);ctx.stroke(); break;
    case 'shell': ctx.beginPath();ctx.arc(0,1,7,Math.PI*0.15,Math.PI*1.85);ctx.stroke(); ctx.beginPath();ctx.arc(0,1,4,Math.PI*0.2,Math.PI*1.8);ctx.stroke(); ctx.beginPath();ctx.arc(0,1,1.4,0,7);ctx.fill(); break;
    case 'galley': ctx.beginPath();ctx.moveTo(-8,-1);ctx.lineTo(8,-1);ctx.lineTo(7,5);ctx.quadraticCurveTo(6,8,3,8);ctx.lineTo(-3,8);ctx.quadraticCurveTo(-6,8,-7,5);ctx.closePath();ctx.stroke(); line(-9,-1,9,-1); line(-2,-4,-2,-7); line(2,-4,2,-7); break;
    case 'vent': ctx.beginPath();ctx.moveTo(0,-9);ctx.quadraticCurveTo(4,-3,5,2);ctx.quadraticCurveTo(6,7,0,8);ctx.quadraticCurveTo(-6,7,-5,2);ctx.quadraticCurveTo(-4,-3,0,-9);ctx.fill(); break;
    case 'anchor': ctx.beginPath();ctx.arc(0,-6,2,0,7);ctx.stroke(); line(0,-4,0,8); line(-4,-1,4,-1); ctx.beginPath();ctx.moveTo(-7,3);ctx.quadraticCurveTo(-6,8,0,8);ctx.quadraticCurveTo(6,8,7,3);ctx.stroke(); break;
    case 'tower': line(-4,9,-4,-3); line(4,9,4,-3); line(-6,-3,6,-3); line(-5,-7,5,-7); line(0,-7,0,-10); ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(4,-9);ctx.lineTo(0,-8);ctx.fill(); break;
    case 'trough': ctx.beginPath();ctx.moveTo(-8,-3);ctx.lineTo(8,-3);ctx.lineTo(6.5,6);ctx.lineTo(-6.5,6);ctx.closePath();ctx.stroke(); line(-9,-3,9,-3); break;
    case 'brazier': ctx.beginPath();ctx.moveTo(-8,1);ctx.quadraticCurveTo(0,7,8,1);ctx.stroke(); line(-4,6,-6,9); line(4,6,6,9); ctx.beginPath();ctx.moveTo(0,-7);ctx.quadraticCurveTo(3,-3,2,0);ctx.quadraticCurveTo(1,2,-1,1);ctx.quadraticCurveTo(-3,-1,0,-7);ctx.fill(); break;
    case 'cistern': ctx.strokeRect(-6,-6,12,15); line(-6,-1,6,-1); line(-6,4,6,4); ctx.beginPath();ctx.moveTo(0,-9);ctx.quadraticCurveTo(2.5,-6,0,-4.5);ctx.quadraticCurveTo(-2.5,-6,0,-9);ctx.fill(); break;
    default: ctx.beginPath();ctx.arc(0,0,5,0,7);ctx.stroke();
  }
  ctx.restore();
}
// Vector harvest-node glyphs (krill / kelp / barnacle) floating on the sea.
function drawNodeIcon(ctx,key,x,y,s,t){
  ctx.save(); ctx.translate(x,y); ctx.scale(s/24,s/24);
  ctx.strokeStyle='#dff6ff'; ctx.fillStyle='#dff6ff'; ctx.lineWidth=2; ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.shadowColor='rgba(0,0,0,.55)'; ctx.shadowBlur=4;
  if(key==='krill'){
    ctx.beginPath(); ctx.arc(1,0,6.5,Math.PI*0.6,Math.PI*1.95); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5,4); ctx.lineTo(-8,8); ctx.moveTo(-3,5.5); ctx.lineTo(-4,9.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(4.5,-2.5,1.1,0,7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5,-5); ctx.quadraticCurveTo(8,-8,10,-8); ctx.stroke();
  } else if(key==='kelp'){
    for(const dx of [-5,0,5]){ ctx.beginPath(); ctx.moveTo(dx,9);
      ctx.bezierCurveTo(dx-3,4,dx+3,0,dx-1,-5+Math.sin(t*2+dx)*1.5); ctx.stroke(); }
  } else {
    ctx.beginPath(); ctx.moveTo(-7,7); ctx.lineTo(-3,-5); ctx.lineTo(3,-5); ctx.lineTo(7,7); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4.5,1.5); ctx.lineTo(4.5,1.5); ctx.moveTo(-3,-2.5); ctx.lineTo(3,-2.5); ctx.stroke();
  }
  ctx.restore();
}

export function plotRect(W,H,p){
  const backY=H*0.43, rowH=H*0.085, left=W*0.04, span=W*0.68;
  const w=span/COLS;
  return {x:left+p.c*w+3, y:backY+p.r*rowH, w:w-6, h:rowH-8};
}
export function plotAt(W,H,x,y,plots){
  for(let i=0;i<plots.length;i++){ const r=plotRect(W,H,plots[i]); if(x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h) return i; }
  return -1;
}
function waveLine(ctx,W,y,t,amp,spd,phase){
  ctx.beginPath();
  for(let x=0;x<=W;x+=20){ const yy=y+Math.sin(x*0.015+t*spd+phase)*amp; x===0?ctx.moveTo(x,yy):ctx.lineTo(x,yy); }
  ctx.stroke();
}

export function draw(ctx,W,H,s,t,selPlot){
  const b=biome(s);
  const pal=paletteFor(b,t);
  const stormy=b.hazard==='storm';
  // storm impact shake: 6px (disabled under prefers-reduced-motion, Spec §7)
  if(s.shakeT>0 && !RM){ ctx.save(); ctx.translate((Math.random()-0.5)*12,(Math.random()-0.5)*12); }
  else ctx.save();
  // L7: sky gradient (biome palette, crossfaded 400ms)
  const sky=ctx.createLinearGradient(0,0,0,H*0.55);
  sky.addColorStop(0,pal.sky0); sky.addColorStop(1,pal.sky1);
  ctx.fillStyle=sky; ctx.fillRect(0,0,W,H*0.55);
  // Fixed warm key light from top-left #FFD9A0 @25% (storm: #B0A8FF @15%)
  const keyCol=(stormy||s.storm)?'176,168,255':'255,217,160';
  const keyA=(stormy||s.storm)?0.15:0.25;
  const key=ctx.createLinearGradient(0,0,W*0.7,H*0.6);
  key.addColorStop(0,`rgba(${keyCol},${keyA})`); key.addColorStop(1,`rgba(${keyCol},0)`);
  ctx.fillStyle=key; ctx.fillRect(0,0,W,H*0.6);
  // Storm lightning: full-screen white 12%, 80ms ×2, 400ms apart
  if(s.storm && !RM){ const ph=(t*1000)%2400; if(ph<80||(ph>=480&&ph<560)){ ctx.fillStyle='rgba(255,255,255,.12)'; ctx.fillRect(0,0,W,H); } }
  // Day cycle tint: ±6% warmth across the 105s day
  const dayK=Math.sin(((s.dayT||0)/DAY_SECONDS)*Math.PI*2);
  if(dayK>0){ ctx.fillStyle=`rgba(255,170,90,${(dayK*0.06).toFixed(3)})`; ctx.fillRect(0,0,W,H); }
  else { ctx.fillStyle=`rgba(90,140,255,${(-dayK*0.06).toFixed(3)})`; ctx.fillRect(0,0,W,H); }
  // sun glow (dimmer in storm) — visible light source in the biome's own colour (skill §9.2)
  const sunA=stormy?0.35:0.95;
  const sunCol=b.sun||'#fff4c8';
  const glow=ctx.createRadialGradient(W*0.85,H*0.12,4,W*0.85,H*0.12,H*0.26);
  glow.addColorStop(0,sunCol); glow.addColorStop(1,'rgba(255,244,200,0)');
  ctx.globalAlpha=sunA*0.75; ctx.fillStyle=glow; ctx.fillRect(W*0.58,0,W*0.42,H*0.42); ctx.globalAlpha=1;
  // soft sun rays fanning from the disc
  ctx.globalAlpha=sunA*0.10; ctx.fillStyle=sunCol;
  for(let i=0;i<3;i++){ const a=2.35+i*0.42;
    ctx.beginPath(); ctx.moveTo(W*0.85,H*0.12);
    ctx.lineTo(W*0.85+Math.cos(a)*H*0.62, H*0.12+Math.sin(a)*H*0.62);
    ctx.lineTo(W*0.85+Math.cos(a+0.16)*H*0.62, H*0.12+Math.sin(a+0.16)*H*0.62);
    ctx.closePath(); ctx.fill(); }
  ctx.globalAlpha=1;
  ctx.globalAlpha=sunA; ctx.fillStyle=sunCol; ctx.beginPath(); ctx.arc(W*0.85,H*0.12,H*0.045,0,7); ctx.fill(); ctx.globalAlpha=1;
  // far layer: distant islands, 2 parallax depths (skill §9.1)
  ctx.fillStyle='rgba(20,60,70,.20)';
  for(let i=0;i<3;i++){ const ix=((i*0.37+t*0.0012)%1.15-0.07)*W;
    ctx.beginPath(); ctx.moveTo(ix-90,H*0.55); ctx.quadraticCurveTo(ix,H*0.49,ix+100,H*0.55); ctx.fill(); }
  ctx.fillStyle='rgba(16,52,62,.38)';
  for(let i=0;i<3;i++){ const ix=((i*0.41+0.13+t*0.0025)%1.15-0.07)*W;
    ctx.beginPath(); ctx.moveTo(ix-60,H*0.55); ctx.quadraticCurveTo(ix,H*0.465,ix+70,H*0.55); ctx.fill(); }
  // L6: far fog band (biome fog tint, haze 26%)
  const fogRgb=hexRgb(b.fog||'#2E8C82');
  const mist=ctx.createLinearGradient(0,H*0.44,0,H*0.60);
  mist.addColorStop(0,`rgba(${fogRgb.join(',')},0)`); mist.addColorStop(0.55,`rgba(${fogRgb.join(',')},.26)`); mist.addColorStop(1,`rgba(${fogRgb.join(',')},0)`);
  ctx.fillStyle=mist; ctx.fillRect(0,H*0.44,W,H*0.16);
  // clouds: 3 parallax layers (far small/slow, mid, near large with shaded base)
  ctx.fillStyle='rgba(255,255,255,.38)';
  for(let i=0;i<4;i++){ const cx=((i*0.29+t*0.0014*(1+i*0.2))%1.2-0.1)*W, cy=H*(0.04+(i%2)*0.035);
    ctx.beginPath(); ctx.ellipse(cx,cy,W*0.032,H*0.013,0,0,7); ctx.fill(); }
  ctx.fillStyle='rgba(255,255,255,.55)';
  for(let i=0;i<4;i++){ const cx=((i*0.27+t*0.003*(1+i*0.25))%1.2-0.1)*W, cy=H*(0.07+(i%2)*0.045);
    ctx.beginPath(); ctx.ellipse(cx,cy,W*0.042,H*0.017,0,0,7); ctx.ellipse(cx+W*0.025,cy+3,W*0.028,H*0.014,0,0,7); ctx.fill(); }
  for(let i=0;i<5;i++){ const cx=((i*0.23+ t*0.005*(1+i*0.3))%1.2-0.1)*W, cy=H*(0.10+ (i%3)*0.05);
    ctx.fillStyle='rgba(210,225,235,.55)';
    ctx.beginPath(); ctx.ellipse(cx,cy+5,W*0.05,H*0.02,0,0,7); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.ellipse(cx,cy,W*0.05,H*0.022,0,0,7); ctx.ellipse(cx+W*0.03,cy+4,W*0.035,H*0.018,0,0,7); ctx.ellipse(cx-W*0.028,cy+3,W*0.03,H*0.015,0,0,7); ctx.fill(); }
  // birds
  ctx.strokeStyle='rgba(30,50,60,.7)'; ctx.lineWidth=2;
  for(let i=0;i<4;i++){ const bx=((i*0.31+t*0.012*(1+i*0.15))%1.15-0.07)*W, by=H*(0.14+(i%3)*0.05)+Math.sin(t*2+i)*4, f=Math.sin(t*6+i*2)*4;
    ctx.beginPath(); ctx.moveTo(bx-8,by+f); ctx.quadraticCurveTo(bx-3,by-3,bx,by); ctx.quadraticCurveTo(bx+3,by-3,bx+8,by+f); ctx.stroke(); }
  // storm telegraph: dark clouds gather over 20s
  if(s.storm){
    const k=1-(s.storm.t/20);
    ctx.fillStyle=`rgba(20,26,40,${0.15+k*0.45})`; ctx.fillRect(0,0,W,H*0.5);
    ctx.fillStyle=`rgba(30,36,54,${0.35+k*0.4})`;
    for(let i=0;i<6;i++){ const cx=((i*0.19+t*0.01)%1.1-0.05)*W, cy=H*(0.04+(i%3)*0.05);
      ctx.beginPath(); ctx.ellipse(cx,cy,W*0.09,H*0.035,0,0,7); ctx.fill(); }
    ctx.font='700 30px Cinzel,serif'; ctx.textAlign='center'; ctx.lineWidth=5; ctx.strokeStyle='rgba(6,34,46,.92)';
    const st=`STORM Lv${s.storm.level} IN ${Math.ceil(s.storm.t)}s`;
    ctx.strokeText(st,W*0.19,H*0.2); ctx.fillStyle='#ffd98a'; ctx.fillText(st,W*0.19,H*0.2);
  }
  // rain in storm biomes / during telegraph
  if(stormy||s.storm){ ctx.strokeStyle='rgba(220,235,255,.45)'; ctx.lineWidth=1.5;
    for(let i=0;i<40;i++){ const rx=((i*97+t*420)%(W+40))-20, ry=((i*61+t*640)%(H*0.6));
      ctx.beginPath(); ctx.moveTo(rx,ry); ctx.lineTo(rx-5,ry+12); ctx.stroke(); } }
  // rival skiff approaching from the right
  if(s.skiff){
    const k=1-(s.skiff.t/15), sx=W*(1.05-k*0.35), sy=H*0.66+Math.sin(t*2)*3;
    ctx.fillStyle='#2a2a3a';
    ctx.beginPath(); ctx.moveTo(sx-26,sy); ctx.lineTo(sx+26,sy); ctx.lineTo(sx+16,sy+10); ctx.lineTo(sx-16,sy+10); ctx.fill();
    ctx.fillRect(sx-2,sy-22,3,22);
    ctx.fillStyle='#c94f4f'; ctx.beginPath(); ctx.moveTo(sx+1,sy-22); ctx.lineTo(sx+16,sy-16); ctx.lineTo(sx+1,sy-11); ctx.fill();
    ctx.font='600 20px Cinzel,serif'; ctx.textAlign='center'; ctx.lineWidth=4; ctx.strokeStyle='rgba(6,34,46,.92)';
    ctx.strokeText(`SKIFF ${Math.ceil(s.skiff.t)}s`,sx,sy-30); ctx.fillStyle='#ff8a7a'; ctx.fillText(`SKIFF ${Math.ceil(s.skiff.t)}s`,sx,sy-30);
  }
  // --- sea: far band (biome water colour, crossfaded) ---
  const sea=ctx.createLinearGradient(0,H*0.55,0,H);
  sea.addColorStop(0,pal.water); sea.addColorStop(1,'#04202e');
  ctx.fillStyle=sea; ctx.fillRect(0,H*0.55,W,H*0.45);
  // L5: sea surface line-art (2px stroke, white 10%)
  ctx.strokeStyle='rgba(255,255,255,.10)'; ctx.lineWidth=2;
  for(let i=0;i<4;i++) waveLine(ctx,W,H*0.57+i*H*0.035,t*0.35,2.5,0.9,i*1.7);
  // L4: water column + krill particles (40 × 2–3px, parallax .6)
  ctx.fillStyle='rgba(255,190,210,.5)';
  for(let i=0;i<40;i++){ const px=((i*97+t*18)%W), py=H*0.58+((i*53)%(H*0.3))+Math.sin(t*1.4+i)*2;
    ctx.beginPath(); ctx.arc(px,py,1+(i%2),0,7); ctx.fill(); }
  // cyan bioluminescent rim from below #35E0C8 @18% (the game's light signature)
  const rim=ctx.createLinearGradient(0,H*0.7,0,H);
  rim.addColorStop(0,'rgba(53,224,200,0)'); rim.addColorStop(1,'rgba(53,224,200,.18)');
  ctx.fillStyle=rim; ctx.fillRect(0,H*0.7,W,H*0.3);
  // sun glints on the water (short bright dashes drifting with the swell)
  ctx.strokeStyle='rgba(255,246,200,.5)'; ctx.lineWidth=2;
  for(let i=0;i<16;i++){ const gx=((i*83+t*26)%W), gy=H*0.58+((i*37)%(H*0.12))+Math.sin(t*1.6+i)*2;
    ctx.beginPath(); ctx.moveTo(gx,gy); ctx.lineTo(gx+7+((i*13)%9),gy); ctx.stroke(); }
  // fish school shimmer
  if(s.schoolT>0){ ctx.fillStyle='rgba(255,190,210,.5)';
    for(let i=0;i<26;i++){ const fx2=((i*53+t*90)%(W*0.3))+W*0.02, fy=H*0.6+((i*29)%40)+Math.sin(t*3+i)*3;
      ctx.beginPath(); ctx.ellipse(fx2,fy,5,2,0,0,7); ctx.fill(); } }

  // --- Leviathan body: breathing + swimming ---
  const breathe=1+Math.sin(t*0.55)*0.012;
  const bob=Math.sin(t*0.7)*H*0.006;
  const backY=H*0.43+bob;
  // soft shadow the body casts on the water
  ctx.fillStyle='rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(W*0.5,H*0.90,W*0.46,H*0.07,0,0,7); ctx.fill();
  ctx.save(); ctx.translate(W*0.5,H*0.68); ctx.scale(breathe,breathe); ctx.translate(-W*0.5,-H*0.68);
  const bodyGrad=ctx.createLinearGradient(0,backY-H*0.04,0,H*0.95);
  bodyGrad.addColorStop(0,'#5d8f74'); bodyGrad.addColorStop(0.35,'#3d6b5a'); bodyGrad.addColorStop(1,'#24473a');
  ctx.fillStyle=bodyGrad;
  ctx.beginPath();
  ctx.moveTo(W*0.02,H*0.78);
  ctx.bezierCurveTo(W*0.06,H*0.55, W*0.2,backY-H*0.02, W*0.45,backY-H*0.03);
  ctx.bezierCurveTo(W*0.7,backY-H*0.035, W*0.9,backY+H*0.01, W*0.99,H*0.62);
  ctx.bezierCurveTo(W*0.9,H*0.85, W*0.6,H*0.95, W*0.35,H*0.93);
  ctx.bezierCurveTo(W*0.15,H*0.92, W*0.04,H*0.88, W*0.02,H*0.78);
  ctx.fill();
  // L3: cyan glowing lower rim on the cross-section body (Spec §5)
  ctx.strokeStyle='rgba(53,224,200,.55)'; ctx.lineWidth=2.5; ctx.shadowColor='rgba(53,224,200,.6)'; ctx.shadowBlur=8;
  ctx.beginPath(); ctx.moveTo(W*0.04,H*0.86);
  ctx.bezierCurveTo(W*0.3,H*0.94, W*0.7,H*0.94, W*0.97,H*0.66); ctx.stroke();
  ctx.shadowBlur=0;
  // belly light band + scale arcs (low-alpha rows following the back curve)
  ctx.fillStyle='rgba(190,220,190,.16)'; ctx.beginPath(); ctx.ellipse(W*0.5,H*0.84,W*0.38,H*0.075,0,0,7); ctx.fill();
  ctx.strokeStyle='rgba(20,50,38,.22)'; ctx.lineWidth=1.6;
  for(let rI=0;rI<3;rI++){ const yy=backY+H*(0.10+rI*0.09);
    for(let i=0;i<14;i++){ const sx=W*(0.10+i*0.06), sr=W*0.028;
      ctx.beginPath(); ctx.arc(sx,yy+Math.sin(i*1.3+rI)*2,sr,Math.PI*0.15,Math.PI*0.85); ctx.stroke(); } }
  // dorsal ridge bumps along the spine
  ctx.fillStyle='rgba(30,64,50,.55)';
  for(let i=0;i<9;i++){ const rx=W*(0.16+i*0.085), ry=backY-H*0.028+Math.sin(i*0.9)*2;
    ctx.beginPath(); ctx.ellipse(rx,ry,W*0.014,H*0.012,0,Math.PI,0); ctx.fill(); }
  ctx.fillStyle='rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(W*0.5,H*0.86,W*0.4,H*0.09,0,0,7); ctx.fill();
  // barnacle clusters, two-tone (pale shell + dark centre) — count reads as armor
  const nB=Math.round(s.host.armor/6);
  for(let i=0;i<nB;i++){ const bx=W*(0.1+ (i*0.047)%0.8), by=H*(0.7+ ((i*37)%10)/10*0.16), br=4+(i%3);
    ctx.fillStyle='#e8ddc0'; ctx.beginPath(); ctx.arc(bx,by,br,0,7); ctx.fill();
    ctx.fillStyle='rgba(90,80,55,.8)'; ctx.beginPath(); ctx.arc(bx,by,br*0.4,0,7); ctx.fill(); }
  ctx.fillStyle='#10241c'; ctx.beginPath(); ctx.arc(W*0.93,H*0.66,7,0,7); ctx.fill();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(W*0.932,H*0.657,2.5,0,7); ctx.fill();
  ctx.fillStyle='#2c5244'; ctx.beginPath(); ctx.moveTo(W*0.05,H*0.74); ctx.lineTo(W*0.005,H*0.6+Math.sin(t*1.3)*6); ctx.lineTo(W*0.1,H*0.66); ctx.fill();
  ctx.restore();
  // blowhole spout every ~7s
  const spoutPhase=(t%7);
  if(spoutPhase<0.7){ ctx.fillStyle='rgba(230,245,255,.8)';
    for(let i=0;i<10;i++){ const a=(i/10)*Math.PI, r=spoutPhase*46;
      ctx.beginPath(); ctx.arc(W*0.9+Math.cos(a)*r*0.5, backY+2-Math.sin(a)*r, 2.5,0,7); ctx.fill(); } }
  // waterline foam
  ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=3;
  waveLine(ctx,W,H*0.72+bob,t,3,1.6,0);
  // host vitals glued onto the body (skill §9.4): HP + armor readable in-scene,
  // riding just above the back at the left flank (clear of DOM panels + NEXT banner)
  pill(ctx, W*0.12, backY-28, `HOST HP ${Math.round(s.host.health)}/${hostMax(s)} · ARMOR ${Math.round(s.host.armor)}`, s.host.health<30?'#ffb3a0':'#ffe9a8', 'rgba(6,34,46,.88)', 14);
  if(s.parasiteWarn){ const px=W*0.6,py=backY+H*0.16, pl=0.5+0.5*Math.sin(t*8);
    ctx.fillStyle=`rgba(201,79,124,${0.35+pl*0.4})`; ctx.beginPath(); ctx.ellipse(px,py,16,9,0.4,0,7); ctx.fill();
    ctx.font='700 22px Cinzel,serif'; ctx.textAlign='center'; ctx.lineWidth=5; ctx.strokeStyle='rgba(6,34,46,.92)';
    ctx.strokeText(`PARASITE IN ${Math.ceil(s.parasiteWarn.t)}s`,px,py-18); ctx.fillStyle='#ffb3c8'; ctx.fillText(`PARASITE IN ${Math.ceil(s.parasiteWarn.t)}s`,px,py-18); }
  if(s.parasite){ ctx.fillStyle='#c94f7c'; const px=W*0.6,py=backY+H*0.16; ctx.beginPath(); ctx.ellipse(px,py,16,9,0.4,0,7); ctx.fill();
    ctx.font='700 24px Cinzel,serif'; ctx.textAlign='center'; ctx.lineWidth=5; ctx.strokeStyle='rgba(6,34,46,.92)';
    ctx.strokeText(`PARASITE ${Math.ceil(s.parasite.t)}s`,px,py-18); ctx.fillStyle='#fff'; ctx.fillText(`PARASITE ${Math.ceil(s.parasite.t)}s`,px,py-18); }

  // plots
  for(let i=0;i<s.plots.length;i++){
    const p=s.plots[i]; const r=plotRect(W,H,p); r.y+=bob;
    if(!p.unlocked){ ctx.fillStyle='rgba(20,50,40,.55)'; ctx.fillRect(r.x,r.y,r.w,r.h);
      // sprout glyph: stem + two leaves (growth zone not yet grown)
      ctx.strokeStyle='rgba(160,230,170,.95)'; ctx.lineWidth=2; ctx.lineCap='round';
      const sx=r.x+r.w/2, sy=r.y+r.h/2+6;
      ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(sx,sy-9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx,sy-6); ctx.quadraticCurveTo(sx-7,sy-8,sx-7,sy-13); ctx.quadraticCurveTo(sx-2,sy-12,sx,sy-8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx,sy-8); ctx.quadraticCurveTo(sx+7,sy-10,sx+7,sy-15); ctx.quadraticCurveTo(sx+2,sy-14,sx,sy-10); ctx.stroke();
      continue; }
    // plot shadow + wood planks (horizontal grain + nail dots)
    ctx.fillStyle='rgba(0,0,0,.28)'; ctx.fillRect(r.x+2,r.y+3,r.w,r.h);
    const wood=ctx.createLinearGradient(r.x,r.y,r.x,r.y+r.h);
    wood.addColorStop(0, i===selPlot ? '#9a7a44' : '#7a5f38'); wood.addColorStop(1, i===selPlot ? '#7d6132' : '#5d482a');
    ctx.fillStyle=wood; ctx.fillRect(r.x,r.y,r.w,r.h);
    ctx.strokeStyle='rgba(0,0,0,.22)'; ctx.lineWidth=1;
    for(let py=r.y+r.h/3; py<r.y+r.h-2; py+=r.h/3){ ctx.beginPath(); ctx.moveTo(r.x+2,py); ctx.lineTo(r.x+r.w-2,py); ctx.stroke(); }
    ctx.fillStyle='rgba(0,0,0,.35)';
    for(const [nx2,ny2] of [[r.x+4,r.y+4],[r.x+r.w-4,r.y+4],[r.x+4,r.y+r.h-4],[r.x+r.w-4,r.y+r.h-4]]){ ctx.beginPath(); ctx.arc(nx2,ny2,1.3,0,7); ctx.fill(); }
    ctx.strokeStyle= i===selPlot ? '#ffd98a':'rgba(0,0,0,.45)'; ctx.lineWidth= i===selPlot?3:1; ctx.strokeRect(r.x,r.y,r.w,r.h);
    if(i===selPlot){ ctx.strokeStyle='rgba(255,217,138,.35)'; ctx.lineWidth=6; ctx.strokeRect(r.x-2,r.y-2,r.w+4,r.h+4); }
    if(p.building){
      drawBuildingIcon(ctx, p.building, r.x+r.w/2, r.y+r.h*0.52, Math.min(30,r.h*0.66));
      // production tag glued onto the building (skill §9.4) — shown while it actually runs;
      // staggered vertically on alternate plots so wide pills never collide with neighbours
      const tag=buildTag(p.building);
      if(tag && (p.staff.length || !RECIPES[p.building])) pill(ctx, r.x+r.w/2, r.y+(i%2?25:11), tag+((p.level||1)===2?' ·Lv2':''), '#ffe9a8', 'rgba(6,34,46,.85)', 14);
      else if((p.level||1)===2){ ctx.fillStyle='#ffd98a'; ctx.font='600 14px "IBM Plex Mono",monospace'; ctx.textAlign='center'; ctx.fillText('Lv2',r.x+r.w-13,r.y+11); }
      // live production progress bar (real sim progress / recipe cycle)
      const rec=RECIPES[p.building];
      if(rec && p.staff.length){ const frac=Math.min(1,(p.progress||0)/rec.cycle);
        ctx.fillStyle='rgba(0,0,0,.5)'; ctx.fillRect(r.x+5,r.y+r.h-8,r.w-10,4);
        ctx.fillStyle='#7be0a3'; ctx.fillRect(r.x+5,r.y+r.h-8,(r.w-10)*frac,4); }
      // staff as little worker figures (head + body), one per assigned colonist
      for(let k=0;k<p.staff.length;k++){ const wx=r.x+r.w/2+(k-(p.staff.length-1)/2)*11, wy=r.y+r.h-13;
        ctx.fillStyle='#f2c14e'; ctx.beginPath(); ctx.arc(wx,wy-4,2.6,0,7); ctx.fill();
        ctx.fillStyle='#31587a'; ctx.fillRect(wx-2.4,wy-1.5,4.8,5); }
      if(p.building==='brazier'){ ctx.fillStyle='rgba(255,150,50,.25)'; ctx.beginPath(); ctx.arc(r.x+r.w/2,r.y+r.h/2,r.w*0.9,0,7); ctx.fill(); }
    } else {
      ctx.fillStyle='rgba(255,255,255,.92)'; ctx.font='600 14px "IBM Plex Mono",monospace'; ctx.textAlign='center'; ctx.fillText('empty plot',r.x+r.w/2,r.y+r.h/2+4);
    }
  }

  // harvest nodes (sea sides) — vector glyphs + stock bar + label pill
  const nodes=[['krill',W*0.06],['kelp',W*0.16],['barnacle',W*0.86]];
  for(const [k,nx] of nodes){
    const ny=H*0.62+Math.sin(t*1.8+nx)*4;
    // soft ripple ring under the node
    ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.ellipse(nx,ny+10,20+Math.sin(t*2+nx)*3,5,0,0,7); ctx.stroke();
    drawNodeIcon(ctx,k,nx,ny-4,30,t);
    const bio=s.nodes[k].bio;
    ctx.fillStyle='rgba(0,0,0,.55)'; ctx.beginPath(); ctx.roundRect(nx-22,ny+6,44,6,3); ctx.fill();
    ctx.fillStyle= bio<15?'#e85d4f':'#7be0a3'; ctx.beginPath(); ctx.roundRect(nx-22,ny+6,Math.max(3,44*bio/100),6,3); ctx.fill();
    // node label: name + stock level + crew assigned (skill §9.4)
    pill(ctx, nx, ny+26, `${RES_LABEL[k].toUpperCase()} ${Math.round(bio)}% · crew ×${s.harvestAssign[k]||0}`, bio<15?'#ffb3a0':'#fff', 'rgba(6,34,46,.85)', 14);
  }

  // colonists walking the back — hat + coat + stepping legs
  for(const c of s.colonists){
    const cx=c.x*W, cy=backY-H*0.015+Math.abs(Math.sin(t*6+c.id))*2;
    const step=Math.sin(t*7+c.id*1.7)*3;
    ctx.strokeStyle='#22384a'; ctx.lineWidth=2.4; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(cx-1,cy+1); ctx.lineTo(cx-1+step,cy+6); ctx.moveTo(cx+1.5,cy+1); ctx.lineTo(cx+1.5-step,cy+6); ctx.stroke();
    ctx.fillStyle='#31587a'; ctx.fillRect(cx-4,cy-8,8,10);
    ctx.fillStyle='rgba(255,255,255,.25)'; ctx.fillRect(cx-4,cy-8,8,2.5);
    ctx.fillStyle = c.sick>50 ? '#b8a24a' : '#f2c14e';
    ctx.beginPath(); ctx.arc(cx,cy-12,5,0,7); ctx.fill();
    ctx.fillStyle='#7a4a22'; ctx.beginPath(); ctx.ellipse(cx,cy-15.5,6,2,0,Math.PI,0); ctx.fill(); ctx.fillRect(cx-3.4,cy-18.5,6.8,3);
    ctx.font='600 14px "IBM Plex Mono",monospace'; ctx.textAlign='center';
    const nameY=cy-26-(c.id%3)*11;
    ctx.lineWidth=3; ctx.strokeStyle='rgba(255,255,255,.92)'; ctx.strokeText(c.name,cx,nameY);
    ctx.fillStyle='#0b2a3a'; ctx.fillText(c.name,cx,nameY);
    if(c.task==='work'){ ctx.strokeStyle='#ffe9a8'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(cx+7,cy-4); ctx.lineTo(cx+12,cy-9); ctx.moveTo(cx+10,cy-11); ctx.lineTo(cx+14,cy-7); ctx.stroke(); }
    else if(c.task==='harvest'){ ctx.strokeStyle='#ffe9a8'; ctx.lineWidth=1.8;
      ctx.strokeRect(cx+7,cy-6,7,6); ctx.beginPath(); ctx.moveTo(cx+8.5,cy-6); ctx.quadraticCurveTo(cx+10.5,cy-10,cx+12.5,cy-6); ctx.stroke(); }
  }

  // floating numbers (harvest/production/goal)
  if(s.fx) for(const f of s.fx){
    let fx2=W*0.5, fy=H*0.4;
    if(f.plotIdx!=null && s.plots[f.plotIdx]){ const r=plotRect(W,H,s.plots[f.plotIdx]); fx2=r.x+r.w/2+(f.plotIdx%2?30:-30); fy=r.y-30; }
    else if(f.kind==='feed'){ fx2=W*0.5; fy=H*0.3; }
    fy-=f.t*34;
    ctx.globalAlpha=Math.max(0,1-f.t/1.6);
    ctx.font='700 24px Cinzel,serif'; ctx.textAlign='center';
    const fxText=stripEmoji(f.text);
    ctx.lineWidth=4; ctx.strokeStyle='rgba(6,34,46,.9)'; ctx.strokeText(fxText,fx2,fy);
    ctx.fillStyle='#ffe9a8'; ctx.fillText(fxText,fx2,fy);
    ctx.globalAlpha=1;
  }

  // foreground: near waves (two depths) + rock silhouettes cutting the frame edges
  ctx.strokeStyle='rgba(255,255,255,.28)'; ctx.lineWidth=2;
  for(let i=0;i<2;i++) waveLine(ctx,W,H*0.86+i*H*0.03,t,3.5,1.7,i*1.4+0.6);
  ctx.strokeStyle='rgba(255,255,255,.45)'; ctx.lineWidth=3;
  for(let i=0;i<3;i++) waveLine(ctx,W,H*0.92+i*H*0.03,t,4.5,2.3,i*2.2);
  ctx.fillStyle='rgba(4,26,36,.85)';
  ctx.beginPath(); ctx.moveTo(0,H); ctx.lineTo(0,H*0.93); ctx.quadraticCurveTo(W*0.05,H*0.9,W*0.09,H); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W,H); ctx.lineTo(W,H*0.94); ctx.quadraticCurveTo(W*0.96,H*0.91,W*0.92,H); ctx.fill();
  // foam sparkles
  ctx.fillStyle='rgba(255,255,255,.5)';
  for(let i=0;i<14;i++){ const sx=((i*71+t*36)%W), sy=H*0.88+((i*43)%(H*0.1)); ctx.beginPath(); ctx.arc(sx,sy,1.6,0,7); ctx.fill(); }
  // L1: spray foreground (water particles, alpha 8%, fastest, opposite the swim direction)
  if(!RM){ ctx.fillStyle='rgba(230,245,255,.08)';
    for(let i=0;i<26;i++){ const sx=((i*131-t*160)%(W+30)+W+30)%(W+30)-15, sy=H*0.6+((i*67)%(H*0.38))+Math.sin(t*3+i)*3;
      ctx.beginPath(); ctx.arc(sx,sy,2+(i%3),0,7); ctx.fill(); } }

  // permanent soft vignette (depth cue) — darkens corners, keeps centre readable
  const vig=ctx.createRadialGradient(W/2,H/2,H*0.42,W/2,H/2,H*0.85);
  vig.addColorStop(0,'rgba(2,16,24,0)'); vig.addColorStop(1,'rgba(2,16,24,.30)');
  ctx.fillStyle=vig; ctx.fillRect(0,0,W,H);
  // critical danger vignette
  if(s.host.health<25 || s.parasite){
    const pulse=0.14+0.1*Math.sin(t*4);
    const vg=ctx.createRadialGradient(W/2,H/2,H*0.35,W/2,H/2,H*0.75);
    vg.addColorStop(0,'rgba(180,30,30,0)'); vg.addColorStop(1,`rgba(180,30,30,${pulse})`);
    ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
  }

  // event callout — big frozen shout, readable at thumbnail size (centered in the open sea area, clear of the side panel)
  let callout=null;
  if(s.survivedT>0) callout={text:'SURVIVED!', color:'#7be0a3'};
  else if(s.won) callout={text:'THE CALM BEYOND!', color:'#9fe8d8'};
  else if(s.bigStormWarn) callout={text:'GREAT STORM TOMORROW!', color:'#ffd98a'};
  else if(s.schoolT>0) callout={text:'FISH SCHOOL! KRILL ×1.8', color:'#ffe9a8'};
  else if(s.parasite) callout={text:'PARASITE LATCHED ON!', color:'#ff8a7a'};
  if(callout){
    ctx.font='700 34px Cinzel,serif'; ctx.textAlign='center';
    ctx.lineWidth=5; ctx.strokeStyle='rgba(6,34,46,.92)';
    ctx.strokeText(callout.text, W*0.355, H*0.30);
    ctx.fillStyle=callout.color; ctx.fillText(callout.text, W*0.355, H*0.30);
  }
  ctx.restore();
}
