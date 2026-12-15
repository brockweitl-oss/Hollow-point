// Scene art shared by all missions. Baking never consumes the simulation RNG.
// Geometry and navigation still come from the authored tile maps.
'use strict';
(function () {
  const T = HP.T, TAU = Math.PI * 2;
  const Art = HP.sceneArt = {};
  const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  function rect(c, color, x, y, w, h) {
    c.fillStyle = color; c.fillRect(x,y,w,h);
  }
  function ellipse(c, color, x, y, w, h) {
    c.fillStyle = color; c.beginPath(); c.ellipse(x,y,w,h,0,0,TAU); c.fill();
  }
  function fade(c, x,y,r, color, a) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,HP.hexA(color,a)); g.addColorStop(.37,HP.hexA(color,a*.33)); g.addColorStop(1,HP.hexA(color,0));
    rect(c,g,x-r,y-r,2*r,2*r);
  }
  function pipe(c, y, d) {
    const grad = c.createLinearGradient(0,y,0,y+d);
    for (const [t,s] of [[0,'#151b23'],[.15,'#667a80'],[.3,'#bdd0ce'],[.42,'#768891'],[.73,'#35434b'],[1,'#101721']]) grad.addColorStop(t,s);
    rect(c,'#0b1319',0,y+3,T,d); rect(c,grad,0,y,T,d);
    rect(c,'#151a22',4,y-1,6,d+2); rect(c,grad,5,y-1,4,d+2);
  }
  function stripe(c,x,y,count,step,d,col) {
    c.fillStyle=col; c.beginPath();
    for (let i=0;i<count;i++,x+=step) {
      c.moveTo(x,y); c.lineTo(x+step*.48,y); c.lineTo(x+step*.48-d*.7,y+d); c.lineTo(x-d*.7,y+d);
    }
    c.fill();
  }
  function stencil(c,x,y,size,text,color,angle=0) {
    c.save(); c.translate(x,y); c.rotate(angle); c.font='900 '+size+'px "Arial Black", Arial, sans-serif';
    c.scale(.76,1); c.textAlign='center'; c.fillStyle=color; c.fillText(text,0,size*.35); c.restore();
  }
  // An irregular meniscus follows the same boundary for the roughness mask and the glints.
  Art.puddle = (c,L,x,y,w,h,a) => {
    const edge=new Path2D();
    for(let i=0;i<64;i++) {
      const u=TAU*i/64, r=1+.12*Math.sin(3*u+x)+.09*Math.sin(5*u+y)+.061*Math.cos(10*u+a)+.04*Math.sin(17*u+x);
      const dx=w*r*Math.cos(u),dy=h*r*Math.sin(u);
      edge.lineTo(x+dx*Math.cos(a)-dy*Math.sin(a),y+dx*Math.sin(a)+dy*Math.cos(a));
    }
    edge.closePath();
    const g=c.createLinearGradient(x-w*.5,y-h,x+w*.5,y+h);
    g.addColorStop(0,'rgba(51,81,106,.65)'); g.addColorStop(.63,'rgba(22,45,69,.47)'); g.addColorStop(1,'rgba(11,26,43,.34)');
    c.fillStyle=g; c.fill(edge); c.strokeStyle='rgba(156,201,228,.26)'; c.lineWidth=.85; c.stroke(edge);
    L.puddles.push({x,y,w,h,a,edge});
  };
  Art.drain = (c,x,y) => {
    c.save(); c.translate(x,y); c.rotate(.18);
    for(const [r,col] of [[14,'#181f24'],[13,'#606e74'],[11,'#303943'],[9,'#11191e']]) ellipse(c,col,0,0,r,r);
    for(let i=-2;i<=2;i++) {
      const h=Math.sqrt(81-i*i*12);
      rect(c,'#444e54',i*3.5-1,-h,2,h*2); rect(c,'#8f9996',i*3.5-1,-h,.7,h*2);
    }
    for(const x of [-8,8]) for(const y of [-8,8]) ellipse(c,'#1a2228',x,y,1,1);
    c.restore();
  };
  // Physical edges face the open floor. Baked service strips, conduit and bridge
  // seams supply scale at the screen perimeter even on the lowest quality preset.
  Art.bake = (L,c,rand,propAt) => {
    const mission=HP.game.mission.id;
    L.rimLights=[]; L.wallEdges=[];
    const roof=mission==='tower' && L.idx===1;
    for(let y=0;y<L.h;y++) for(let x=0;x<L.w;x++) {
      const q=L.P(x,y);
      const industrial=['roof','metal','concrete','asphalt','gravel'].includes(q.floor);
      if(!q.floor || q.door || q.stairs || q.exfil || q.elevator) continue;
      const xx=x*T,yy=y*T,k=rand(x,y,55);
      if (q.floor==='roof') {
        for (const vertical of [false,true]) {
          if(vertical ? x%3 : y%4)continue;
          rect(c,'rgba(3,11,17,.34)',xx,yy,vertical?2:T,vertical?T:2);
          rect(c,'rgba(228,238,231,.16)',xx+1,yy+1,vertical?1:T,vertical?T:1);
        }
      }
      for(let side=0;side<4;side++) {
        const [dx,dy]=sides[side],n=L.P(x+dx,y+dy);
        const parapet=q.floor==='roof' && n.low && L.P(x+dx*2,y+dy*2).void;
        if((!n.wall&&!parapet) || propAt.has((y+dy)*L.w+x+dx)) continue;
        const period=side%2?y:x;
        const edge={x:xx+T/2+dx*T/2,y:yy+T/2+dy*T/2,angle:side*Math.PI/2,
          tile:y*L.w+x,side,period,industrial,parapet};
        if(n.wall) L.wallEdges.push(edge);
        if(!industrial) continue;
        c.save(); c.translate(edge.x,edge.y); c.rotate(edge.angle); c.translate(-T/2,0);
        if(q.outside) {
          // Drainage channel, kerb paint and painted keep-clear line.
          rect(c,'#212e30',0,0,T,11); rect(c,'#949a94',0,10,T,1);
          for(let j=1;j<T;j+=4) rect(c,'#080f19',j,2,2,7);
          rect(c,'rgba(231,164,65,.78)',0,21,T,3);
          if(period%4===0) stripe(c,8,12,4,10,8,'rgba(237,173,64,.82)');
          if(period%4===2) {
            const node={...edge,x:edge.x-dx*5,y:edge.y-dy*5};
            L.rimLights.push(node);
            rect(c,'#0b131e',9,0,30,10); rect(c,'#87afa9',12,3,24,4);
          }
        } else {
          rect(c,'#323435',0,0,T,4); rect(c,'#a6aba4',0,3,T,1);
          if(side===0 && period%4===1) stripe(c,8,8,4,10,9,'rgba(212,159,72,.6)');
        }
        // Leaves, grit and paper settle at walls rather than across paths.
        if(k<.47) for(let j=0;j<7;j++){
          c.save(); c.translate(rand(x,y,65+j)*T,7+rand(x,y,87+j)*26); c.rotate(j*2.37+k);
          rect(c,j===4?'rgba(219,212,171,.65)':'rgba(158,135,85,.62)',0,0,j===4?6:2,j===4?4:2); c.restore();
        }
        c.restore();
      }
    }
    if(roof) {
      // The quiet mechanical yard at the southeast insertion. Flat paint, cable
      // runs and maintenance markings stop before the actual traversal nodes.
      c.save(); c.translate(30*T,22*T);
      rect(c,'rgba(210,219,209,.53)',-84,-32,228,2);
      rect(c,'rgba(210,219,209,.53)',-84,32,228,2);
      stripe(c,-70,-26,3,12,14,'#d7a75d');
      stencil(c,-59,11,19,'L41','#c3c7bb');
      stencil(c,39,-7,37,'V O S S','#adc2c5');
      stencil(c,39,18,12,'T O W E R   /   E A S T','#bec9bf');
      rect(c,'rgba(215,175,104,.7)',105,-26,2,52);
      for(let j=0;j<130;j++) rect(c,'rgba(23,34,49,.58)',rand(j,4,32)*224-82,rand(j,5,88)*64-32,rand(j,4,93)*12,.5+rand(j,8,95));
      c.restore();
      c.save(); c.translate(28.5*T,20.5*T);
      for(let i=0;i<3;i++) {
        c.strokeStyle=i===2?'#8b6744':'#171f23'; c.lineWidth=i===2?2:4;
        c.beginPath(); c.moveTo(i*5,0); c.bezierCurveTo(60+i*6,-128,138,30+i*5,256,0+i*6);
        c.quadraticCurveTo(312,-12,360,63+i*5); c.stroke();
      }
      c.restore();
    }
    if(mission==='prologue' && L.idx===0) {
      c.save(); c.translate(2.1*T,8*T); c.rotate(-Math.PI/2);
      stencil(c,0,-3,26,'RECEIVING','#c9bb87');
      rect(c,'#beb793',-69,20,145,2); stripe(c,-54,25,10,13,12,'#caa459');
      c.restore();
      stencil(c,7.55*T,13.94*T,26,'H A R R O W   /   0 7','#d0c6a6');
      stencil(c,8.5*T,5.9*T,16,'D E P O T   /   0 7','#dfc693');
    }
    HP.noir.bake(L,c,rand);
  };
  Art.wall = (L,w,lw,finish) => {
    for(const e of L.wallEdges.concat(L.rimLights.filter(k=>k.parapet))) {
      const c=e.parapet?lw:w;
      c.save(); c.translate(e.x,e.y); c.rotate(e.angle); c.translate(-T/2,0);
      if(e.industrial) {
        pipe(c,-12,7);
        if(!e.parapet) {
          pipe(c,-20,5);
          if(e.period%3===1) {
            rect(c,'#0e161a',7,-32,32,25);
            rect(c,'#718184',8,-33,30,23); rect(c,'#353e44',9,-31,28,20);
            for(let i=0;i<4;i++) {
              rect(c,'#111b22',12,-29+i*4,21,2); rect(c,'#99abaa',12,-27+i*4,21,1);
            }
          }
        }
      } else {
        rect(c,finish.trim,0,-6,T,2);
        rect(c,finish.face,0,-15,T,8);
        for(let i=0;i<T;i+=8) rect(c,finish.crown,i,-14,5,5);
      }
      c.restore();
    }
    HP.noir.furniture(L,w,lw);
  };
  Art.door = (c,x,y,horiz,o,glass) => {
    c.save(); c.translate(x+T/2,y+T/2); if(!horiz)c.rotate(Math.PI/2);
    rect(c,'#10161a',-24,-6,T,12);
    for(const yy of [-7,6]) rect(c,'#8b9494',-24,yy,T,1.5);
    c.translate(-o,0);
    const g=c.createLinearGradient(0,-5,0,6);
    g.addColorStop(0,glass?'#9cccde':'#dbbc8a'); g.addColorStop(.36,glass?'#415a75':'#7a5940');
    g.addColorStop(1,'#19212a'); rect(c,g,-24,-5,T,11);
    for(const dx of [-22,15]) rect(c,'#293337',dx,-5,6,11);
    rect(c,'#e2ae70',19,-4,2,8); rect(c,'#ccd5ce',6,-6,7,2);
    c.restore();
  };
  // Gloss lobe broken into slivers by the ripples. Keep it below the actors
  // and inside the nearest wall or door. The glassy floor never emits light.
  const gleams=new Map();
  function reflection(color) {
    let sheet=gleams.get(color); if(sheet)return sheet;
    sheet=document.createElement('canvas'); sheet.width=112; sheet.height=192;
    const c=sheet.getContext('2d');
    c.save(); c.translate(56,56); c.scale(.35,1.35); fade(c,0,0,95,color,.6); c.restore();
    for(let i=0;i<110;i++) {
      const t=i/110, power=Math.sin(t*Math.PI)**1.4, phase=Math.sin(i*4.61);
      const w=(1+Math.sin(i*17.4)*.78)*power*15;
      const x=56+phase*(1-power)*35+Math.cos(i*7.34)*6;
      rect(c,HP.hexA(color,(.22+.17*Math.cos(i*3.4))*power),x-w*.5,i*1.59,w,.5+power*.78);
    }
    if(gleams.size>40)gleams.clear();
    gleams.set(color,sheet); return sheet;
  }
  Art.gloss = (c,L,onS,t,rich) => {
    c.save(); c.globalCompositeOperation='lighter';
    for(const l of L.lights) {
      if(!l.on || !onS(l.x,l.y,160) || !L.seen[Math.floor(l.y/T)*L.w+Math.floor(l.x/T)])continue;
      const q=L.at(l.x,l.y), wet=q.outside&&HP.game.mission.rain;
      if(!wet && !['marble','tile','lino','teak','metal','wood'].includes(q.floor))continue;
      const len=wet?1:.58;
      c.save();
      if(l.poly) {
        c.beginPath();
        for(let i=0;i<l.poly.length;i+=2) c.lineTo(l.x+l.poly[i],l.y+l.poly[i+1]);
        c.closePath(); c.clip();
      }
      c.translate(l.x,l.y); c.rotate(.07*Math.sin(l.x));
      const s=reflection(l.color);
      c.globalAlpha=wet?.73:.27;
      c.drawImage(s,-52,-43,104,176*len);
      if(rich && wet) {
        c.globalAlpha=.25; c.drawImage(s,-36+3*Math.sin(t*2+l.x),-59+Math.sin(t*5)*2,72,204);
      }
      c.restore();
    }
    if(rich) for (const q of L.puddles) {
      if (!onS(q.x,q.y,60))continue;
      c.save(); c.clip(q.edge);
      const cycle=t*(.85+.16*Math.sin(q.y))+q.a*1.05, f=cycle%1;
      const u=q.x+Math.sin(q.y+Math.floor(cycle)*2.4)*q.w*.32;
      c.strokeStyle=HP.hexA('#c7edff',.39*(1-f)); c.lineWidth=.85; c.beginPath();
      c.ellipse(u,q.y,1+f*13,.6+f*9,0,0,TAU); c.stroke();
      for(const l of q.near) {
        if(!l.on)continue;
        const dx=l.x-q.x,dy=l.y-q.y,d=Math.hypot(dx,dy); if(d>l.r)continue;
        c.globalAlpha=(1-d/l.r)*l.int;
        c.drawImage(reflection(l.color),q.x-51+dx*.1,q.y-36+dy*.1,102,96);
      }
      c.restore();
    }
    c.restore();
  };
  // Only the exterior of the playable envelope receives a view of the city.
  // All inside pixels, including undiscovered rooms, retain their original fog.
  Art.backdrop = (c,L,ox,oy,z,w,h) => {
    if(HP.noir.backdrop(c,L,ox,oy,z,w,h))return;
    const img=HP.assets.img.b_city, m=HP.game.mission.id;
    if(!img?.width || !['prologue','tower','club','tenement','grid','audit','gala','hospital','casino','raid','circuit'].includes(m))return;
    const pad=m==='tower'&&L.idx===1?2.1*T:0;
    const x=ox+pad*z,y=oy+pad*z,r=ox+(L.pw-pad)*z,b=oy+(L.ph-pad)*z;
    if(x<=0&&y<=0&&r>=w&&b>=h)return;
    c.save(); c.beginPath(); c.rect(0,0,w,h); c.rect(x,y,r-x,b-y); c.clip('evenodd');
    const a=Math.max(w*1.32,h*1.56);
    c.globalAlpha=.76;
    c.drawImage(img,(w-a)*.5+Math.tanh((x+r-w)/a)*(a-w)*.45,
      (h-a)*.5+Math.tanh((y+b-h)/a)*(a-h)*.4,a,a);
    c.globalAlpha=1; rect(c,'rgba(21,42,63,.25)',0,0,w,h);
    c.shadowColor='#070e16'; c.shadowBlur=28*z; c.shadowOffsetX=7*z; c.shadowOffsetY=14*z;
    rect(c,'#050c12',x,y,r-x,b-y); c.restore();
  };
  Art.bounce = (c,L,onS) => {
    c.save();
    HP.noir.bounce(c,L,onS);
    for(const l of L.rimLights) {
      if(!onS(l.x,l.y,112))continue;
      fade(c,l.x,l.y,124,l.tint||'#66e4ff',l.tint?.56:.41);
    }
    c.restore();
  };
  // Light the faces of known walls, independent of the ceiling height. The
  // camera projects wall caps away from the player, outside the floor lightmap.
  Art.rims = (c,L,onS,cx,cy,top,t) => {
    c.save();
    for(const e of L.wallEdges) {
      if(!L.seen[e.tile]||!onS(e.x,e.y,60))continue;
      const x=cx+(e.x-cx)*top,y=cy+(e.y-cy)*top;
      const dx=(x-e.x)*Math.cos(e.angle)+(y-e.y)*Math.sin(e.angle);
      const depth=(x-e.x)*Math.sin(e.angle)-(y-e.y)*Math.cos(e.angle);
      c.save(); c.translate(e.x,e.y); c.rotate(e.angle);
      if(depth>1) {
        c.beginPath(); c.moveTo(-24,0); c.lineTo(24,0);
        c.lineTo(dx+24*top,-depth); c.lineTo(dx-24*top,-depth); c.closePath();
        const g=c.createLinearGradient(0,0,0,-depth);
        g.addColorStop(0,'rgba(20,26,33,.18)'); g.addColorStop(1,e.industrial?'rgba(81,120,144,.27)':'rgba(137,112,81,.24)');
        c.fillStyle=g; c.fill();
        if(depth>6) {
          c.beginPath(); c.moveTo(-23,0); c.lineTo(dx-23*top,-depth);
          c.strokeStyle='rgba(126,164,174,.26)'; c.lineWidth=1; c.stroke();
        }
      }
      c.translate(dx,-depth); c.scale(top,top);
      rect(c,e.industrial?'rgba(95,142,171,.39)':'rgba(174,151,113,.33)',-24,-2,48,1.5);
      c.restore();
    }
    for(const l of L.rimLights) {
      if(!L.seen[l.tile]||!onS(l.x,l.y,70))continue;
      c.save(); c.translate(l.x,l.y); c.rotate(l.angle);
      fade(c,0,0,48,l.tint||'#5dd5ef',.41); rect(c,l.tint||'#b6f8fc',-11,-1,22,2);
      c.globalAlpha=.28+.025*Math.sin(t*2.4+l.y);
      c.drawImage(reflection(l.tint||'#8bdff7'),-35,-2,70,112); c.restore();
    }
    HP.noir.rims(c,L,onS,cx,cy,top);
    c.restore();
  };
  Art.lamp = (c,l,t,rich) => {
    c.save(); c.translate(l.x,l.y);
    const pulse=l.flicker?1-.11*Math.sin(t*6+l.x):1;
    const venue=HP.game.mission.id;
    c.globalAlpha=pulse*(venue==='casino'||venue==='hospital'?.39:.75);
    fade(c,0,0,l.breakable?34:52,l.color,.74);
    if(rich) {
      c.save(); c.scale(1,.11);
      fade(c,0,0,l.breakable?48:78,l.color,.35); c.restore();
    }
    if(!l.breakable) {
      ellipse(c,l.color,0,0,5,5); ellipse(c,'#ffe2c6',0,0,2.4,2.4);
    }
    c.restore();
  };
})();
