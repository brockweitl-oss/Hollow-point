// Exercise the production actors inside a small, controlled wall-and-door fixture.
module.exports = async page => {
  const checked = await page.evaluate(async () => {
    const G = HP.game, input = HP.input, T = HP.T;
    for (const sprite of ['hero','guard','officer','heavy']) HP.anim.preload(sprite);
    for (let i=0; HP.anim.pending && i<300; i++) await new Promise(resolve=>setTimeout(resolve,35));
    G.start(HP.missions.gala);
    const p = G.player, room = new HP.Level(['########', '#......#', '#......#', '#...D..#', '#......#', '########'], 0);
    G.levels[0] = room; p.level = 0;
    const check = (ok, name) => { if (!ok) throw Error(name); };
    for (let sector=0; sector<8; sector++) {
      const angle = sector * Math.PI/4;
      check(HP.anim.facing(angle + .41, sector) === sector, 'facing jitter ' + sector);
      check(HP.anim.facing(angle + .52, sector) === (sector+1)%8, 'facing did not turn ' + sector);
    }
    const sheet = document.createElement('canvas'); sheet.width = 8*120; sheet.height = 9*106;
    const canvas = sheet.getContext('2d');
    let row=0;
    for (const place of ['open','wall','corner']) for (const type of ['guard', 'officer', 'heavy']) {
      for (let sector=0; sector<8; sector++) {
        const a = sector * Math.PI/4, front = type === 'heavy';
        const e = new HP.Enemy(type, 0, 3*T, 2*T, null, {});
        if (place!=='open') e.x=T+e.r+1;
        if (place==='corner') e.y=T+e.r+1;
        e.ang = a; e.shownA=1;
        p.x=Math.max(T+p.r,e.x-Math.cos(a)*30); p.y=Math.max(T+p.r,e.y-Math.sin(a)*30);
        p.startTakedown(e, !front);
        for (let n=0; n<=10; n++) {
          p.st=p.tdD * n / 11; p.s_takedown(.016,.016,room);
          check(room.walkable(Math.floor(p.x/T),Math.floor(p.y/T)), 'pair hero '+type);
          check(room.walkable(Math.floor(e.x/T),Math.floor(e.y/T)), 'pair enemy '+type);
          for(const actor of [p,e]) check(actor.x-actor.r>=T-.01 && actor.y-actor.r>=T-.01, 'radius in wall '+place+' '+type+' '+sector);
          if(n===4) {
            const x=sector*120, y=row*106;
            canvas.save(); canvas.beginPath(); canvas.rect(x,y,120,106); canvas.clip();
            canvas.fillStyle='#555044';canvas.fillRect(x,y,120,106);
            canvas.translate(x+60-e.x,y+45-e.y);
            canvas.fillStyle='#292c32';canvas.fillRect(T-48,0,48,300);canvas.fillRect(0,T-48,360,48);
            if(p.y<e.y){p.draw(canvas);e.draw(canvas);}else{e.draw(canvas);p.draw(canvas);}
            canvas.restore();canvas.fillStyle='#fff';canvas.font='11px sans-serif';
            canvas.fillText(place+' '+type+' '+sector,x+2,y+102);
          }
        }
      }
      row++;
    }
    // The shove on a finisher must not push a heavy into the closed door.
    const heavy = new HP.Enemy('heavy',0,4*T-17,3.5*T,null,{});
    p.x=heavy.x-35;p.y=heavy.y;p.startTakedown(heavy,false);p.st=.33*p.tdD;
    p.s_takedown(.016,.016,room);
    check(heavy.x+heavy.r<=4*T,'crossed a shut door');
    const guard = new HP.Enemy('guard',0,T+14,2*T,null,{});guard.ang=0;
    p.x=guard.x+4;p.y=guard.y+30;p.startTakedown(guard,true,'choke');
    p.st=p.tdD*.4;p.s_takedown(.016,.016,room);
    check(p.x-p.r>=T-.01,'backed through the corner');

    p.state='normal';p.victim=null;p.x=3*T;p.y=2*T;
    const east={x:p.x+20,y:p.y,level:0}, west={x:p.x-20,y:p.y,level:0};
    G.panels=[east,west];G.power.gen=null;p.ang=0;p.context();
    check(p.ctx.pn===east,'ACT facing');
    p.ang=Math.PI/2+.1;p.context();
    check(p.ctx.pn===east,'ACT jitter');
    p.ang=Math.PI;p.context();
    check(p.ctx.pn===west,'ACT deliberate turn');
    const obj = {kind:'pickup',id:'test',x:p.x,y:p.y,level:0,verb:'READ'};
    const getObjective=G.objective;G.objective=()=>obj;p.context();
    check(p.ctx.o===obj,'objective lost priority');G.objective=getObjective;

    G.enemies=[];p.cover=null;p.x=2*T;p.y=2*T;p.ang=0;input.mode='twin';
    input.mouse.used=false;input.held.fire=0;p.w.ammo=p.w.mag;
    Object.assign(input.aim,{x:0,y:1,mag:.45,active:true}); const ammo=p.w.ammo;
    p.aimAndFire(.1,.1,room);check(p.w.ammo===ammo,'aim-only input fired');
    input.aim.active=false;p.moveAng=-Math.PI/2;p.aimAndFire(.1,.1,room);
    check(Math.abs(HP.angDiff(p.ang,Math.PI/2))<.01,'aim lost while repositioning');
    p.fireCd=0;p.reloadT=0;Object.assign(input.aim,{x:0,y:1,mag:.9,active:true});
    p.aimAndFire(.1,.1,room);check(p.w.ammo===ammo,'full aim input fired');
    input.held.fire=1;p.aimAndFire(.1,.1,room);check(p.w.ammo===ammo-1,'manual FIRE failed');
    input.held.fire=0;
    input.aim.active=false; input.mode='hold';
    p.state='roll';p.st=.2;p.focus=0;p.rollDir=0;p.x=3*T;p.y=3.5*T;input.held.roll=1;
    p.s_roll(.016,.016,room);check(p.state==='dive' && p.diveLand.x+p.r<=4*T,'dive preview crosses door');
    input.held.roll=0;
    for(let i=1;i<=62;i++){p.st=i/100;p.s_dive(.01,.01,room);}
    check(HP.dist(p.x,p.y,p.diveLand.x,p.diveLand.y)<1 && p.state==='normal','dive does not land on cue');

    p.state='normal';p.cover=null;p.x=T+p.r;p.y=2*T;p.stance='stand';p.vx=p.vy=0;
    Object.assign(input.move,{x:-.4,y:0,mag:.4});const phase=p.an.gait || 0;
    for(let i=0;i<10;i++)p.s_normal(.016,.016,room);
    check(p.an.groundSpeed<.1 && (p.an.gait||0)===phase,'feet cycle against solid wall');
    Object.assign(input.move,{x:0,y:0,mag:0});
    HP.go('title');G.start(HP.missions.gala);HP.ui.show('play');
    return sheet.toDataURL('image/png').split(',')[1];
  });
  const path = require('node:path'), fs=require('node:fs');
  const out=process.env.HP_TEST_OUTPUT || path.join(require('node:os').tmpdir(),'hollow-point-playtests');
  fs.mkdirSync(out,{recursive:true}); fs.writeFileSync(path.join(out,'motion-contact.png'),Buffer.from(checked,'base64'));
  const spots = await page.evaluate(() => {
    HP.render.resize();
    const p=HP.game.player;
    HP.game.panels=[{x:p.x + 16, y:p.y, level:p.level}];
    p.context();
    return ['action','melee'].map(id => {const b=HP.input.buttons.find(q=>q.id===id);return {x:b.x,y:b.y,id:1};});
  });
  const client=await page.createCDPSession();
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[spots[0]]});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[spots[1]]});
  const held=await page.evaluate(()=>[HP.input.held.action,HP.input.held.melee]);
  if(!held[0] || held[1])throw Error('finger slipped from ACT onto MELEE ' + JSON.stringify(held));
  await client.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  if(await page.evaluate(()=>HP.input.held.action))throw Error('cancelled contact still held');
  // A right-stick drag can acquire and keep a heading with the trigger released.
  const setup=await page.evaluate(()=>{
    HP.input.mode='twin';HP.render.resize();const p=HP.game.player;
    p.w.ammo=p.w.mag;p.fireCd=0;p.reloadT=0;p.shotLight=null;
    const fire=HP.input.buttons.find(b=>b.id==='fire');
    return {stick:{x:innerWidth*.57,y:innerHeight*.56,id:1},fire:{x:fire.x,y:fire.y,id:2},ammo:p.w.ammo};
  });
  const send=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const step=()=>page.evaluate(()=>{
    const p=HP.game.player;p.aimAndFire(.1,.1,HP.game.levels[p.level]);
    return {ammo:p.w.ammo,aim:HP.input.aim.active,held:!!HP.input.held.fire,heading:p.manualHeading};
  });
  await send('touchStart',[setup.stick]);
  await send('touchMove',[{...setup.stick,x:setup.stick.x+75}]);
  const aiming=await step();if(!aiming.aim || aiming.held || aiming.ammo!==setup.ammo)throw Error('free aim fired or failed to acquire a heading');
  await send('touchEnd',[]);const released=await step();
  if(Math.abs(released.heading-aiming.heading)>.01)throw Error('right thumb lost its heading on release');
  await send('touchStart',[setup.fire]);await send('touchMove',[{...setup.fire,y:setup.fire.y-65}]);
  const fired=await step();if(!fired.aim || !fired.held || fired.ammo!==setup.ammo-1)throw Error('dragging FIRE did not aim and fire');
  await send('touchEnd',[]);if((await step()).held)throw Error('trigger stuck on release');
  await client.detach();
  console.log('72 paired sequences, eight facing boundaries, wall and door collision, ACT priority, manual fire, dive landing, planted feet, thumb ownership and cancellation');
};
