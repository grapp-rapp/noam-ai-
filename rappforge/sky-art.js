// High-altitude archipelago. All world layers and sprites are drawn once per palette.
(() => {
  'use strict';
  const W=960, H=540, sea=424, tau=Math.PI*2, {sin,cos}=Math;
  let b,pen,seed;
  function surface(w,h,draw,scale=1){
    const prev=pen, canvas=document.createElement('canvas');
    canvas.width=w*scale; canvas.height=h*scale;
    pen=canvas.getContext('2d'); pen.scale(scale,scale);
    draw(); pen=prev; return canvas;
  }
  function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  function grad(y,z,colors){
    const g=pen.createLinearGradient(0,y,0,z);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
  }
  function rect(color,x,y,w,h){pen.fillStyle=color;pen.fillRect(x,y,w,h)}
  function oval(color,x,y,w,h=w){
    pen.beginPath();pen.ellipse(x,y,w,h,0,0,tau);pen.fillStyle=color;pen.fill()
  }
  function glow(c,x,y,r,h=r){
    pen.save();pen.translate(x,y);pen.scale(1,h/r);
    const a=pen.createRadialGradient(0,0,0,0,0,r);
    a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00');oval(a,0,0,r);pen.restore()
  }
  function poly(c,...p){
    pen.beginPath();pen.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)pen.lineTo(p[i],p[i+1]);
    pen.closePath();pen.fillStyle=c;pen.fill()
  }
  function make(theme){
    const n=theme==='night',a={theme};
    seed=72501;
    const rose=n?'#82e7ff':'#ffdf99',ice=n?'#9eebff':'#fff0bd',water=n?'#326fc2':'#67d6dc';
    const sky=n?['#121133','#2b2767','#5d509e','#ab85cf','#ffadac']:['#318dc0','#81d7de','#ffdbab','#ffac80','#ffc985'];
    const hills=n?['#856baa','#5c549e','#394881','#202f67','#101a41']:['#ec9c90','#b0798e','#6f7898','#325880','#153755'];
    const planetX=683,planetY=190;
    a.sky=surface(W,H,()=>{
      rect(grad(0,sea,sky),0,0,W,H);
      glow(n?'#66ceff46':'#ffba6fdb',planetX,planetY,307);
      for(let i=0;i<(n?520:45);i++){
        const x=rnd()*W,y=rnd()*rnd()*240,r=rnd();
        if(r>.966){glow('#8bdfff90',x,y,6);rect('#ffffffc5',x-.35,y-2,.7,4);rect('#ffffffff',x-2,y-.35,4,.7)}
        oval('#ffffff9b',x,y,r*.95+.1)
      }
      // The orbital ring passes behind the bright limb.
      pen.save();pen.translate(planetX,planetY);pen.rotate(-.39);
      [62,67,93,96,152,165,243].forEach((r,i)=>{
        pen.beginPath();pen.ellipse(0,0,r,r*(i<4?1:.26),0,0,tau);pen.strokeStyle=ice+(i===3?'63':'38');pen.lineWidth=i===4?3:1;pen.stroke()
      });
      pen.restore();
      glow(n?'#a1f0ffb8':'#fff7bde8',planetX,planetY,145);
      oval(grad(128,246,n?['#fff','#cefaff','#8ce8ff']:['#fff','#fffece','#ffecac']),planetX,planetY,54);
      if(n)for(let i=0;i<24;i++){
        const t=rnd()*tau,r=42*Math.sqrt(rnd());oval('#73b6e41a',planetX+cos(t)*r,planetY+sin(t)*r,rnd()*7)
      }
      for(let i=0;i<75;i++){
        const y=120+rnd()*251,x=rnd()*W,len=15+rnd()*200;
        poly(ice+'42',x,y,x+len,y-rnd()*6,x+len*.3,y+1)
      }
      rect(grad(sea,H,n?['#97699d','#3b6da6','#15204c']:['#fddda8','#64bcc6','#225d86']),0,sea,W,H-sea);
      glow(ice+'a7',planetX,sea,130,105);
      for(let i=0;i<1220;i++){
        const y=rnd(),x=W*rnd();
        rect(Math.abs(x-planetX)<(1-y)*rnd()*150?ice+'91':i%2?'#41457f25':'#ffffff3b',x,sea+114*y,rnd()*(9+40*y),.4+y)
      }
      for(let i=0;i<16500;i++)rect(i%2?'#ffffff12':'#17142d0d',W*rnd(),H*rnd(),1,1)
    });
    a.clouds=surface(1480,360,()=>{
      for(let i=0;i<16;i++){
        const x=160+rnd()*1160, y=85+rnd()*218, w=26+rnd()*108;
        const p=[x-w*1.6,y];
        for(let j=-18;j<=18;j++){
          let h=(1-Math.abs(j)/19)*(.7+.3*sin(j*.82)+rnd()*.3);
          p.push(x+w*j/18,y-w*.24*h)
        }
        p.push(x+w,y-2,x+w*1.16,y,x-w*.68,y+5);
        poly(grad(y-w*.3,y,n?['#a788d180','#55499639']:['#fff4dbac','#ffceb47a']),...p);
        poly(ice+'97',x-w*1.65,y,x+w*1.22,y-1,x-w*.25,y+1);
        rect(ice+'70',x-w*.42,y+7,w,1.3)
      }
    });
    // Jagged ridges with sunlit facets and wisps of mist.
    a.ranges=[0,1,2].map(j=>surface(1340,sea+34,()=>{
      const tint=hills[j],y0=279+j*54;
      for(let k=-1;k<=8;k++){
        const x=168*k,w=94+rnd()*135,y=y0-41+rnd()*87;
        const p=[x-w,sea];
        for(let t=-16;t<=16;t++)p.push(x+t/16*w,y+Math.abs(t)*6+rnd()*15);
        poly(grad(y,sea,[tint,tint+'c7']),...p,x+w,sea);
        poly(ice+'4f',x,y+5,x+w*.37,y+42,x+w*.58,y+79,x+w*.21,y+51,x+w*.19,y+84,x-w*.14,y+42);
        poly('#23145121',x,y+12,x-48,y+116,x-15,y+140,x-94,y+113);
      }
      rect(grad(y0,sea,['#ffffff00',n?'#80bcfa44':'#ffcfa663']),0,y0,1340,sea-y0);
      pen.save();pen.translate(0,sea);pen.scale(1,-.18);pen.globalAlpha=.4;pen.drawImage(pen.canvas,0,-sea);pen.restore();
      pen.globalCompositeOperation='destination-in';
      rect(grad(sea,sea+34,['#ffffff','#ffffff00']),0,0,1340,sea+34)
    }));
    function pine(x,y,h,color){
      poly(color,x-h*.045,y,x-h*.028,y-h*.76,x+h*.039,y-h*.76,x+h*.045,y);
      for(let j=1;j<=5;j++){
        let w=h*(.085+j*.021),v=y-h*(1-j*.137);
        poly(color,x,v-h*.24,x-w,v+h*.045,x-w*.15,v,x+w*.91,v+h*.03)
      }
    }
    function island(x,y,s,near,lighthouse){
      pen.save();pen.translate(x,y);pen.scale(s,s);
      const cliff=hills[near?4:3],face=n?(near?'#252959':'#41488b'):(near?'#296181':'#5985a1');
      const grass=n?'#337793':'#3ea29f';
      const base=[-165,0,-149,49,-106,69,-98,100,-83,94,-67,128,-48,119,-30,166,-21,143,-2,146,26,97,65,92,74,58,111,60,127,29,149,20,163,-3];
      poly(grad(-20,166,[cliff,face]),...base);
      for(let j=0;j<base.length-4;j+=2){
        const [px,py,bx,by]=base.slice(j,j+4);
        poly(j%4?face+'92':'#091d3f59',px,py,bx,by,px+15,-12,px-10,-4)
      }
      for(let j=0;j<34;j++){
        const px=rnd()*304-152,py=-8-18*sin((px+176)*.011)-rnd()*15;
        poly(cliff,px-12,5,px-9,py,px+8,py+2,px+12,5)
      }
      for(let j=0;j<65;j++){
        const px=rnd()*302-151,py=-13-17*sin((px+176)*.011);
        pine(px,py,10+40*rnd()+23*cos(px*.031),j%4?cliff:face)
      }
      if(lighthouse){
        poly(cliff,40,-21,54,-123,59,-174,63,-119,74,-21);
        poly(rose+'bf',59,-145,60,-37,66,-35);
        poly(cliff,37,-109,78,-109,68,-99,46,-99);
        rect(ice,41,-107,33,2);glow(ice,58,-163,11);oval('#fff',58,-163,2.5)
      }
      for(let j=0;j<38;j++){
        const px=rnd()*300-150,py=5*Math.sin(px*.065)-9;
        oval(j%3?grass:face,px,py,6+rnd()*19,2+rnd()*8)
      }
      const g=grad(-4,185,[ice,water+'c3',water+'00']);
      for(let j=0;j<14;j++){
        let px=Math.floor(rnd()*20)-82;
        rect(g,px,-4,1+rnd()*3,125+rnd()*68);
      }
      rect(g,96,0,4,144);rect(g,101,0,1,162);
      for(let j=0;j<17;j++)rect(rose+'b8',rnd()*241-113,5+rnd()*24,2+rnd()*3,1.6);
      pen.restore()
    }
    a.islands=surface(1700,505,()=>{
      island(196,284,.91,false,true);island(513,363,.33,false,false);
      island(883,225,.55,false,true);island(1122,239,.24,false,false);island(1410,310,1.04,false,false)
    });
    a.coast=surface(1540,244,()=>{
      island(269,132,1.41,true,false);island(890,136,.94,true,true);island(1188,111,.83,true,false);
      const color=hills[4];
      for(let i=0;i<98;i++){
        const x=27+rnd()*1486;
        if(cos(x*.009-2.4)>.41||Math.abs(x-1100)<282){
          pine(x,247,(.52+rnd()*.76)*(70+47*cos(x*.015-2.1)),i%5?color:'#0b1c39')
        }
      }
      rect(grad(167,244,['#10244100','#0a153b9a']),0,167,1540,77)
    });
    a.jet=surface(88,64,()=>{
      pen.translate(42,32);
      const dark='#10183e',metal='#6d9bbd',hull='#edfaff';
      poly(dark,-22,-7,-35,-23,-22,-23,14,-6,29,-4,39,1,23,7,4,9,-24,27,-34,26,-23,10,-33,10,-30,-9);
      poly(metal,-18,-5,-32,-22,-21,-21,6,-7);
      poly('#ff5e34',-19,-8,-32,-21,-24,-21,-10,-8);
      poly(hull,-24,-7,15,-5,37,1,16,6,-24,7);
      poly('#4284b7',-25,2,32,2,21,5,-22,8);
      poly(dark,-10,1,0,-8,10,-8,24,0);
      poly('#20ceff',-5,-2,1,-7,9,-7,20,-2);
      poly('#fff',0,-6,8,-7,14,-4);
      poly(dark,-13,2,11,4,-13,21,-32,25);
      poly(hull,-13,4,5,4,-17,19,-30,23);
      poly('#eb5238',-14,6,-4,6,-24,21,-30,22);
      poly(metal,-9,7,3,5,-17,18,-19,18);
      for(const y of [-7,6]){
        rect(dark,-32,y-3,16,7);rect(metal,-30,y-2,13,2);rect('#beffff',-33,y-2,4,5)
      }
      rect('#ff794b',-8,2,13,2);rect('#fff',21,0,8,1.5)
    },2);
    function sprite(f){return surface(88,88,()=>{pen.translate(44,44);f()},2)}
    a.gem=sprite(()=>{
      glow('#ffab16d1',0,0,40);glow('#ffff87',0,0,22);
      poly('#fffdba',0,-18,13,-2,0,18,-13,-2);
      poly('#f99000',0,-14,11,-2,0,15,-11,-2);
      poly('#ffdc04',0,-14,0,14,-10,-2);
      poly('#fff',0,-15,0,2,-10,-2);poly('#fff568',0,-14,10,-2,0,3);
      rect('#fff',-6,-13,1,13);rect('#fff',-11,-7,10,1)
    });
    a.mine=sprite(()=>{
      glow('#fe0e51c7',0,0,41);
      for(let i=0;i<8;i++){
        pen.rotate(tau/8);
        poly('#220f35',-6,14,0,26,6,14,3,10,-3,10);
        poly('#ff4559',-3,16,0,25,0,16);
        poly('#951344',0,16,0,25,3,16)
      }
      oval('#190e32',0,0,17);oval('#bb2b54',0,0,15);oval('#442047',0,0,13);
      for(let i=0;i<4;i++){
        pen.rotate(Math.PI/2);
        poly('#fa5261',-9,-11,-5,-16,5,-16,9,-11,2,-13);
        poly('#19122c',-6,-10,6,-10,4,-6,-4,-6)
      }
      glow('#ff1455',0,0,13);oval('#ff3755',0,0,8);oval('#fff3da',0,0,5);oval('#ffffff',-2,-2,2);
    });
    a.heart=sprite(()=>{
      glow('#2fffcf',0,0,38);oval('#d1ffeb',0,0,15);oval('#127d78',0,0,13);
      rect('#abffce',-3,-9,6,18);rect('#abffce',-9,-3,18,6)
    });
    a.bolt=sprite(()=>{glow('#5dfcff',0,0,31,11);poly('#a8ffff',-28,0,0,-3,8,0,0,3);oval('#fff',0,0,7,2)});
    return a
  }
  window.paintSky=(ctx,s)=>{
    if(!b||b.theme!==s.theme)b=make(s.theme);
    pen=ctx;pen.save();
    const t=s.time,p=s.player;
    pen.drawImage(b.sky,0,0);
    function scroll(canvas,y,speed){
      let x=-(t*speed%canvas.width);
      pen.drawImage(canvas,x,y);if(x+canvas.width<W+1)pen.drawImage(canvas,x+canvas.width,y)
    }
    scroll(b.clouds,0,7);
    b.ranges.forEach((c,j)=>scroll(c,0,10+8*j));
    for(let j=0;j<32;j++){
      const x=675+sin(j*71+t*1.5)*j*2,y=sea+j*3.4;
      rect('#fffbd7a0',x,y,5+8*cos(j+t*3),1)
    }
    scroll(b.islands,0,43);
    scroll(b.coast,296,87);
    for(let i=0;i<44;i++){
      const x=1040-(i*131.4+t*(64+i*7))%1080,y=(i*171.51)%H+sin(i+t)*7;
      rect(i%3?'#fff7baae':'#ffffff5b',x,y,i%3?2:16,1.6)
    }
    for(const e of s.entities){
      const art=b[e.kind];if(!art)continue;
      pen.save();pen.translate(e.x,e.y);
      const k=(e.r||15)/({mine:21,gem:15,heart:15,bolt:5}[e.kind]||15);
      pen.scale(k,k);
      if(e.kind==='mine')pen.rotate(t*1.5+e.y*.02);
      if(e.kind==='gem')pen.scale(.84+.17*sin(t*5+e.y),1);
      pen.drawImage(art,-44,-44,88,88);pen.restore()
    }
    pen.save();pen.translate(p.x,p.y);pen.rotate(Math.atan2(p.vy||0,790));
    if(p.inv>0){
      pen.globalAlpha=.7+.25*cos(t*38);
      pen.strokeStyle='#8cfff7';pen.lineWidth=2;pen.beginPath();pen.arc(0,0,37,0,tau);pen.stroke();
      oval('#84f9ff24',0,0,36)
    }
    const boost=sin(t*43)*6+(p.vx||0)*.03;
    glow('#62eaff8c',-37,0,46,17);
    for(const y of [-7,6]){
      poly('#68efffb0',-112-boost,y,-30,y-4,-30,y+4);
      poly('#f2ffff',-67-boost,y,-30,y-2.7,-30,y+2.7)
    }
    pen.drawImage(b.jet,-42,-32,88,64);pen.restore();
    for(const q of s.particles){
      pen.globalAlpha=Math.max(0,Math.min(1,q.life));oval(q.color,q.x,q.y,1+Math.max(q.life,0)*3)
    }
    pen.restore();
  };
})();
