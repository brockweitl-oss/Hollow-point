// The skyline and the reflections belong to the camera. Nothing here changes
// the mission's collision geometry, visibility mask, lights or simulation RNG.
'use strict';
(function () {
  const N=HP.noir={}, T=HP.T, reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const tNow=N.time=()=>reduced.matches?0:HP.render.t;
  function rect(c,col,x,y,w,h) { c.fillStyle=col; c.fillRect(x,y,w,h); }
  function frame(c,col,x,y,w,h,d=1) { c.strokeStyle=col; c.lineWidth=d; c.strokeRect(x,y,w,h); }
  function line(c,col,d,...pts) {
    c.strokeStyle=col; c.lineWidth=d; c.beginPath();
    for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.stroke();
  }
  function grad(c,x,y,h,a,b) {
    const g=c.createLinearGradient(x,y,x,y+h);
    g.addColorStop(0,a); g.addColorStop(1,b); return g;
  }
  function glow(c,x,y,r,col,k=1) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,HP.hexA(col,k)); g.addColorStop(.38,HP.hexA(col,k*.39)); g.addColorStop(1,HP.hexA(col,0));
    rect(c,g,x-r,y-r,r*2,r*2);
  }
  function layer(w,h,paint) {
    const cn=document.createElement('canvas'); cn.width=w;cn.height=h;
    paint(cn.getContext('2d'),w,h); return cn;
  }
  function type(c,x,y,col,size,text) {
    c.fillStyle=col; c.font='900 '+size+'px Arial, sans-serif'; c.textAlign='center'; c.textBaseline='middle';
    c.fillText(text,x,y);
  }
  function seed(s) { return ()=> ((s=Math.imul(s,1664525)+1013904223>>>0)>>>8)/16777216; }
  const palette={
    tower:['#121d39','#69c9ff','#ff9c54'], tenement:['#1a253b','#83ccff','#ffb560'],
    club:['#2a0c36','#fb278d','#43cffa'], casino:['#251830','#ff992d','#f4ca84'],
    hospital:['#102b31','#93f9f0','#ff3536'], docks:['#162436','#ff8227','#ffbc54'],
    yacht:['#122444','#68dbff','#ffb951'], grid:['#102536','#61f5d9','#5b9cff'],
    gala:['#211730','#ffd680','#f9586a'], villa:['#171633','#6dc5ff','#ff9852']
  };
  palette.raid=palette.docks;
  let district, ocean, facade, timber, sheen;
  const beacons=[];
  function city(c,w,h) {
    const rand=seed(552), r=n=>Math.floor(rand()*n);
    rect(c,'#0b2239',0,0,w,h);
    // Street canyons, marked crossings and distant lamp reflections establish
    // the scale of the lower roofs before drawing the taller blocks.
    const street=seed(445);
    for(let j=0;j<7;j++)for(let i=0;i<9;i++){
      const x=i*88,y=j*83;
      rect(c,'#172e44',x+3,y+3,72,64);
      rect(c,'#071524',x+76,y,12,83);
      rect(c,'#203447',x+82,y,1,83);
      for(let a=0;a<4;a++) {
        rect(c,'#5882a1',x+84,y+56+a*2,4,1);
        rect(c,'#5882a1',x+76,y+56+a*2,4,1);
        rect(c,'#7591aa',x+82,y+8+a*10,1,3);
      }
      rect(c,'#16283a',x,y+66,88,12);
      for(let a=0;a<4;a++) {
        const u=x+3+Math.floor(street()*65), v=y+68+Math.floor(street()*6);
        rect(c,'#06152a',u,v,5,3); rect(c,a%2?'#ffb569':'#5cbce5',u,v,2,2);
        rect(c,'#bb3345',u+4,v,1,2);
        glow(c,u,v,9,a%2?'#ff6829':'#5cbce5',.43);
      }
      glow(c,x+72,y+60,23,'#ff8a3b',.38);
      rect(c,'#ffc075',x+71,y+59,2,2);
    }
    for(let j=0;j<320;j++){
      const x=r(w),y=r(h),s=4+r(12);
      rect(c,'#163654',x,y,s,s);
      for(let i=0;i<6;i++)rect(c,r(5)?'#387a95':'#c8884e',x+r(s),y+r(s),2,1);
    }
    for(let j=-1;j<7;j++) for(let i=-1;i<9;i++) {
      const x=i*88+2+r(5), y=j*83+27+r(10), a=38+r(16), b=14+r(14);
      const height=31+r(68), z=y+b, tone=r(4);
      const color=['#5da2b6','#ed9a5c','#79ceeb','#fbcd8f'][tone];
      // Two glass elevations and a service roof. Rows share a colour temperature.
      rect(c,'#040b1d9a',x-5,z-8,a+8,12);
      rect(c,'#06182c',x,z-height,a,height);
      c.save(); c.translate(x+a,z-height); c.transform(1,-.78,0,1,0,0);
      rect(c,'#0b2940',0,0,17,height);
      for(let u=2;u<16;u+=4)rect(c,'#193957',u,0,2,height);
      for(let l=3;l<height-2;l+=5)for(let u=2;u<16;u+=4)if(!r(5))rect(c,'#567e94',u,l,2,2);
      c.restore();
      for(let l=2;l<height-1;l+=5){
        const busy=r(9), light=busy>5?color:'#486a7c';
        rect(c,'#12304a',x+1,z-height+l,a-2,3);
        for(let k=2;k<a-4;k+=5) rect(c,r(12)<busy?light:'#09182a',x+k,z-height+l,4,2);
      }
      if(r(3)===1) {
        rect(c,color,x+2,z-height+1,1,height-2);
        glow(c,x+2,z-height+1,16,color,.35);
      }
      if(r(5)===1) {
        const orange=tone%2;
        rect(c,orange?'#eb4352':'#23cbf2',x+7,z-height+4,6,24);
        for(let u=0;u<4;u++)rect(c,'#20112d',x+8,z-height+6+u*5,4,3);
        glow(c,x+10,z-height+14,26,orange?'#fe1935':'#4de8fb',.55);
      }
      const cap=z-height;
      c.save(); c.translate(x,cap); c.transform(1,0,-1.25,1,0,0);
      rect(c,'#1b4262',0,-13,a,13); frame(c,'#437294',.5,-12,a-1,11);
      for(let v=3;v<a-11;v+=13){rect(c,'#0f233c',v,-9,9,7); rect(c,'#336184',v+1,-10,9,4);}
      c.restore();
      if(!r(2)){
        const xx=x+a-4, yy=cap-19-r(12);
        rect(c,'#7097ad',xx,yy,1,cap-yy-5); rect(c,'#f24447',xx-1,yy,3,2);
        beacons.push({x:xx,y:yy});
      }
      if(tone===2)glow(c,x,cap,39,'#1fafff',.22);
    }
    rect(c,grad(c,0,0,h,'#386b9836','#070d2b36'),0,0,w,h);
    for(let i=0;i<9;i++)glow(c,i*88+70,180+r(160),90,'#2185ce',.17);
  }
  // A viaduct in the city's parallax plane. The cars run in district units,
  // so moving the camera never changes their position on the rails.
  let viaduct, coach;
  function nightLine(c,t) {
    viaduct||=layer(640,35,a=>{
      rect(a,'#020919ad',0,6,640,29);
      rect(a,'#0a1a30',0,1,640,22);
      for(let i=0;i<640;i+=5)rect(a,'#223952',i,4,2,15);
      for(const y of [1,7,16,22])rect(a,'#60879c',0,y,640,1);
      for(let x=18;x<640;x+=54) {
        rect(a,'#13283e',x,0,5,24);
        rect(a,'#ffc579',x,0,4,2);glow(a,x,1,12,'#ff8134',.47);
      }
    });
    coach||=layer(60,18,a=>{
      rect(a,'#030d1c',0,2,60,15);
      rect(a,'#b74c2c',1,1,57,14);
      rect(a,'#ffd38a',2,2,55,1);
      rect(a,'#456781',2,3,55,9);
      for(let i=5;i<55;i+=6)rect(a,i%4===1?'#ffe4a2':'#ffad55',i,12,4,2);
      for(const x of [8,39]) {
        rect(a,'#21374c',x,5,12,6);
        rect(a,'#8ea9b3',x,4,12,4);
      }
    });
    c.save();c.translate(518,210);c.rotate(1.23);
    c.drawImage(viaduct,-300,-12);
    const nose=(t*54+482)%980-300;
    for(let i=1;i<=4;i++)c.drawImage(coach,nose-i*60,-9);
    glow(c,nose+3,0,24,'#94e9ff',.8);
    for(const y of [-5,4])rect(c,'#efffff',nose-2,y,3,2);
    glow(c,nose-240,0,14,'#ff4f21',.65);c.restore();
  }
  function sea(c,w,h) {
    const rand=seed(203);
    rect(c,'#071b2b',0,0,w,h);
    for(let i=0;i<6500;i++){
      const x=rand()*w,y=rand()*h,b=rand()**3;
      rect(c,HP.hexA(i%2?'#36739d':'#02111f',b*.48),x,y,1+rand()*16,1+rand()*2);
    }
    for(let i=0;i<3200;i++){
      const x=rand()*w,y=rand()*h;
      const power=Math.pow(.5+.5*Math.sin(x*.03+y*.003+Math.sin(y*.2)*.24),9);
      rect(c,HP.hexA('#81c1ed',power*rand()*.74),x,y,1+rand()*9,1);
    }
  }
  function windows(c,w,h) {
    const rand=seed(29);
    rect(c,'#091829',0,0,w,h);
    for(let x=0;x<w;x+=24) {
      const lit=rand()>.44, hot=rand()>.35;
      rect(c,grad(c,x,4,21,...(lit?hot?['#ffd397','#b84a24']:['#90caff','#3d6681']:['#184067','#09203b'])),x+2,4,21,21);
      rect(c,'#25142066',x+2,4,6,21);
      if(lit) {
        for(let u=0;u<3;u++)rect(c,'#160d1caa',x+3+rand()*11,14+rand()*8,rand()*7+1,10);
        rect(c,'#fff4c5',x+10,5,8,1);
      } else rect(c,'#69baef55',x+7,7,2,17);
      rect(c,'#061322',x+11,4,1,22);
      rect(c,'#4e708e',x,0,1,27);
    }
    rect(c,'#0a1927',0,24,w,5); rect(c,'#38617f',0,24,w,1); rect(c,'#0e2638',0,0,w,4);
    rect(c,'#78b0ce',0,3,w,1);
  }
  // Clip to unoccupied strips outside the map. Never expose a room behind fog.
  N.backdrop=(c,L,ox,oy,z,w,h)=>{
    const s=L.noir; if(!s?.view)return false;
    const {left,right,north,south,id}=s;
    const x=ox+z*left,y=oy+z*north,r=ox+z*right,b=oy+z*south;
    if(x<=0&&r>=w&&y<=0&&b>=h)return true;
    const t=tNow(), tidal=s.view==='water';
    c.save(); c.beginPath(); c.rect(0,0,w,h); c.rect(x,y,r-x,b-y); c.clip('evenodd');
    const tile=tidal?(ocean||=layer(560,360,sea)):(district||=layer(720,510,city));
    const scale=Math.max(w/tile.width,h/tile.height)*1.33;
    const u=(w-scale*tile.width)*(.5-.42*Math.tanh((x+r-w)/(w*2)));
    const v=(h-scale*tile.height)*(.5-.42*Math.tanh((y+b-h)/(h*2)));
    c.imageSmoothingEnabled=false; c.setTransform(scale,0,0,scale,u,v);
    c.drawImage(tile,0,0);
    if(tidal) {
      c.globalAlpha=.22; c.globalCompositeOperation='lighter';
      c.drawImage(tile,Math.sin(t*.72)*4,Math.cos(t*.57)*2);
      c.globalAlpha=1; c.globalCompositeOperation='source-over';
    } else {
      rect(c,id==='club'?'#36104144':id==='tenement'?'#8bbae022':'#030b2233',0,0,720,510);
      if(HP.render.quality)for(let i=0;i<9;i++) {
        for(let j=0;j<5;j++){
          const path=(j*112+i*76+t*16)%528;
          const x=i*88+78+(j%2)*6, y=j%2?path:527-path;
          rect(c,j%2?'#ff713e':'#65c9ff',x,y,2,4);
          rect(c,'#ffefae',x,y+(j%2?3:0),2,1);
        }
      }
      if(HP.render.quality)for(const a of beacons) {
        const k=Math.sin(t*2.6+a.y); if(k<.45)continue;
        glow(c,a.x,a.y,6,'#fa233e',k*.78);rect(c,'#ffb17b',a.x,a.y,1,1);
      }
    }
    if(HP.render.quality && (id==='tower'||id==='tenement'))nightLine(c,t);
    c.setTransform(z,0,0,z,ox,oy);
    const apron=id==='tower'||id==='tenement';
    const span=right-left;
    if(apron){
      facade||=layer(336,29,windows);
      if(b<h)for(let j=0;j<span;j+=336) {
        const len=Math.min(336,span-j);
        c.save();
        for(let row=0;row<3;row++) {
          c.globalAlpha=1-row*.34;
          c.drawImage(facade,0,0,len,29,left+j,south+29*row,len,29);
        }
        c.restore();
        glow(c,left+j+86,south+12,60,'#ff8c30',.26);
      }
      if(r<w||x>0)for(const side of [left,right]) {
        c.save();c.translate(side,north);c.rotate(Math.PI/2);
        for(let j=0;j<south-north;j+=336) {
          const len=Math.min(336,south-north-j);
          c.drawImage(facade,0,0,len,29,j,side===left?0:-15,len,15);
        }
        c.restore();
      }
    }
    if(id==='docks'||id==='raid'){
      if(b<h)quay(c,s,t,-ox/z,(w-ox)/z);
      if(x>0)cranes(c,s,t);
    }
    if(id==='yacht'&&x>0) {
      // Broken moon path on the wake, in world units to keep it beside the hull.
      c.save(); c.globalCompositeOperation='lighter';
      const moonX=left-137;
      c.translate(moonX,(north+south)/2);c.scale(.32,1);
      glow(c,0,0,440,'#2181c7',.33);
      for(let j=0;j<85;j++){
        const v=j*9-389, u=132*Math.sin(j*2.31+t*.24);
        rect(c,j%2?'#b5f3ff66':'#569be273',u,v,10+38*(1+Math.cos(t+j)),1.8);
      }
      c.restore();
    }
    if(s.sign && b<h)marquee(c,s,t);
    c.restore(); return true;
  };
  let launch, spill;
  function paintLaunch(a) {
    a.translate(65,37);
    a.beginPath();a.moveTo(-53,-19);a.lineTo(19,-19);
    a.quadraticCurveTo(45,-19,60,0);a.quadraticCurveTo(45,19,19,19);
    a.lineTo(-53,19);a.closePath();a.fillStyle='#102033';a.fill();
    a.strokeStyle='#e79952';a.lineWidth=3;a.stroke();
    rect(a,'#405567',-46,-15,70,30);
    for(let i=-42;i<-16;i+=5)rect(a,'#162732',i,-13,3,26);
    rect(a,'#102131',-16,-17,44,34);
    rect(a,'#febe62',-13,-16,39,32);
    rect(a,'#ffedba',-10,-13,32,26);
    rect(a,'#976644',-9,-12,29,24);
    rect(a,'#e47830',-8,-11,27,21);
    for(const side of [-1,1]){
      for(let i=-45;i<=27;i+=18) {
        a.fillStyle='#071320';a.beginPath();a.arc(i,side*19,5,0,7);a.fill();
        rect(a,'#52636b',i-2,side*19-2,4,2);
      }
      glow(a,16,side*17,18,side>0?'#20e1ba':'#ff4528',.9);
      rect(a,'#fff5d4',13,side*17-1,6,2);
    }
    rect(a,'#283444',-3,-8,5,16);rect(a,'#ffe5b0',-2,-6,3,12);
    glow(a,48,0,15,'#fff7ba',.73);rect(a,'#ffffe9',46,-3,4,6);
  }
  function quay(c,s,t,left,right) {
    // Reflections stay anchored to the pier as the tide moves.
    spill||=layer(76,120,a=>{
      const r=seed(941);
      a.save();a.translate(38,12);a.scale(.38,1);glow(a,0,0,100,'#ff8724',.45);a.restore();
      for(let j=0;j<65;j++) {
        const k=j/65;
        rect(a,HP.hexA('#ffc475',(1-k)*.73),26+r()*17-k*12,j*1.8,4+r()*17,1+r());
      }
    });
    for(let x=s.left+36;x<s.right;x+=144){
      if(x<left-55||x>right+55)continue;
      const y=s.south;
      c.drawImage(spill,x-38+3*Math.sin(x+t*1.8),y,76,103+13*Math.cos(t*1.3+x));
      rect(c,'#080f1b',x-16,y,32,9);rect(c,'#48606b',x-14,y,28,2);
      rect(c,'#ffca76',x-7,y+3,14,3);
      glow(c,x,y+5,29,'#ff8729',.55);
    }
    if(!HP.render.quality)return;
    launch||=layer(130,74,paintLaunch);
    const spacing=1270, start=s.left+94+t*56;
    for(let x=start+Math.ceil((left-90-start)/spacing)*spacing;x<right+235;x+=spacing){
      c.save();c.translate(x,s.south+65+3*Math.sin(t*1.2));c.rotate(.022*Math.sin(t*1.6));
      for(const side of [-1,1]){
        line(c,'#8cdaef66',2,55,side*6,29,side*23,-48,side*28,-145,side*45);
        for(let i=0;i<25;i++){
          const f=(i/25+t*.34)%1;
          rect(c,HP.hexA('#adf3ff',.65*(1-f)),34-f*244,side*(21+f*26+Math.sin(i*21)*5),7+8*f,2);
          rect(c,HP.hexA('#7bdcf5',.48*(1-f)),-55-f*146,side*(7+f*14+6*Math.cos(i*7)),14,3);
        }
      }
      c.drawImage(launch,-65,-37);c.restore();
    }
  }
  // The crane's rotating jib is a pre-painted lattice. The cable swings
  // separately, always over water. The pier itself stays unobstructed.
  let jib;
  function cranes(c,s,t) {
    jib||=layer(229,54,(a)=>{
      rect(a,'#182235',4,18,220,20);frame(a,'#ee8732',4,17,218,21,3);
      for(let x=4;x<213;x+=24)line(a,'#aa4e26',3,x,36,x+12,18,x+24,36);
      for(let x=4;x<218;x+=8)rect(a,'#ffc570',x,15,3,2);
      rect(a,'#743b28',165,3,46,47);rect(a,'#eb8d48',168,5,38,43);
      for(let j=0;j<5;j++)rect(a,'#492e27',172,8+j*8,30,5);
      rect(a,'#92cff0',166,5,14,13);rect(a,'#284150',168,7,10,10);
    });
    for(const y of [s.south-117,s.north+155]){
      const x=s.left-72;
      c.save();c.translate(x,y);
      rect(c,'#0c1c2a',-33,-109,74,218);
      for(let i=-100;i<100;i+=26)rect(c,'#263a4b',-28,i,65,24);
      for(const i of [-23,29])rect(c,'#9c6446',i,-109,2,218);
      glow(c,14,0,112,'#ff712c',.52);
      for(let i=-2;i<=2;i++){
        rect(c,'#03111f',-31,34*i,14,23);rect(c,'#773925',27,34*i,7,23);
      }
      glow(c,-8,44,83,'#ffc459',.25);
      c.rotate(.53+Math.sin(t*.22+y)*.24);
      c.drawImage(jib,-185,-27);
      const dx=-153+17*Math.sin(t*.4);
      line(c,'#f5ad57',1,-180,-10,dx,-47,-22,-9);
      rect(c,'#b44e23',dx-5,-52,10,9);
      glow(c,-179,0,35,'#fc4625',.8);rect(c,'#ffb96d',-182,-2,5,5);
      c.restore();
    }
  }
  function marquee(c,s,t) {
    const [word,sub]=s.sign, color=s.colors[1], secondary=s.colors[2];
    c.save();c.translate(s.left+174,s.south+31);
    for(const x of [-105,105])rect(c,'#102131',x,-38,5,38);
    rect(c,'#091524',-132,-25,264,50);frame(c,color,-130,-24,260,48,2);
    for(let x=-123;x<=123;x+=8){
      const active=(Math.floor(t*2)+x/8|0)%4;
      rect(c,active?secondary:'#7c5250',x,-20,3,2);
      rect(c,active?secondary:'#7c5250',x,18,3,2);
    }
    for(const x of [-103,103]){
      if(s.id==='hospital'){
        rect(c,secondary,x-9,-3,18,6);rect(c,secondary,x-3,-9,6,18);
      }else{
        line(c,color,2,x,-10,x+9,0,x,10,x-9,0,x,-10);
        rect(c,secondary,x-2,-2,4,4);
      }
    }
    c.globalCompositeOperation='lighter';c.globalAlpha=.8+.14*Math.sin(t*2);
    glow(c,0,-4,75,color,.27);glow(c,-104,0,30,secondary,.33);glow(c,104,0,30,secondary,.33);
    type(c,0,-4,color,18,word);type(c,0,11,secondary,8,sub);c.restore();
  }
  function parquet(c) {
    timber||=layer(144,144,a=>{
      const rand=seed(288);
      for(let col=-1;col<6;col++)for(let row=-4;row<14;row++){
        a.save();a.translate(col*24,row*12);a.transform(1,col%2?-.74:.74,0,1,0,0);
        const n=rand();
        rect(a,n<.24?'#855337':n<.56?'#aa7147':n<.84?'#925632':'#bd8050',0,0,25,13);
        rect(a,'#452c28',0,0,24,1);rect(a,'#da9b69',0,1,24,1);
        rect(a,'#513420',0,0,1,12);
        for(let i=0;i<10;i++)rect(a,i%2?'#5f372733':'#f6c39029',rand()*8,1+rand()*11,rand()*16,1);
        a.restore();
      }
    });
    return c.createPattern(timber,'repeat');
  }
  function rug(c,x,y,w,h) {
    c.save();c.translate(x,y);
    rect(c,'#260f1c',0,0,w,h);rect(c,'#781629',3,3,w-6,h-6);
    rect(c,'#471929',8,8,w-16,h-16);
    rect(c,grad(c,0,19,h-38,'#8c1c31','#641426'),19,19,w-38,h-38);
    for(const i of [4,8,17,20,23])frame(c,i===17?'#db9d56':'#996043',i,i,w-2*i,h-2*i,1);
    for(let i=26;i<w-20;i+=12){
      for(const dy of [13,h-13])line(c,'#de975a',1,i,dy-3,i+5,dy,i,dy+3,i-5,dy,i,dy-3);
      for(let j=31;j<h-26;j+=22)if(i+8<w-22)
        line(c,'#b558402f',2,i-5,j,i+1,j-8,i+7,j,i+1,j+8,i-5,j);
    }
    for(const dx of [12,w-12])for(let i=26;i<h-20;i+=12)rect(c,'#cc8149',dx-1,i-2,3,4);
    for(const [x0,y0] of [[1,1],[1,-1],[-1,1],[-1,-1]]){
      c.save();c.translate(x0<0?w:0,y0<0?h:0);c.scale(x0,y0);
      line(c,'#e5a65a',2,23,57,34,57,34,45,45,45,45,34,57,34,57,23);
      frame(c,'#f4c576',10,10,9,9,2);
      for(let i=0;i<3;i++)line(c,'#bc623f',1,w/2,41+i*9,w/2+62-i*7,h/2);
      c.restore();
    }
    for(let i=5;i<h;i+=4) for(const dx of [-5,w])rect(c,'#cb9458',dx,i,5,2);
    c.restore();
  }
  function apartment(c,L,s) {
    c.save();
    const wood=parquet(c);c.globalAlpha=.71;
    for(let y=0;y<L.h;y++)for(let x=0;x<L.w;x++)if(L.P(x,y).floor==='wood')rect(c,wood,x*T,y*T,T,T);
    c.globalAlpha=1;
    rug(c,15*T,15*T,7*T,6*T);rug(c,5*T,13*T,5*T,5*T);
    if(L.P(39,7).floor==='wood'){
      rug(c,37*T+12,6*T+21,5*T-24,3*T-12);
      c.save();c.translate(39*T,5*T);
      // Tangled audio leads, scattered sleeves and a well-worn listening chair.
      line(c,'#180f18',3,-45,28,-61,42,-74,53,-66,68,-40,61,-44,28);
      for(let i=0;i<4;i++){
        c.save();c.translate(65-i*3,49-i*4);c.rotate(i*.3);
        rect(c,'#231f29',-15,-15,31,31);frame(c,'#b38961',-14,-14,29,29);
        rect(c,'#81554a',-11,-10,23,15);rect(c,'#ecd1a1',-10,8,19,2);c.restore();
      }
      c.restore();
    }
    // Lacquered borders around the elevated music room.
    for(const j of [4,9,15]){
      line(c,'#c69152',j===9?3:1,24*T+j,20*T,24*T+j,26*T-j,31*T,26*T-j);
    }
    // Window light falls away from the glass between the mullions.
    for(const a of s.glass) {
      c.save(); c.translate(a.x,a.y);c.rotate(a.angle);
      c.transform(1,0,.29,1,0,0);
      rect(c,grad(c,0,0,-173,'#8edaec9a','#4279c400'),-20,-173,40,173);
      for(let i=0;i<4;i++)rect(c,'#c5ecfc29',-20,-34-i*7,40,2);
      c.restore();
    }
    c.restore();
  }
  const signs={casino:['S O L A C E','C A S I N O'],club:['M E R I D I A N','N I G H T   C L U B'],hospital:['H A L D E N','E M E R G E N C Y']};
  function wetSurface(c,w,h) {
    const r=seed(2781);
    for(let i=0;i<900;i++){
      const x=r()*w,y=r()*h;
      const all=Math.max(0,1-(Math.hypot(x-w*.5,y-h*.5)/w)*1.94);
      rect(c,i%8?'#508bad18':'#a5e6ff23',x,y,all*(2+r()*15),1);
    }
    for(let j=0;j<6;j++){
      const x=r()*w*.68+18,y=r()*h*.76+16;
      c.strokeStyle='#a1dbff44'; c.lineWidth=.9;c.beginPath();c.ellipse(x,y,7,3,0,0,7);c.stroke();
    }
  }
  N.bake=(L,c,rand)=>{
    const id=HP.game.mission.id;
    const s=L.noir={id,left:L.pw,north:L.ph,right:0,south:0,colors:palette[id],glass:[],lamps:[],sign:null};
    const docks=id==='docks'||id==='raid', hotel=id==='tower', sea=docks||id==='yacht';
    s.view=sea?'water':(hotel||id==='tenement'||id==='club'||(signs[id]&&L.idx===1))?'city':null;
    if(s.view)s.sign=signs[id];
    for(const p of L.puddles)p.near=L.lights.filter(l=>(l.x-p.x)**2+(l.y-p.y)**2<l.r*l.r);
    if(!s.colors)return;
    s.low=[];s.tall=[];
    for(const p of L.props){
      let kind=p.key;
      if(hotel && !L.idx && kind==='desk' && p.tx===38)kind='tape';
      else if(docks && /^container_[abc]$/.test(kind))kind='cargo';
      else if(id==='grid' && kind.startsWith('container_rack'))kind='server';
      else if(!['hvac','vent','roulette','djbooth','hbed','optable','sculpture'].includes(kind))continue;
      const x=(p.tx+p.w/2)*T,y=(p.ty+p.h/2)*T;
      const list=p.key.startsWith('container')?s.tall:s.low;
      list.push({x,y,kind,p,tile:Math.floor(y/T)*L.w+Math.floor(x/T)});
    }
    c.save();
    for(let j=0;j<L.h;j++)for(let i=0;i<L.w;i++){
      const q=L.P(i,j); if(q.void)continue;
      const x=i*T,y=j*T;
      if(!(id==='yacht'&&q.water)){
        s.left=Math.min(x,s.left);s.north=Math.min(y,s.north);
        s.right=Math.max(x+T,s.right);s.south=Math.max(y+T,s.south);
      }
      if(q.glass) {
        const horizontal=[L.P(i-1,j),L.P(i+1,j)].some(n=>n.glass||n.door||n.wall||n.broken);
        s.glass.push({x:x+24,y:y+24,angle:horizontal?0:(i<L.w/2?Math.PI*.5:-Math.PI*.5),tile:j*L.w+i});
      }
      if(q.outside&&HP.game.mission.rain&&q.floor&&i%3===1&&j%3===1&&rand(i,j,107)>.4) {
        sheen||=layer(132,132,wetSurface);
        c.globalAlpha=.58;c.drawImage(sheen,x-42,y-42);c.globalAlpha=1;
      }
      if(q.floor==='roof'&&id==='tenement'){
        const amt=rand(i,j,432);
        for(let k=0;k<38;k++) {
          const d=rand(i,j,k+900);
          rect(c,d<.46?'#cfebff98':'#adcedf52',x+rand(i,j,731+k)*46,y+rand(i,j,802+k)*46,1+amt*4,1+d);
        }
      }
      if(q.floor==='dance'&&id==='club') {
        frame(c,(i+j)%2?'#eb55c4b0':'#7588f4ae',x+2,y+2,44,44,1.5);
        for(const u of [5,40])for(const v of [5,40])rect(c,'#c6d2f4',x+u,y+v,3,3);
      }
      if(q.floor==='felt'&&id==='casino'){
        line(c,'#dcad607a',1,x,y+24,x+24,y,x+48,y+24,x+24,y+48,x,y+24);
        rect(c,'#e5b55978',x+22,y+22,4,4);
      }
      if(q.floor==='lino'&&id==='hospital') {
        for(const side of [0,1])if(L.P(i,j+(side?1:-1)).wall) {
          rect(c,'#107773',x,y+(side?37:5),T,5);rect(c,'#eefbe1',x,y+(side?43:11),T,1);
        }
      }
    }
    for(const l of L.rimLights)l.tint=s.colors[l.period%8===2?1:2];
    if(id==='hospital'&&L.idx===1) {
      rect(c,'#413132',19*T,19.8*T,4*T,2);rect(c,'#943434',19*T,19.9*T,4*T,4);
      rect(c,'#413132',27*T,19.8*T,3*T,2);rect(c,'#943434',27*T,19.9*T,3*T,4);
      type(c,21*T,20.51*T,'#a5dfde',13,'A D M I S S I O N S');
      type(c,28.5*T,20.51*T,'#ccdfd9',13,'W A R D   /   1');
    }
    if(hotel&&L.idx===0)apartment(c,L,s);
    if(docks) {
      type(c,7.8*T,32*T,'#ccaa74',32,'P I E R   0 9');
      rect(c,'#ce8547',6*T,32.5*T,3.6*T,3);
    }
    for(const l of L.lights) {
      const q=L.at(l.x,l.y);
      if(id==='casino'&&L.idx===1&&l.y<30*T&&l.y>13*T&&l.r>4*T&&!l.beat)s.lamps.push(l);
      if(id==='hospital'&&!q.outside)s.lamps.push(l);
    }
    c.restore();
  };
  function leather(c,w) {
    const a=w/2;
    rect(c,'#17121a',-a+3,-22,w-6,44);frame(c,'#c89553',-a+3,-22,w-6,44,2);
    for(let i=0;i<3;i++) {
      const b=(w-30)/3,x=15-a+i*b;
      rect(c,grad(c,x,-11,30,'#341f20','#965334'),x+1,-12,b-2,30);
      frame(c,'#ac7247',x+2,-9,b-4,26);
      for(let j=0;j<4;j++)for(let k=0;k<2;k++){
        const u=x+6+j*10+k*4;
        rect(c,'#381919',u,-5+k*12,2,2);rect(c,'#c09063',u,-3+k*12,2,1);
      }
      rect(c,grad(c,x,-21,13,'#dd9b5e','#57291c'),x,-21,b-1,13);
    }
    for(const sign of [-1,1]) {
      rect(c,grad(c,0,-18,38,'#bf7744','#703721'),sign*(a-9)-6,-18,12,37);
      c.save();c.translate(sign*(a-31),1);c.rotate(sign*.26);
      rect(c,'#25101ac2',-10,-10,24,24);
      rect(c,grad(c,0,-10,20,sign<0?'#c13841':'#668080',sign<0?'#5c1424':'#283744'),-11,-11,22,22);
      frame(c,'#ddb975',-10,-10,20,20);
      line(c,'#ffe397',1,-7,0,0,-6,7,0,0,6,-7,0);c.restore();
    }
  }
  function glass(c,x,y,r,col) {
    c.fillStyle='#261826';
    c.beginPath();c.arc(x+2,y+3,r+1,0,7);c.fill();
    c.fillStyle=col; c.strokeStyle='#fae9c1';c.lineWidth=1;
    c.beginPath();c.arc(x,y,r,0,7);c.fill();c.stroke();rect(c,'#ffebba',x-2,y-2,2,2);
  }
  N.furniture=(L,w,c)=>{
    if(L.noir.id==='docks'&&L.idx===0){
      // Two stamped envelopes, a green banker's lamp and the desk blotter.
      c.save();c.translate(47.5*T,8.5*T);
      rect(c,'#302319',-41,-19,84,38);
      rect(c,'#203c39',-39,-17,80,34);
      frame(c,'#997948',-36,-14,74,28);
      for(const side of [-1,1]){
        c.save();c.translate(side*15,side*3);c.rotate(side*.13);
        rect(c,'#0c161bba',-12,-7,28,19);
        rect(c,side===1?'#92becb':'#e1c391',-13,-9,27,18);
        line(c,'#56412c',1,-13,-9,0,0,14,-9);
        rect(c,'#952d1a',-3,-2,6,4);
        c.restore();
      }
      rect(c,'#362217',-56,-10,13,18);rect(c,'#ac8447',-54,-11,9,17);
      rect(c,'#efc473',-51,-3,18,3);rect(c,'#12312a',-39,-13,13,24);
      rect(c,'#49b38d',-37,-12,8,21);rect(c,'#eff8a2',-30,-10,2,17);
      const pool=c.createRadialGradient(-28,0,3,-28,0,52);
      pool.addColorStop(0,'#acffd785');pool.addColorStop(1,'#fff89500');
      rect(c,pool,-80,-52,104,104);
      c.restore();
      return;
    }
    if(L.noir.id==='hospital') {
      for(const p of L.props)if(p.key==='hbed'||p.key==='optable') {
        c.save();c.translate((p.tx+p.w/2)*T,(p.ty+p.h/2)*T);c.rotate(p.rot||0);
        if(p.key==='optable')c.rotate(Math.PI/2);
        rect(c,'#182934',-50,-20,19,16);frame(c,'#869a9a',-50,-20,19,16,2);
        line(c,'#93fabd',1,-48,-11,-45,-11,-43,-15,-41,-8,-39,-12,-33,-12);
        rect(c,'#ff5338',-48,-18,3,2);
        c.restore();
      }
      return;
    }
    if(L.noir.id!=='tower'||L.idx!==0)return;
    for(const p of L.props) {
      const a=p.w*T/2;
      c.save();c.translate((p.tx+p.w/2)*T,(p.ty+p.h/2)*T);c.rotate(p.rot||0);
      if(p.key==='sofa') {
        c.save(); c.translate(3,6); c.shadowColor='#0d1119'; c.shadowBlur=12;
        rect(c,'#140c159d',-a+4,-19,a*2-8,43); c.restore(); leather(c,a*2);
      }
      if(p.key==='coffee'||p.key==='desk') {
        rect(c,'#312331',-a+2,-22,2*a-4,44);
        frame(c,'#dda360',-a+3,-21,2*a-6,42,2);
        rect(c,'#5c3928',-a+7,-17,2*a-14,34);
        glass(c,a-18,-6,6,'#b76428');glass(c,a-21,8,4,'#632939');
        c.rotate(-.19);rect(c,'#2f151d',-a+16,-18,24,27);frame(c,'#e0aa70',-a+18,-16,20,23);
        rect(c,'#e3ceab',-a+26,-6,26,19);
        line(c,'#ac855f',1,-a+26,-6,-a+39,4,-a+52,-6);rect(c,'#9d2030',-a+37,2,5,5);
      }
      if(p.key==='desk'&&p.tx===38){
        c.rotate(.19);
        rect(c,'#101522',-29,-18,58,36);frame(c,'#b09165',-27,-16,54,32);
        for(const x of [-13,13]){
          c.fillStyle='#e3c6a1';c.beginPath();c.arc(x,-3,10,0,7);c.fill();
          for(let i=0;i<3;i++){
            const a=i*2.094;rect(c,'#393340',x+Math.cos(a)*5-2,-5+Math.sin(a)*5,4,4);
          }
        }
        for(let i=0;i<9;i++)rect(c,i===8?'#ff4b2d':'#8398a2',-21+i*5,10,3,3);
      }
      if(p.key==='bar') {
        rect(c,'#221d23',-a+2,-21,2*a-4,42); frame(c,'#be824e',-a+3,-21,2*a-6,42,2);
        rect(c,grad(c,0,-15,30,'#8a5640','#342d30'),-a+8,-16,2*a-16,32);
        for(let i=0;i<17;i++)glass(c,-a+15+i*10,-9,4,i%3?'#5d3423':'#295453');
        for(let i=0;i<3;i++) {
          rect(c,'#141521',a-56-i*39,-12,28,24);
          glass(c,a-42-i*39,1,8,i===1?'#d28a27':'#7d1d2a');
        }
        rect(c,'#ffde76',-a+10,18,a*2-20,2);
      }
      c.restore();
    }
    w.save();w.translate(22*T,14*T);
    rect(w,'#241d2b',1,1,46,46);frame(w,'#c59855',3,3,42,42,2);
    rect(w,'#160c12',6,13,36,22);
    for(let j=1;j<7;j++)rect(w,'#ac754a',j*6,36,4,4);
    w.restore();
  };
  // Draw on the same projected slice as each prop, before lighting and fog.
  // No independent animation loops or particle emitters.
  let steam;
  N.machines=(c,L,onS,tall)=>{
    const items=tall?L.noir.tall:L.noir.low;
    if(!items?.length || !HP.render.quality)return;
    const t=tNow();
    for(const {x,y,kind,p,tile} of items){
      if(!onS(x,y,Math.max(p.w,p.h)*T*.6+50)||!L.seen[tile])continue;
      c.save();c.translate(x,y);c.rotate(p.rot||0);
      if(kind==='vent'){
        steam||=layer(64,64,a=>{
          glow(a,32,32,31,'#b2e6ff',.64);glow(a,22,30,18,'#dff7ff',.44);
        });
        for(let i=0;i<7;i++){
          const f=(t*.48+i/7+x*.003)%1, size=22+66*f;
          c.globalAlpha=.42*Math.sin(Math.PI*f);
          c.drawImage(steam,-size*.5-45*f+6*Math.sin(i*3+t),13-size*.5-f*63,size,size);
        }
      }else if(kind==='hvac'){
        for(const side of [-1,1]){
          c.save();c.translate(side*28.5,-2);c.rotate(t*side*2.7);
          for(let i=0;i<5;i++){
            c.rotate(Math.PI*.4);
            c.beginPath();c.moveTo(7,0);c.quadraticCurveTo(12,-9,23,-6);
            c.lineTo(23,3);c.quadraticCurveTo(14,0,7,3);
            c.fillStyle='#98dafa60';c.fill();
          }
          c.restore();
        }
      }else if(kind==='tape'){
        for(const dx of [-13,13]){
          c.save();c.translate(dx,-3);c.rotate(t*(dx<0?2:2.5));
          c.beginPath();c.arc(0,0,9,0,7);c.fillStyle='#e3c6a1';c.fill();
          for(let i=0;i<3;i++){c.rotate(2.094);rect(c,'#393340',3,-2,4,4);}
          c.restore();
        }
        rect(c,'#ffcb61',-21,10,14+7*Math.sin(t*5),2);
      }else if(kind==='roulette'){
        c.translate(-35,0);c.rotate(-t*1.35);
        rect(c,'#fff3ba',18,-2,4,4);glow(c,20,0,7,'#fff6c8',.65);
      }else if(kind==='djbooth'){
        const width=Math.min(p.w*T,p.h*T*3);
        c.scale(width/144,width/144);
        for(const dx of [-44,44]) {
          c.save();c.translate(dx,0);c.rotate(t*3);rect(c,'#fffbd2',6,-.8,4,1.6);c.restore();
        }
        for(let i=-2;i<=2;i++)rect(c,i%2?'#f677ee':'#67ffff',i*5,9,3,-8-6*Math.sin(t*6+i*4));
      }else if(kind==='hbed'||kind==='optable'){
        if(kind==='optable')c.rotate(Math.PI/2);
        const u=-48+15*((t*.84+x*.01)%1);
        rect(c,'#b4ffe7',u,-15,1.5,7);
        glow(c,u,-11,6,'#4bfeb4',.53);
      }else if(kind==='sculpture'){
        const k=Math.sin(t*.68+x);
        c.scale(1,.34);glow(c,k*12,-32,33,'#ffdea0',.34);
      }else if(kind==='server'){
        for(let i=0;i<8;i++)rect(c,i%3?'#50fff3':'#ffc97b',-15+4*i,-9,2,3+2*Math.sin(t*4+i*x));
      }else if(kind==='cargo'){
        // Corrugated wet steel catches a moving band of crane light.
        if(p.w<p.h)c.rotate(Math.PI/2);
        const w=Math.max(p.w,p.h)*T,h=Math.min(p.w,p.h)*T;
        const u=(w-48)*.5*Math.sin(t*.48+y*.003);
        c.translate(u,0);c.scale(1,h/86);
        glow(c,0,0,41,'#ffa964',.4);
        for(let j=-3;j<=3;j++){
          const dx=Math.round(u/9)*9-u+j*9;
          rect(c,'#ffdcb747',dx,-30,2,60);
        }
      }
      c.restore();
    }
  };
  N.bounce=(c,L,onS)=>{
    const s=L.noir; if(!s?.colors)return;
    rect(c,s.colors[0],0,0,L.pw,L.ph);
    if(s.id==='tower'&&L.idx===0){
      glow(c,22.5*T,14.6*T,240,'#ff7730',.78);
      glow(c,17*T,13*T,178,'#ffa950',.35);
    }
    if(s.id==='hospital'&&L.idx===1) {
      const t=tNow();
      for(const x of [20*T,29*T])if(onS(x,19.9*T,140))
        glow(c,x,19.9*T,138,'#ff2c1a',.43+.18*Math.sin(t*2));
    }
    if(s.id==='club'&&onS(23*T,18*T,420)) {
      // Rotating house rig, clipped to the dance floor, keyed to the existing beat.
      const t=tNow(); c.save();c.beginPath();c.rect(17*T,13*T,12*T,10*T);c.clip();
      for(const l of L.lights)if(l.beat&&l.on&&l.y<24*T&&l.x<30*T&&l.y>11*T){
        c.save();c.translate(l.x,l.y);c.rotate(Math.atan2(18*T-l.y,23*T-l.x)+Math.sin(t*1.38+l.beat)*.64);
        const g=c.createLinearGradient(0,0,504,0);
        g.addColorStop(0,HP.hexA(l.color,.33));g.addColorStop(1,HP.hexA(l.color,0));
        c.beginPath();c.moveTo(0,0);c.lineTo(504,-65);c.lineTo(504,65);c.closePath();c.fillStyle=g;c.fill(); c.restore();
      }
      c.restore();
    }
    for(const p of s.glass)if(onS(p.x,p.y,105))glow(c,p.x,p.y,104,'#71b9ff',.32);
    for(const l of s.lamps)if(l.on&&onS(l.x,l.y,110))glow(c,l.x,l.y,110,s.id==='casino'?'#ffbf70':'#bdffef',.18);
  };
  function fire(c,t){
    glow(c,0,0,60,'#ff480e',.55+Math.sin(5*t)*.06);
    for(let i=0;i<15;i++) {
      const x=i*2.4-17;
      const h=7+Math.round(3*Math.sin(i*8+t*6)+4*Math.sin(i*2+t*9));
      rect(c,'#9a2f0a',x,9-h,3,h);
      rect(c,'#fc961b',x,8-h*.6,2,h*.6);
      rect(c,'#ffce60',x,8-h*.21,3,h*.21);
      if(i%2)rect(c,'#ff9131',x,-((t*18+7*i)%17),1,1);
    }
  }
  let chandelier;
  function crystal(c){
    c.translate(32,32);
    for(const r of [9,20,25]) {
      c.strokeStyle='#55271b'; c.lineWidth=4;c.beginPath();c.arc(0,0,r,0,7);c.stroke();
      c.strokeStyle='#e7b03f'; c.lineWidth=1.5; c.stroke();
    }
    for(let n=0;n<12;n++){
      c.rotate(Math.PI/6);line(c,'#7b4416',2,0,7,4,16,0,26);
      for(let i=0;i<4;i++)rect(c,'#e3b879',-2,11+i*4,3,2);
      rect(c,'#fff4bf',-2,24,4,4);
    }
  }
  N.rims=(c,L,onS,cx,cy,top)=>{
    const s=L.noir;if(!s?.colors)return;
    const t=tNow(), rich=HP.render.quality;
    if(s.id==='tower'&&L.idx===0&&onS(22.5*T,14.5*T,60)&&L.seen[14*L.w+22]){
      c.save();c.translate(cx+(22.5*T-cx)*top,cy+(14.5*T-cy)*top);
      c.scale(top,top);fire(c,t);c.restore();
    }
    for(const a of s.glass) {
      if(!onS(a.x,a.y,60)||!L.seen[a.tile])continue;
      const nx=(a.x-cx)*(top-1),ny=(a.y-cy)*(top-1);
      c.save();c.translate(a.x,a.y);c.rotate(a.angle);
      const dx=nx*Math.cos(a.angle)+ny*Math.sin(a.angle),dy=ny*Math.cos(a.angle)-nx*Math.sin(a.angle);
      if(s.id==='tower'&&L.idx===0&&rich&&a.y>=26*T&&a.angle===0){
        // Pleats flex along the sill, clear of the playable floor.
        c.save();c.globalCompositeOperation='source-over';
        for(let i=0;i<6;i++){
          const v=Math.round(2.6*Math.sin(t*1.36+a.x*.12+i*.43));
          rect(c,i%2?'#203856bb':'#7194adee',-23+i*3,-10+v,3,14-v);
          rect(c,'#9dbea8aa',-23+i*3,-10+v,3,1);
        }
        c.restore();
      }
      line(c,'#6cb0ecab',1,-24,0,-24*top+dx,dy,24*top+dx,dy);
      if(Math.abs(dy)>2){
        c.transform(1,0,dx/dy,1,0,0);
        rect(c,'#1e559454',-23,0,46,dy);
        if(rich)for(let j=0;j<5;j++){
          const f=(a.tile*.09+j*.113+t*(j%2?.26:.32))%1;
          rect(c,'#68bbef78',-19+(j*13)%40,dy*f,1,dy*.11);
        }
      }
      c.restore();
    }
    for(const l of s.lamps){
      if(!l.on||!onS(l.x,l.y,80)||!L.seen[Math.floor(l.y/T)*L.w+Math.floor(l.x/T)])continue;
      // A ceiling fixture should never paint over an actor crossing underneath.
      const player=HP.game.player;
      const overlaps=a=>Math.abs(l.x-a.x)<40&&Math.abs(l.y-a.y)<(s.id==='casino'?41:21);
      if(overlaps(player)||HP.game.enemies.some(e=>e.level===L.idx&&e.shownA>0&&overlaps(e)))continue;
      if(s.id==='casino'){
        chandelier||=layer(64,64,crystal);
        c.save();c.translate(l.x,l.y);
        glow(c,0,0,62,'#ffad46',.12);
        c.globalCompositeOperation='source-over';
        c.globalAlpha=.89;c.drawImage(chandelier,-32,-32);
        c.globalCompositeOperation='lighter';
        c.rotate(t*.64);glow(c,25,0,10,'#fffad6',.72);c.restore();
      }else {
        c.save(); c.translate(l.x,l.y); c.scale(1,.35);
        glow(c,0,0,58,'#91f2ed',.27);
        c.globalCompositeOperation='source-over';
        rect(c,'#26414e',-25,-10,50,20);rect(c,'#efffff',-22,-7,44,5);rect(c,'#efffff',-22,2,44,5);
        c.restore();
      }
    }
  };
})();
