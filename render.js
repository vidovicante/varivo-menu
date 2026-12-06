/* VARIVO – iscrtavanje menija na canvas (print A4 + PNG za društvene mreže).
   Ulaz: globalni objekt RS = {weekStart, showDate, hideWord, sizes, note, addr, days:[{name, items:[{n, p:[L,XL,XXL]}]}]} */
const OR='#e8661c', INK='#1b1714', SERIF='"Source Serif 4", Georgia, "Times New Roman", serif';
const F=(w,px)=>`${w} ${px}px ${SERIF}`;
let RS=null;
const fmtN=v=>v==null?'':Number(v).toFixed(2).replace('.',',');
const fmtE=v=>fmtN(v)+' €';
function isoDate(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function mondayISO(d){d=new Date(d);d.setHours(12);d.setDate(d.getDate()-((d.getDay()+6)%7));return isoDate(d)}
function dayDateObj(i,ws){const d=new Date((ws||RS.weekStart)+'T12:00:00');d.setDate(d.getDate()+i);return d}
const dshort=d=>`${d.getDate()}. ${d.getMonth()+1}.`;
const dayDate=(i,ws)=>{const d=dayDateObj(i,ws);return `${dshort(d)} ${d.getFullYear()}.`};
function weekRange(ws,n){ws=ws||RS.weekStart;n=n||(RS?RS.days.length:5);const a=dayDateObj(0,ws),b=dayDateObj(n-1,ws);return a.getFullYear()===b.getFullYear()?`${dshort(a)} – ${dshort(b)} ${b.getFullYear()}.`:`${dshort(a)} ${a.getFullYear()}. – ${dshort(b)} ${b.getFullYear()}.`}
const acc=n=>{n=n.toUpperCase().trim();return /A$/.test(n)?n.slice(0,-1)+'U':n};

function branchSVG(){
  const P0=[8,146],P1=[78,70],P2=[234,10];const pt=t=>[0,1].map(k=>(1-t)**2*P0[k]+2*(1-t)*t*P1[k]+t*t*P2[k]);
  const tg=t=>{const d=[0,1].map(k=>2*(1-t)*(P1[k]-P0[k])+2*t*(P2[k]-P1[k]));return Math.atan2(d[1],d[0])*180/Math.PI};
  let out='';[.16,.28,.4,.52,.64,.76,.88].forEach((t,i)=>{const [x,y]=pt(t),a=tg(t)+(i%2?42:-42),L=36-i*1.6;
    out+=`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)}) scale(${(L/32).toFixed(2)})"><path d="M0 0Q14 -11 32 0Q14 11 0 0Z"/><path d="M3 0H24" stroke-width="2"/></g>`});
  const [x,y]=pt(1);out+=`<g transform="translate(${x} ${y}) rotate(${tg(1).toFixed(1)}) scale(.95)"><path d="M0 0Q14 -11 32 0Q14 11 0 0Z"/><path d="M3 0H24" stroke-width="2"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="750" viewBox="0 0 240 150" fill="none" stroke="${OR}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M${P0} Q${P1} ${P2}"/>${out}</svg>`;
}
const svgURL=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
const IMG={logo:new Image(),word:new Image(),br:new Image(),ar:597/525,war:837/342};
const loadImg=(img,src)=>new Promise(res=>{img.onload=img.onerror=()=>res();img.src=src});
async function loadRenderAssets(){
  await Promise.all([loadImg(IMG.logo,LOGO_ICON),loadImg(IMG.word,LOGO_WORD),loadImg(IMG.br,svgURL(branchSVG()))]);
  try{await Promise.race([Promise.all([600,700,900].map(w=>document.fonts.load(`${w} 40px "Source Serif 4"`))),new Promise(r=>setTimeout(r,3000))])}catch(e){}
}
/* ---------- canvas pomoćne ---------- */
function setLS(c,v){if('letterSpacing' in c)c.letterSpacing=v+'px'}
function fitSize(c,t,w,px,max){c.font=F(w,px);const m=c.measureText(t).width;return m>max?px*max/m:px}
function hline(c,x1,x2,y,col,lw){if(x2<=x1)return;c.strokeStyle=col;c.lineWidth=lw;c.lineCap='round';c.beginPath();c.moveTo(x1,y);c.lineTo(x2,y);c.stroke()}
function rrect(c,x,y,w,h,r,fill){r=Math.min(r,h/2,w/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fillStyle=fill;c.fill()}
function bag(c,x,y,w,lw){const h=w*1.12;c.strokeStyle=OR;c.lineWidth=lw;c.lineJoin='round';c.lineCap='round';
  c.beginPath();c.moveTo(x+w*.13,y+h*.34);c.lineTo(x+w*.87,y+h*.34);c.lineTo(x+w*.97,y+h*.97);c.lineTo(x+w*.03,y+h*.97);c.closePath();c.stroke();
  c.beginPath();c.arc(x+w/2,y+h*.34,w*.23,Math.PI,0);c.stroke()}
function wrapLines(c,t,max){const ws=t.split(/\s+/);const out=[];let l='';for(const w of ws){const n=l?l+' '+w:w;if(c.measureText(n).width>max&&l){out.push(l);l=w}else l=n}if(l)out.push(l);return out}
function split2(c,t){const ws=t.split(/\s+/);if(ws.length<2)return[t,''];let best=null;for(let i=1;i<ws.length;i++){const a=ws.slice(0,i).join(' '),b=ws.slice(i).join(' ');const m=Math.max(c.measureText(a).width,c.measureText(b).width);if(!best||m<best[0])best=[m,a,b]}return[best[1],best[2]]}

/* ---------- render ---------- */
function render(cv,sp){
  const W=sp.W,H=sp.H;cv.width=W;cv.height=H;
  const c=cv.getContext('2d');const s=Math.min(W,H)/1000;
  const week=sp.kind==='week',land=W/H>1.2;
  c.textBaseline='alphabetic';setLS(c,0);
  c.fillStyle='#f6e1c1';c.fillRect(0,0,W,H);
  const g=c.createRadialGradient(W/2,H*.42,0,W/2,H*.42,Math.hypot(W,H)*.55);
  g.addColorStop(0,'rgba(255,249,238,.95)');g.addColorStop(.6,'rgba(255,246,230,.45)');g.addColorStop(1,'rgba(255,246,230,0)');
  c.fillStyle=g;c.fillRect(0,0,W,H);
  const m=22*s;c.strokeStyle=INK;c.lineWidth=6*s;c.strokeRect(m,m,W-2*m,H-2*m);
  const bk=(!week&&!land)?1.2:1,bw=230*s*bk,bh=bw*150/240;
  c.drawImage(IMG.br,m+14*s,m+14*s,bw,bh);
  c.save();c.translate(W,0);c.scale(-1,1);c.drawImage(IMG.br,m+14*s,m+14*s,bw,bh);c.restore();
  c.fillStyle=INK;
  let y;
  /* zaglavlje */
  if(week&&land){
    y=m+26*s;const lh=96*s,lw=lh*IMG.ar;
    if(RS.hideWord)c.drawImage(IMG.logo,W/2-lw/2,y,lw,lh);
    else{const wh=lh*.9,ww=wh*IMG.war,gp=28*s,x0=W/2-(lw+gp+ww)/2;c.drawImage(IMG.logo,x0,y,lw,lh);c.drawImage(IMG.word,x0+lw+gp,y+(lh-wh)/2,ww,wh)}
    y+=lh+16*s;
    const T='TJEDNI MENU',tf=fitSize(c,T,900,96*s,W*.46);c.font=F(900,tf);const tw=c.measureText(T).width;
    c.fillStyle=INK;c.textAlign='center';c.fillText(T,W/2,y+tf*.76);
    const ly=y+tf*.42;hline(c,m+40*s,W/2-tw/2-36*s,ly,INK,3*s);hline(c,W/2+tw/2+36*s,W-m-40*s,ly,INK,3*s);
    y+=tf*.86;
    if(RS.showDate){c.font=F(600,26*s);c.fillStyle='#5b4f44';c.fillText(weekRange(),W/2,y+22*s);c.fillStyle=INK;y+=32*s}
  }else{
    const tall=H/W,hk=week?(tall<1.15?.5:tall<1.5?.62:.9):(tall<1.15?.66:tall<1.5?.86:1);
    y=m+(week?30:42)*s*hk;
    const lh=(week?120:150)*s*hk,lw=lh*IMG.ar;c.drawImage(IMG.logo,W/2-lw/2,y,lw,lh);y+=lh+6*s*hk;
    c.textAlign='center';c.fillStyle=INK;
    if(!RS.hideWord){const wh=lh*.62,ww=wh*IMG.war;c.drawImage(IMG.word,W/2-ww/2,y+6*s*hk,ww,wh);y+=wh+20*s*hk}
    const T=week?'TJEDNI MENU':'MENU',tf=fitSize(c,T,900,(week?118:170)*s*hk,W-2*m-120*s);c.font=F(900,tf);c.fillText(T,W/2,y+tf*.78);y+=tf*.86;
    if(!week){const sub='ZA '+acc(RS.days[sp.day].name),sf=fitSize(c,sub,900,72*s*hk,W-2*m-100*s);c.font=F(900,sf);c.fillText(sub,W/2,y+sf*.8);y+=sf*.95}
    if(RS.showDate){const df=28*s*hk;c.font=F(600,df);c.fillStyle='#5b4f44';c.fillText(week?weekRange():dayDate(sp.day),W/2,y+df*.95);c.fillStyle=INK;y+=df*1.3}
  }
  /* podnožje */
  const fb=H-m-24*s;let fTop;
  if(week&&land){
    const iw=48*s,nf=fitSize(c,RS.note,700,30*s,W*.6);c.font=F(700,nf);const nw=c.measureText(RS.note).width;
    const grp=iw+40*s+nw,x0=W/2-grp/2,cy=fb-30*s;
    bag(c,x0,cy-iw*.58,iw,4.5*s);hline(c,x0+iw+18*s,x0+iw+18*s,cy,INK,3*s);
    c.strokeStyle=INK;c.lineWidth=3*s;c.beginPath();c.moveTo(x0+iw+18*s,cy-26*s);c.lineTo(x0+iw+18*s,cy+26*s);c.stroke();
    c.fillStyle=INK;c.textAlign='left';c.fillText(RS.note,x0+iw+38*s,cy+nf*.34);
    hline(c,m+40*s,x0-28*s,cy,OR,4*s);hline(c,x0+grp+28*s,W-m-40*s,cy,OR,4*s);
    fTop=cy-46*s;
  }else{
    const k=week?(H/W<1.5?.72:.85):1;let yb=fb;
    if(RS.addr.trim()){const af=fitSize(c,RS.addr,700,28*s*k,W-2*m-80*s);c.font=F(700,af);c.textAlign='center';c.fillStyle=INK;c.fillText(RS.addr,W/2,yb-4*s);yb-=af+20*s;hline(c,m+40*s,W-m-40*s,yb,INK,4*s);yb-=10*s}
    if(RS.note.trim()){
      const iw=54*s*k,nf=30*s*k;c.font=F(700,nf);const maxW=W-2*m-120*s-iw;const lines=wrapLines(c,RS.note,Math.min(maxW,W*.62));
      const lw=Math.max(...lines.map(l=>c.measureText(l).width)),bh=Math.max(iw*1.12,lines.length*nf*1.2)+8*s;
      const cy=yb-bh/2-12*s,grp=iw+40*s+lw,x0=W/2-grp/2;
      bag(c,x0,cy-iw*.56,iw,5*s);
      c.strokeStyle=INK;c.lineWidth=3*s;c.beginPath();c.moveTo(x0+iw+18*s,cy-bh/2+4*s);c.lineTo(x0+iw+18*s,cy+bh/2-4*s);c.stroke();
      c.fillStyle=INK;c.textAlign='left';lines.forEach((l,i)=>c.fillText(l,x0+iw+38*s,cy-(lines.length-1)*nf*.6+i*nf*1.2+nf*.34));
      yb=cy-bh/2-12*s;hline(c,m+40*s,W-m-40*s,yb,INK,4*s);
    }
    fTop=yb;
  }
  drawTable(c,sp,s,m+44*s,W-m-44*s,y+(week&&land?16:22)*s,fTop-20*s,m);
}

function drawName(c,t,x,yTop,rh,maxW,f,wrap){
  c.textAlign='left';c.fillStyle=INK;c.font=F(700,f);
  if(wrap){const[a,b]=split2(c,t);let fs=f*.95;c.font=F(700,fs);const mw=Math.max(c.measureText(a).width,c.measureText(b).width);if(mw>maxW)fs*=maxW/mw;c.font=F(700,fs);
    const lh=fs*1.08,base=yTop+rh/2-lh/2+fs*.34;c.fillText(a,x,base);c.fillText(b,x,base+lh)}
  else{const w=c.measureText(t).width;const fs=w>maxW?f*maxW/w:f;c.font=F(700,fs);c.fillText(t,x,yTop+rh/2+fs*.34)}
}

function drawTable(c,sp,s,X0,X1,T,B,m){
  const W=sp.W,H=sp.H,week=sp.kind==='week',side=week&&W>=.95*H;
  const groups=week?RS.days.filter(d=>d.items.length):[RS.days[sp.day]];
  if(!groups.length||!groups[0].items.length){c.font=F(600,36*s);c.textAlign='center';c.fillStyle='#5b4f44';c.fillText('Nema unesenih jela.',(X0+X1)/2,(T+B)/2);return}
  const dayW=side?Math.min(290*s,(X1-X0)*.22):0;
  const pw=Math.min((side?165:week?140:165)*s,(X1-X0)*.17);
  const colC=i=>X1-(2.5-i)*pw;
  const nameX=X0+dayW+(side?14*s:0),nameW=X1-3*pw-nameX-12*s;
  const maxR=week?(side?78:60)*s:92*s;
  const fOf=r=>Math.min(r*(side?.7:week?.6:.48),(week?40:42)*s);
  const gapU=side?.5:.3,headU=1.05,hU=side?.9:1.15;
  let r=maxR,plan,U;
  for(let p=0;p<3;p++){
    c.font=F(700,fOf(r));U=hU;
    plan=groups.map((d,gi)=>{const rows=d.items.map(it=>c.measureText(it.n).width>nameW*1.15?1.62:1);
      U+=rows.reduce((a,b)=>a+b,0)+(week&&!side?headU:0)+(gi<groups.length-1?gapU:0);return rows});
    r=Math.min(maxR,(B-T)/U);
  }
  const f=fOf(r);let y=T+Math.max(0,(B-T-U*r)/2);
  c.font=F(700,f);const pW=c.measureText('00,00 €').width;
  /* zaglavlje tablice */
  if(side){const hh=hU*r;
    RS.sizes.forEach((z,i)=>{const cx=colC(i),lw=pw-18*s;rrect(c,cx-lw/2,y+hh*.1,lw,hh*.8,hh*.22,'rgba(239,181,112,.4)');
      const t=`${z.n} ${z.g}`.trim(),fs=fitSize(c,t,700,f*.8,lw-14*s);c.font=F(700,fs);c.fillStyle=INK;c.textAlign='center';c.fillText(t,cx,y+hh*.5+fs*.34)});
    y+=hh;
  }else{const hh=hU*r;c.fillStyle=INK;c.textAlign='left';c.font=F(900,f*1.25);c.fillText('Jelo',X0,y+hh*.66);
    RS.sizes.forEach((z,i)=>{c.textAlign='center';c.font=F(700,f*.88);c.fillText(z.n,colC(i),y+hh*.46);c.font=F(700,f*.7);c.fillText(z.g,colC(i),y+hh*.86)});
    hline(c,X0,X1,y+hh,INK,3.5*s);y+=hh}
  /* redovi */
  groups.forEach((d,gi)=>{
    const rows=plan[gi],gy=y;
    if(week&&!side){const rh=headU*r,hf=f*1.2;c.font=F(900,hf);c.textAlign='left';c.fillStyle=INK;const nm=d.name.toUpperCase();c.fillText(nm,X0,y+rh*.68);
      hline(c,X0+2*s,X0+c.measureText(nm).width*.6,y+rh*.68+hf*.28,OR,4*s);y+=rh}
    d.items.forEach((it,k)=>{
      const rh=rows[k]*r;
      if(week&&k%2===1)rrect(c,nameX-12*s,y+rh*.07,X1-nameX+16*s,rh*.86,rh*.28,'rgba(239,181,112,.3)');
      drawName(c,it.n,nameX,y,rh,nameW,f,rows[k]>1);
      c.font=F(700,f);c.fillStyle=INK;const base=y+rh/2+f*.34;
      it.p.forEach((v,i)=>{const cx=colC(i);if(v==null){c.textAlign='center';c.fillText('–',cx,base)}else{c.textAlign='right';c.fillText(fmtE(v),cx+pW/2,base)}});
      if(!week)hline(c,X0,X1,y+rh,'rgba(27,23,20,.75)',1.8*s);
      y+=rh;
    });
    if(side){const nm=d.name.toUpperCase(),lf=fitSize(c,nm,900,f*1.45,dayW-14*s);c.font=F(900,lf);c.textAlign='left';c.fillStyle=INK;
      const ly=gy+Math.min(y-gy,2*r)/2+lf*.3;c.fillText(nm,X0,ly);hline(c,X0+4*s,X0+c.measureText(nm).width*.85,ly+lf*.32,OR,4.5*s)}
    if(gi<groups.length-1){const gh=gapU*r;if(side)hline(c,m+6*s,X1+16*s,y+gh/2,OR,3*s);y+=gh}
  });
}

