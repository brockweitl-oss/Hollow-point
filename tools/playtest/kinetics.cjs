// Verify only presentation state changes while the real actor and atlas stack draw.
module.exports = async page => {
  const image = await page.evaluate(async () => {
    const G = HP.game, R = HP.render, T = HP.T;
    G.start(HP.missions.docks);
    const p = G.player, L = G.levels[0];
    HP.anim.preload('hero'); HP.anim.preload('guard');
    for (let n=0; HP.anim.pending && n<400; n++) await new Promise(done=>setTimeout(done,20));
    const check=(ok,name)=>{if(!ok)throw Error(name);};
    const sheet = document.createElement('canvas');
    sheet.width=960; sheet.height=300;
    const c=sheet.getContext('2d');
    const values=()=>JSON.stringify([p.x,p.y,p.ang,p.vx,p.vy,p.stance,p.state,p.an.gait,p.hp]);
    const sample=()=>{
      const before=values();
      R.stepMotion(p,L);
      check(values()===before,'animation changed actor simulation');
      const pose=JSON.stringify(p.an.balance);
      R.stepMotion(p,L);
      check(pose===JSON.stringify(p.an.balance),'duplicate render advanced motion');
    };
    const draw=(actor,x,y,label)=>{
      c.save(); c.translate(x*160,y*150);
      c.beginPath();c.rect(0,0,160,150);c.clip();
      c.fillStyle='#435464';c.fillRect(0,0,160,150);
      c.fillStyle='#efdfca';c.font='13px system-ui';c.fillText(label,8,141);
      c.fillStyle='#192836';c.fillRect(80,0,1,128);c.fillRect(0,64,160,1);
      c.translate(80,64);c.scale(2.3,2.3);c.translate(-actor.x,-actor.y);
      actor.draw(c);c.restore();
    };
    p.x=4.5*T; p.y=33.5*T; p.ang=0; p.an.gait=0;
    sample();
    for (let n=0;n<10;n++) { G.time+=1/60; sample(); }
    draw(p,0,0,'rest');
    const breath=p.an.balance.dy;
    for (let n=0;n<45;n++) { G.time+=1/60; sample(); }
    check(Math.abs(p.an.balance.dy-breath)>.02,'no breathing');
    p.ang=.32;G.time+=1/60;sample();
    check(Math.abs(p.an.balance.feet)<.001,'glance dragged feet');
    p.ang=1.6;G.time+=1/60;sample();draw(p,1,0,'pivot');
    check(p.an.balance.feet>0 && p.an.balance.feet<1.6,'pivot snap');
    p.moveAng=p.ang=0; p.an.groundSpeed=240; p.an.runGait=p.sprinting=true;
    for(let n=0;n<30;n++){
      p.x+=4;p.an.gait=(p.an.gait+4/105)%1; G.time+=1/60;sample();
      if (n===8 || n===26) draw(p,n===8?2:3,0,'stride '+n);
    }
    check(L.soleMarks?.length===2,'wet foot contacts');
    check(Math.abs(L.soleMarks[0].y-L.soleMarks[1].y)>8,'foot side did not alternate');
    const marks=L.soleMarks.length;
    p.moveAng=p.ang=Math.PI/2;p.y+=4;G.time+=1/60;sample();
    check(p.an.balance.yaw>.04,'corner missing turn response');
    draw(p,4,0,'cut');
    p.an.groundSpeed=0;p.an.runGait=p.sprinting=false;
    G.time+=1/60;sample();
    check(p.an.balance.dx>.5,'braking lost momentum');
    draw(p,5,0,'brake');
    for(let n=0;n<30;n++){G.time+=1/60;sample();}
    check(Math.abs(p.an.balance.dx)<.03,'body did not settle');
    check(L.soleMarks.length===marks,'prints repeated while still');
    p.x+=5*T;G.time+=1/60;sample();
    check(!p.an.balance.dx && !p.an.balance.dy,'stale pose on relocation');
    p.state='vault';G.time+=1/60;sample();
    check(!p.an.balance,'pose should defer to traversal clip');
    p.state='normal';
    const e=new HP.Enemy('guard',0,5*T,33*T,null,{});
    e.shownA=1;e.ang=0;e.an.travelAngle=0;e.state='patrol';
    const drawClip = HP.anim.draw;
    let torso,legs;
    HP.anim.draw=function(c,ch,key,f,a,x,y,o){
      if(ch==='guard' && !o?.shadowOnly) {
        if(key.startsWith('u_')) torso={key,f};
        if(key.startsWith('l_')) legs={key,f};
      }
      return drawClip.apply(this,arguments);
    };
    try {
      for(let n=0;n<6;n++){
        e.an.gait=n/6;e.an.travelSpeed=n<3?80:170;
        e.x+=e.an.travelSpeed/60; G.time+=1/60;R.stepMotion(e,L);
        draw(e,n,1,(n<3?'walk ':'run ')+n);
        check(torso?.key===(n<3?'u_stride':'u_sprint'),'missing torso clip '+torso?.key);
        check(legs?.f===torso.f,'torso out of phase with legs');
      }
    } finally { HP.anim.draw=drawClip; }
    return sheet.toDataURL('image/png').split(',')[1];
  });
  const path=require('node:path'),fs=require('node:fs');
  const out=process.env.HP_TEST_OUTPUT || path.join(require('node:os').tmpdir(),'hollow-point-playtests');
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'kinetics.png'),Buffer.from(image,'base64'));
  console.log('Pivot, breathing, brake, corner, wet soles, relocation, duplicate render, guard gait sync and simulation isolation passed');
};
