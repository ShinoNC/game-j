// render.js — canvas drawing: Leviathan cross-section, plots, colonists.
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

export function draw(ctx,W,H,s,t,selPlot){
  const b=biome(s);
  // sky
  const sky=ctx.createLinearGradient(0,0,0,H*0.55);
  sky.addColorStop(0,b.sky[0]); sky.addColorStop(1,b.sky[1]);
  ctx.fillStyle=sky; ctx.fillRect(0,0,W,H*0.55);
  // sun/moon
  ctx.fillStyle='rgba(255,244,200,.95)'; ctx.beginPath(); ctx.arc(W*0.85,H*0.12,H*0.045,0,7); ctx.fill();
  // clouds
  ctx.fillStyle='rgba(255,255,255,.75)';
  for(let i=0;i<5;i++){ const cx=((i*0.23+ t*0.004*(1+i*0.3))%1.2-0.1)*W, cy=H*(0.07+ (i%3)*0.05);
    ctx.beginPath(); ctx.ellipse(cx,cy,W*0.05,H*0.022,0,0,7); ctx.ellipse(cx+W*0.03,cy+4,W*0.035,H*0.018,0,0,7); ctx.fill(); }
  // sea
  const sea=ctx.createLinearGradient(0,H*0.55,0,H);
  sea.addColorStop(0,b.sea); sea.addColorStop(1,'#04202e');
  ctx.fillStyle=sea; ctx.fillRect(0,H*0.55,W,H*0.45);
  // waves
  ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.lineWidth=2;
  for(let i=0;i<8;i++){ ctx.beginPath(); const y=H*0.57+i*H*0.05;
    for(let x=0;x<=W;x+=24){ const yy=y+Math.sin(x*0.02+t*1.4+i)*3; x===0?ctx.moveTo(x,yy):ctx.lineTo(x,yy);} ctx.stroke(); }

  // Leviathan body (cross-section silhouette)
  const bob=Math.sin(t*0.7)*H*0.006;
  const backY=H*0.43+bob;
  ctx.fillStyle='#3d6b5a';
  ctx.beginPath();
  ctx.moveTo(W*0.02,H*0.78);
  ctx.bezierCurveTo(W*0.06,H*0.55, W*0.2,backY-H*0.02, W*0.45,backY-H*0.03);
  ctx.bezierCurveTo(W*0.7,backY-H*0.035, W*0.9,backY+H*0.01, W*0.99,H*0.62);
  ctx.bezierCurveTo(W*0.9,H*0.85, W*0.6,H*0.95, W*0.35,H*0.93);
  ctx.bezierCurveTo(W*0.15,H*0.92, W*0.04,H*0.88, W*0.02,H*0.78);
  ctx.fill();
  // belly shading + barnacles (armor)
  ctx.fillStyle='rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(W*0.5,H*0.86,W*0.4,H*0.09,0,0,7); ctx.fill();
  ctx.fillStyle='#e8ddc0';
  const nB=Math.round(s.host.armor/6);
  for(let i=0;i<nB;i++){ const bx=W*(0.1+ (i*0.047)%0.8), by=H*(0.7+ ((i*37)%10)/10*0.16); ctx.beginPath(); ctx.arc(bx,by,4+(i%3),0,7); ctx.fill(); }
  // eye + fin
  ctx.fillStyle='#10241c'; ctx.beginPath(); ctx.arc(W*0.93,H*0.66,7,0,7); ctx.fill();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(W*0.932,H*0.657,2.5,0,7); ctx.fill();
  ctx.fillStyle='#2c5244'; ctx.beginPath(); ctx.moveTo(W*0.05,H*0.74); ctx.lineTo(W*0.005,H*0.6+Math.sin(t*1.3)*6); ctx.lineTo(W*0.1,H*0.66); ctx.fill();
  // parasite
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
    ctx.beginPath(); ctx.arc(cx,cy-12,5,0,7); ctx.fill();           // head
    ctx.fillStyle='#31587a'; ctx.fillRect(cx-4,cy-8,8,10);          // body
    ctx.font='bold 11px Georgia'; ctx.textAlign='center';
    ctx.lineWidth=3; ctx.strokeStyle='rgba(255,255,255,.9)'; ctx.strokeText(c.name,cx,cy-22);
    ctx.fillStyle='#0b2a3a'; ctx.fillText(c.name,cx,cy-22);
    if(c.task==='work') ctx.fillText('⚒',cx+10,cy-8);
    else if(c.task==='harvest') ctx.fillText('🧺',cx+10,cy-8);
  }

  // biome banner
  ctx.fillStyle='rgba(6,34,46,.8)'; ctx.fillRect(W*0.36,H*0.02,W*0.28,34);
  ctx.strokeStyle='#c9a86a'; ctx.strokeRect(W*0.36,H*0.02,W*0.28,34);
  ctx.fillStyle='#ffd98a'; ctx.font='bold 17px Georgia'; ctx.textAlign='center';
  ctx.fillText(`${b.name} · DAY ${s.day}`, W*0.5, H*0.02+22);
}
