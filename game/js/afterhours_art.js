// Story-specific set dressing, sampled from the render clock. No simulation RNG.
'use strict';
(() => {
  const T=HP.T, G=HP.game, still=matchMedia('(prefers-reduced-motion: reduce)');
  const tau=Math.PI*2;
  function flower(c,x,y,size,angle,cream) {
    c.save(); c.translate(x,y); c.rotate(angle); c.scale(size,size);
    for (let j=0;j<5;j++) {
      c.rotate(tau/5);
      c.fillStyle='#320f2580';
      c.beginPath(); c.ellipse(1,6,4,7,.15,0,tau); c.fill();
      c.fillStyle=cream?'#f4eee1':j%2?'#fc9bbb':'#e581ac';
      c.beginPath(); c.ellipse(0,4,3.8,6,.15,0,tau); c.fill();
      c.fillStyle=cream?'#c79572':'#a94b72';
      c.beginPath(); c.moveTo(0,0); c.lineTo(0,9); c.lineTo(-2,4); c.fill();
    }
    c.fillStyle='#fcdc8a'; c.beginPath(); c.arc(0,0,2.5,0,tau); c.fill();
    c.restore();
  }
  function garden(c,t,visible,low) {
    for (const base of [4,25]) {
      const cx=(base+4.5)*T,cy=21*T;
      if (!visible(cx,cy,150)) continue;
      for(let i=0;i<5;i++) {
        const a=i*4,phase=(t*.45+i*.21)%1;
        const bx=cx+Math.sin(a)*83,by=cy+Math.sin(i*6.9)*24;
        c.strokeStyle='rgba(160,230,227,'+(.5*(1-phase))+')'; c.lineWidth=1;
        c.beginPath(); c.ellipse(bx,by,5+24*phase,3+14*phase,0,0,tau); c.stroke();
        flower(c,bx+Math.cos(t+a)*3,by+Math.sin(t*.94+a)*1.8,.54,a+.14*Math.sin(t+a),i===0);
      }
    }
    // Flutter slowly over the paths, then settle on the ground for one beat.
    for(let i=0;i<(low?21:54);i++) {
      const f=((t*(.15+(i%5)*.012)+i*.618)%1);
      const h=1-Math.min(1,f*1.23), a=i*2.3+f*5;
      const x=(i%3===0 ? 3+(i*13%31) : 15+(i*17%7))*T+Math.sin(a)*16;
      const y=(i%3===0 ? 13+i%4 : 9+(i*7%18))*T+Math.cos(a*.72)*8;
      if (!visible(x,y,90)) continue;
      c.save(); c.globalAlpha=Math.min(1,f*8,(1-f)*9);
      c.fillStyle='#07091452'; c.beginPath(); c.ellipse(x+3,y+3,5,2,a,0,tau); c.fill();
      c.translate(x,y-h*68); c.rotate(a*1.4);
      c.fillStyle=i%4===0?'#ffe8c2':'#f49ab2';
      c.beginPath(); c.ellipse(0,0,5.2,1+2*Math.abs(Math.cos(a*2)),0,0,tau); c.fill();
      c.restore();
    }
    if (!G.obj.pass?.done && visible(29.5*T,6.5*T,40)) {
      c.save(); c.translate(29.5*T,6.5*T); c.rotate(.21);
      c.strokeStyle='#cb8756'; c.lineWidth=3; c.beginPath(); c.ellipse(0,-12,8,13,0,0,tau); c.stroke();
      c.fillStyle='#e2dfc9'; c.fillRect(-10,-6,20,25);
      c.fillStyle='#8c3834'; c.fillRect(-10,-4,20,5);
      c.fillStyle='#313f48'; c.fillRect(-7,3,7,8); c.fillRect(1,4,6,2); c.fillRect(-7,13,14,2);
      c.restore();
    }
  }

  function press(c,t,visible,upstairs) {
    if (upstairs) {
      // Contact prints clipped to a line in the darkroom.
      if (!visible(7.5*T,9.29*T,150)) return;
      c.save(); c.translate(7.5*T,9.29*T);
      c.strokeStyle='#a59587'; c.lineWidth=1;
      c.beginPath(); c.moveTo(-102,0); c.quadraticCurveTo(0,12,102,0); c.stroke();
      for(let i=-3;i<=3;i++) {
        c.save(); c.translate(i*28,6-i*i*.45); c.rotate(.1*Math.sin(i*3.1+t*1.9));
        c.fillStyle='#10091477'; c.fillRect(-8,5,21,23);
        c.fillStyle='#dfa69e'; c.fillRect(-10,0,20,22); c.fillStyle='#2e1523'; c.fillRect(-8,2,16,16);
        c.fillStyle='#a45a62'; c.fillRect(-7,7+i,4,9-i); c.fillRect(1,5-i,6,11+i);
        c.fillStyle='#c9c1ac'; c.fillRect(-2,-3,4,7); c.restore();
      }
      c.restore(); return;
    }
    // The west press carries the photograph once the print is ready.
    for(const x of [10.5,24.5]) {
      if (!visible(x*T,13*T,145)) continue;
      c.save(); c.translate(x*T,13*T);
      c.fillStyle='#0a1116'; c.fillRect(-103,-33,206,66);
      c.save(); c.beginPath(); c.rect(-98,-29,196,58); c.clip();
      for (let i=-3;i<3;i++) {
        const left=i*54+(t*32)%54-23;
        c.fillStyle='#b9b9a9'; c.fillRect(left,-24,45,48);
        c.fillStyle='#2e363a'; c.fillRect(left+3,-21,39,6);
        for (let j=0;j<9;j++) {
          c.fillRect(left+4,-11+j*3.6,12+(j%3)*2,1.45);
          c.fillRect(left+23,-11+j*3.6,16,1.45);
        }
        if (x===10.5 && G.obj.print?.done) {
          c.fillStyle='#313d40'; c.fillRect(left+23,-12,18,17);
          c.fillStyle='#e6cbb1'; c.beginPath(); c.arc(left+32,-5,4,0,tau); c.fill();
        }
      }
      c.restore();
      for (const side of [-80,0,80]) {
        const g=c.createLinearGradient(side-6,0,side+6,0);
        g.addColorStop(0,'#394448'); g.addColorStop(.43,'#94afb0'); g.addColorStop(1,'#101418');
        c.fillStyle=g; c.fillRect(side-6,-31,12,62);
      }
      c.restore();
    }
  }
  function memorial(c,visible) {
    // Cut-paper wreath. Its open centre frames the memorial.
    const x=18.5*T,y=7*T;
    if (visible(x,y,120)) {
      c.save(); c.translate(x,y); c.scale(.78,.78);
      c.fillStyle='#1e1c18'; c.beginPath(); c.ellipse(0,4,58,34,0,0,tau); c.fill();
      c.strokeStyle='#be9660'; c.lineWidth=1.8;
      c.beginPath(); c.ellipse(0,0,52,29,0,0,tau); c.stroke();
      for (let i=0;i<18;i++) {
        const a=i*tau/18;
        flower(c,Math.cos(a)*47,Math.sin(a)*26,.84+(i%3)*.16,a*2,i%4===0);
      }
      c.fillStyle='#f6d9aa'; c.font='700 13px Georgia'; c.textAlign='center'; c.fillText('618',0,5);
      c.restore();
    }
  }

  // Match the perspective transform of each table or press top.
  HP.drawCaseArt = (c,visible,time,quality,layer) => {
    c.save();
    const t=still.matches ? 0 : time;
    if (G.mission.afterHours===1) {
      if (layer==='floor') garden(c,t,visible,!quality);
      if (layer==='furniture') memorial(c,visible);
    } else if (G.player.level===1 ? layer==='floor' : layer==='furniture') {
      press(c,t,visible,G.player.level===1);
    }
    c.restore();
  };
})();
