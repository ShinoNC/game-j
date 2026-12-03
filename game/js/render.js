// render.js — canvas drawing: layered sea, Leviathan cross-section, plots, colonists, fx.
import {BIOMES, BUILDINGS, COLS, ROWS} from './state.js';
import {biome} from './sim.js';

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
  const stormy=b.hazard==='storm';
  // --- sky + biome light ---
  const sky=ctx.createLinearGradient(0,0,0,H*0.55);
  sky.addColorStop(0,b.sky[0]); sky.addColorStop(1,b.sky[1]);
  ctx.fillStyle=sky; ctx.fillRect(0,0,W,H*0.55);
  // sun glow (dimmer in storm)
  const sunA=stormy?0.35:0.95;
  const glow=ctx.createRadialGradient(W*0.85,H*0.12,4,W*0.85,H*0.12,H*0.22);
  glow.addColorStop(0,`rgba(255,244,200,${sunA})`); glow.addColorStop(1,'rgba(255,244,200,0)');
  ctx.fillStyle=glow; ctx.fillRect(W*0.6,0,W*0.4,H*0.4);
  ctx.fillStyle=`rgba(255,244,200,${sunA})`; ctx.beginPath(); ctx.arc(W*0.85,H*0.12,H*0.045,0,7); ctx.fill();
  // far layer: distant islands (parallax slow)
  ctx.fillStyle='rgba(20,60,70,.35)';
  for(let i=0;i<3;i++){ const ix=((i*0.37+t*0.002)%1.15-0.07)*W;
    ctx.beginPath(); ctx.moveTo(ix-70,H*0.55); ctx.quadraticCurveTo(ix,H*0.47,ix+80,H*0.55); ctx.fill(); }
  // clouds (2 layers, different speeds)
  ctx.fillStyle='rgba(255,255,255,.5)';
  for(let i=0;i<4;i++){ const cx=((i*0.29+t*0.0022*(1+i*0.2))%1.2-0.1)*W, cy=H*(0.05+(i%2)*0.04);
    ctx.beginPath(); ctx.ellipse(cx,cy,W*0.04,H*0.016,0,0,7); ctx.fill(); }
  ctx.fillStyle='rgba(255,255,255,.8)';
  for(let i=0;i<5;i++){ const cx=((i*0.23+ t*0.005*(1+i*0.3))%1.2-0.1)*W, cy=H*(0.09+ (i%3)*0.05);
    ctx.beginPath(); ctx.ellipse(cx,cy,W*0.05,H*0.022,0,0,7); ctx.ellipse(cx+W*0.03,cy+4,W*0.035,H*0.018,0,0,7); ctx.fill(); }
  // birds
  ctx.strokeStyle='rgba(30,50,60,.7)'; ctx.lineWidth=2;
  for(let i=0;i<4;i++){ const bx=((i*0.31+t*0.012*(1+i*0.15))%1.15-0.07)*W, by=H*(0.14+(i%3)*0.05)+Math.sin(t*2+i)*4, f=Math.sin(t*6+i*2)*4;
    ctx.beginPath(); ctx.moveTo(bx-8,by+f); ctx.quadraticCurveTo(bx-3,by-3,bx,by); ctx.quadraticCurveTo(bx+3,by-3,bx+8,by+f); ctx.stroke(); }
  // rain in storm biomes
  if(stormy){ ctx.strokeStyle='rgba(220,235,255,.45)'; ctx.lineWidth=1.5;
    for(let i=0;i<40;i++){ const rx=((i*97+t*420)%(W+40))-20, ry=((i*61+t*640)%(H*0.6));
      ctx.beginPath(); ctx.moveTo(rx,ry); ctx.lineTo(rx-5,ry+12); ctx.stroke(); } }
  // --- sea: far band ---
  const sea=ctx.createLinearGradient(0,H*0.55,0,H);
  sea.addColorStop(0,b.sea); sea.addColorStop(1,'#04202e');
  ctx.fillStyle=sea; ctx.fillRect(0,H*0.55,W,H*0.45);
  ctx.strokeStyle='rgba(255,255,255,.22)'; ctx.lineWidth=1.5;
  for(let i=0;i<4;i++) waveLine(ctx,W,H*0.57+i*H*0.035,t,2.5,0.9,i*1.7);
  // fish school shimmer
  if(s.schoolT>0){ ctx.fillStyle='rgba(255,190,210,.5)';
    for(let i=0;i<26;i++){ const fx2=((i*53+t*90)%(W*0.3))+W*0.02, fy=H*0.6+((i*29)%40)+Math.sin(t*3+i)*3;
      ctx.beginPath(); ctx.ellipse(fx2,fy,5,2,0,0,7); ctx.fill(); } }

  // --- Leviathan body: breathing + swimming ---
  const breathe=1+Math.sin(t*0.55)*0.012;
  const bob=Math.sin(t*0.7)*H*0.006;
  const backY=H*0.43+bob;
  ctx.save(); ctx.translate(W*0.5,H*0.68); ctx.scale(breathe,breathe); ctx.translate(-W*0.5,-H*0.68);
  ctx.fillStyle='#3d6b5a';
  ctx.beginPath();
  ctx.moveTo(W*0.02,H*0.78);
  ctx.bezierCurveTo(W*0.06,H*0.55, W*0.2,backY-H*0.02, W*0.45,backY-H*0.03);
  ctx.bezierCurveTo(W*0.7,backY-H*0.035, W*0.9,backY+H*0.01, W*0.99,H*0.62);
  ctx.bezierCurveTo(W*0.9,H*0.85, W*0.6,H*0.95, W*0.35,H*0.93);
  ctx.bezierCurveTo(W*0.15,H*0.92, W*0.04,H*0.88, W*0.02,H*0.78);
  ctx.fill();
  ctx.fillStyle='rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(W*0.5,H*0.86,W*0.4,H*0.09,0,0,7); ctx.fill();
  ctx.fillStyle='#e8ddc0';
  const nB=Math.round(s.host.armor/6);
  for(let i=0;i<nB;i++){ const bx=W*(0.1+ (i*0.047)%0.8), by=H*(0.7+ ((i*37)%10)/10*0.16); ctx.beginPath(); ctx.arc(bx,by,4+(i%3),0,7); ctx.fill(); }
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
  if(s.parasite){ ctx.fillStyle='#c94f7c'; const px=W*0.6,py=backY+H*0.16; ctx.beginPath(); ctx.ellipse(px,py,16,9,0.4,0,7); ctx.fill();
    ctx.fillStyle='#fff'; ctx.font='bold 13px Georgia'; ctx.textAlign='center'; ctx.fillText(`PARASITE ${Math.ceil(s.parasite.t)}s`,px,py-16); }

  // plots
  for(let i=0;i<s.plots.length;i++){
    const p=s.plots[i]; const r=plotRect(W,H,p); r.y+=bob;
    if(!p.unlocked){ ctx.fillStyle='rgba(20,50,40,.55)'; ctx.fillRect(r.x,r.y,r.w,r.h);
      ctx.fillStyle='rgba(255,255,255,.5)'; ctx.font='11px Georgia'; ctx.textAlign='center'; ctx.fillText('🌱',r.x+r.w/2,r.y+r.h/2+4); continue; }
    ctx.fillStyle = i===selPlot ? '#8a6d3b' : '#6b5433';
    ctx.fillRect(r.x,r.y,r.w,r.h);
    ctx.strokeStyle= i===selPlot ? '#ffd98a':'rgba(0,0,0,.4)'; ctx.lineWidth= i===selPlot?3:1; ctx.strokeRect(r.x,r.y,r.w,r.h);
    if(p.building){
      const bd=BUILDINGS[p.building];
      ctx.font=`${Math.min(30,r.h*0.62)}px serif`; ctx.textAlign='center';
      ctx.fillText(bd.icon, r.x+r.w/2, r.y+r.h*0.66);
      if((p.level||1)===2){ ctx.fillStyle='#ffd98a'; ctx.font='bold 10px Georgia'; ctx.fillText('Lv2',r.x+r.w-13,r.y+11); }
      if(p.staff.length){ ctx.fillStyle='#ffd98a'; ctx.font='bold 11px Georgia'; ctx.fillText('👷'.repeat(p.staff.length), r.x+r.w/2, r.y+r.h-3); }
      if(p.building==='brazier'){ ctx.fillStyle='rgba(255,150,50,.25)'; ctx.beginPath(); ctx.arc(r.x+r.w/2,r.y+r.h/2,r.w*0.9,0,7); ctx.fill(); }
    } else {
      ctx.fillStyle='rgba(255,255,255,.35)'; ctx.font='11px Georgia'; ctx.textAlign='center'; ctx.fillText('empty plot',r.x+r.w/2,r.y+r.h/2+4);
    }
  }

  // harvest nodes (sea sides)
  const nodes=[['krill','🦐',W*0.06],['kelp','🌿',W*0.16],['barnacle','🐚',W*0.86]];
  ctx.font='26px serif'; ctx.textAlign='center';
  for(const [k,ic,nx] of nodes){
    const ny=H*0.62+Math.sin(t*1.8+nx)*4;
    ctx.fillText(ic,nx,ny);
    const bio=s.nodes[k].bio;
    ctx.fillStyle='rgba(0,0,0,.5)'; ctx.fillRect(nx-22,ny+6,44,6);
    ctx.fillStyle= bio<15?'#e85d4f':'#7be0a3'; ctx.fillRect(nx-22,ny+6,44*bio/100,6);
    ctx.fillStyle='#fff'; ctx.font='bold 11px Georgia'; ctx.fillText(`${k} ×${s.harvestAssign[k]||0}`,nx,ny+24); ctx.font='26px serif';
  }

  // colonists walking the back
  for(const c of s.colonists){
    const cx=c.x*W, cy=backY-H*0.015+Math.abs(Math.sin(t*6+c.id))*2;
    ctx.fillStyle = c.sick>50 ? '#b8a24a' : '#f2c14e';
    ctx.beginPath(); ctx.arc(cx,cy-12,5,0,7); ctx.fill();
    ctx.fillStyle='#31587a'; ctx.fillRect(cx-4,cy-8,8,10);
    ctx.font='bold 11px Georgia'; ctx.textAlign='center';
    ctx.lineWidth=3; ctx.strokeStyle='rgba(255,255,255,.9)'; ctx.strokeText(c.name,cx,cy-22);
    ctx.fillStyle='#0b2a3a'; ctx.fillText(c.name,cx,cy-22);
    if(c.task==='work') ctx.fillText('⚒',cx+10,cy-8);
    else if(c.task==='harvest') ctx.fillText('🧺',cx+10,cy-8);
  }

  // floating numbers (harvest/production/goal)
  if(s.fx) for(const f of s.fx){
    let fx2=W*0.5, fy=H*0.4;
    if(f.plotIdx!=null && s.plots[f.plotIdx]){ const r=plotRect(W,H,s.plots[f.plotIdx]); fx2=r.x+r.w/2; fy=r.y-6; }
    else if(f.kind==='feed'){ fx2=W*0.5; fy=H*0.3; }
    fy-=f.t*26;
    ctx.globalAlpha=Math.max(0,1-f.t/1.6);
    ctx.font='bold 15px Georgia'; ctx.textAlign='center';
    ctx.lineWidth=3; ctx.strokeStyle='rgba(6,34,46,.85)'; ctx.strokeText(f.text,fx2,fy);
    ctx.fillStyle='#ffe9a8'; ctx.fillText(f.text,fx2,fy);
    ctx.globalAlpha=1;
  }

  // foreground: near waves + rock silhouettes cutting the frame edges
  ctx.strokeStyle='rgba(255,255,255,.4)'; ctx.lineWidth=2.5;
  for(let i=0;i<3;i++) waveLine(ctx,W,H*0.9+i*H*0.035,t,4,2.1,i*2.2);
  ctx.fillStyle='rgba(4,26,36,.85)';
  ctx.beginPath(); ctx.moveTo(0,H); ctx.lineTo(0,H*0.93); ctx.quadraticCurveTo(W*0.05,H*0.9,W*0.09,H); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W,H); ctx.lineTo(W,H*0.94); ctx.quadraticCurveTo(W*0.96,H*0.91,W*0.92,H); ctx.fill();
  // foam sparkles
  ctx.fillStyle='rgba(255,255,255,.5)';
  for(let i=0;i<14;i++){ const sx=((i*71+t*36)%W), sy=H*0.88+((i*43)%(H*0.1)); ctx.beginPath(); ctx.arc(sx,sy,1.6,0,7); ctx.fill(); }

  // critical danger vignette
  if(s.host.health<25 || s.parasite){
    const pulse=0.14+0.1*Math.sin(t*4);
    const vg=ctx.createRadialGradient(W/2,H/2,H*0.35,W/2,H/2,H*0.75);
    vg.addColorStop(0,'rgba(180,30,30,0)'); vg.addColorStop(1,`rgba(180,30,30,${pulse})`);
    ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
  }

  // biome banner with progress + visited count
  ctx.fillStyle='rgba(6,34,46,.8)'; ctx.fillRect(W*0.33,H*0.02,W*0.34,40);
  ctx.strokeStyle='#c9a86a'; ctx.strokeRect(W*0.33,H*0.02,W*0.34,40);
  ctx.fillStyle='#ffd98a'; ctx.font='bold 16px Georgia'; ctx.textAlign='center';
  ctx.fillText(`${b.name} · DAY ${s.day} · BIOME ${(s.visited||[0]).length}/7`, W*0.5, H*0.02+17);
  const prog=(s.biomeDay + s.dayT/60)/4;
  ctx.fillStyle='rgba(255,255,255,.25)'; ctx.fillRect(W*0.36,H*0.02+24,W*0.28,6);
  ctx.fillStyle='#7be0a3'; ctx.fillRect(W*0.36,H*0.02+24,W*0.28*Math.min(1,prog),6);
}
