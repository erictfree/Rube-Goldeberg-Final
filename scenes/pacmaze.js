/* PACMAZE — John Smith — "An Unexpected Quarter"
 * One orange ball bounces through a pellet-filled arcade maze with four patrolling ghosts and an always-open exit.
 */
{
  const L={
    blocks:[[225,190,190,28],[465,190,130,28],[815,190,130,28],[1035,190,110,28],[640,88,28,50],
      [320,300,28,80],[960,300,28,80],[200,360,100,28],[1050,360,100,28],[470,340,130,28],[810,340,130,28],
      [540,365,24,90],[740,365,24,90],[640,410,220,28],[240,515,210,28],[470,530,28,120],[810,530,28,120],
      [1040,515,130,28],[640,560,160,28],[220,625,150,24],[1030,625,150,24]],
    bounds:[[70,70,1160,70],[70,145,70,680],[70,70,70,90],[1160,70,1160,570],[70,680,1210,680],[1160,570,1210,570]],
    ghosts:[
      {color:'#ff4b61',speed:170,path:[[110,115],[365,115],[365,590],[110,590]]},
      {color:'#ffaad4',speed:160,path:[[915,115],[1130,115],[1130,590],[915,590]]},
      {color:'#56e5ee',speed:200,path:[[365,260],[895,260],[895,455],[365,455]]},
      {color:'#ffb65b',speed:145,path:[[590,365],[690,365],[690,285],[590,285]]},
    ],
    pacPath:[[110,115],[600,115],[600,245],[680,245],[680,115],[1130,115],[1130,655],[110,655]],
  };
  function onPath(path,distance){
    const lengths=path.map((p,i)=>Math.hypot(path[(i+1)%path.length][0]-p[0],path[(i+1)%path.length][1]-p[1]));
    const total=lengths.reduce((a,b)=>a+b,0);let d=((distance%total)+total)%total;
    for(let i=0;i<path.length;i++){
      if(d<=lengths[i]){const a=path[i],b=path[(i+1)%path.length],t=d/lengths[i];return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,angle:Math.atan2(b[1]-a[1],b[0]-a[0])};}
      d-=lengths[i];
    }
  }
  registerScene({
    name:'pacmaze',seed:23,voice:'pluck',pipe:{line:'#344bff',weight:3},
    build(M){
      M.engine.gravity.y=0;
      this.blocks=L.blocks.map(([x,y,w,h])=>{const b=M.add(Bodies.rectangle(x,y,w,h,{isStatic:true,label:'maze',chamfer:{radius:10}}));b.box={x,y,w,h};b.restitution=1;return b;});
      this.bounds=L.bounds.map(r=>{const b=M.wall(...r,{label:'maze'});b.restitution=1;return b;});
      this.ghosts=L.ghosts.map(g=>{
        const offset=random(0,1600),p=onPath(g.path,offset);
        const body=M.add(Bodies.circle(p.x,p.y,19,{isStatic:true,label:'ghost',collisionFilter:M.ballOnly}));body.restitution=1;
        return {...g,offset,body,angle:p.angle};
      });
      this.pac={path:L.pacPath,speed:155,offset:random(0,3600)};
      const p=onPath(this.pac.path,this.pac.offset);
      this.pac.body=M.add(Bodies.circle(p.x,p.y,15,{isStatic:true,label:'pac',collisionFilter:M.ballOnly}));this.pac.body.restitution=1;
      this.substep=0;this.hits=0;this.ghostHits=0;this.latch=null;
      this.powerUntil=-1;this.score=0;this.pacScore=0;this.lastChomp=-100;
      this.pellets=[];
      const powers=[[110,115],[1130,115],[110,655],[1130,655]];
      for(let y=115;y<=655;y+=45)for(let x=110;x<=1130;x+=40){
        const blocked=L.blocks.some(([bx,by,w,h])=>Math.abs(x-bx)<w/2+17&&Math.abs(y-by)<h/2+17);
        if(!blocked&&!powers.some(([px,py])=>Math.hypot(x-px,y-py)<24))this.pellets.push({x,y,alive:true,power:false});
      }
      for(const [x,y] of powers)this.pellets.push({x,y,alive:true,power:true});
      this.backdrop=createGraphics(SPEC.W,SPEC.H);this.paintMaze(this.backdrop);
      this.physicsHook=()=>{
        const t=(M.frame+(this.substep++%SPEC.STEPS_PER_FRAME)/SPEC.STEPS_PER_FRAME)/SPEC.FPS;
        for(const actor of [...this.ghosts,this.pac]){
          const pos=onPath(actor.path,actor.offset+t*actor.speed);
          Body.setPosition(actor.body,{x:pos.x,y:pos.y},true);actor.angle=pos.angle;
        }
        if(!this.latch&&M.ball.position.x>122){this.latch=M.wall(70,90,70,145,{label:'maze'});this.latch.restitution=1;}
      };
      Events.on(M.engine,'beforeUpdate',this.physicsHook);
    },
    cleanup(M){if(this.physicsHook)Events.off(M.engine,'beforeUpdate',this.physicsHook);if(this.backdrop)this.backdrop.remove();this.backdrop=null;},
    hit(M,h){
      this.hits++;
      if(h.label==='ghost'){this.ghostHits++;h.body.hitFrame=M.frame;}
      M.note(h.label==='ghost'?48:72,constrain(h.speed/24,0.08,0.3),'pluck');
    },
    paintMaze(g){
      g.background('#020207');g.strokeCap(ROUND);g.strokeJoin(ROUND);
      const ctx=g.drawingContext;
      ctx.shadowBlur=8;ctx.shadowColor='#223dff';
      g.noFill();g.stroke('#1721a0');g.strokeWeight(7);
      for(const b of this.bounds)g.line(b.seg.x1,b.seg.y1,b.seg.x2,b.seg.y2);
      for(const b of this.blocks){const a=b.box;g.rect(a.x-a.w/2,a.y-a.h/2,a.w,a.h,10);}
      ctx.shadowBlur=0;
      g.stroke('#354cff');g.strokeWeight(2.5);
      for(const b of this.bounds)g.line(b.seg.x1,b.seg.y1,b.seg.x2,b.seg.y2);
      for(const b of this.blocks){const a=b.box;g.fill('#020207');g.rect(a.x-a.w/2,a.y-a.h/2,a.w,a.h,10);}
      // The central open enclosure evokes the arcade ghost house.
      g.stroke('#eaa4ce');g.strokeWeight(3);g.line(606,313,674,313);
      g.noStroke();g.fill('#f4e7cd');g.textFont('monospace');g.textAlign(LEFT,CENTER);g.textSize(12);g.text('1UP',83,17);
      g.textAlign(CENTER,CENTER);g.fill('#ffdf38');g.textStyle(BOLD);g.textSize(23);g.text('PAC-MAN',620,24);
      g.textStyle(NORMAL);g.textSize(9);g.fill('#8484bd');g.text('JOHN SMITH  /  AN UNEXPECTED QUARTER',620,49);
      g.textAlign(RIGHT,CENTER);g.fill('#ffab77');g.textSize(12);g.text('VISITOR',1147,17);
      g.textAlign(CENTER,CENTER);g.textSize(9);g.fill('#d5d5eb');g.text('EXIT',1183,609);
      g.stroke('#ffdf38');g.strokeWeight(2);g.line(1171,632,1197,632);g.line(1189,625,1197,632);g.line(1189,639,1197,632);
    },
    drawGhost(actor,M){
      const p=actor.body.position,frightened=M.frame<this.powerUntil;
      const hit=actor.body.hitFrame!==undefined&&M.frame-actor.body.hitFrame<4;
      push();translate(p.x,p.y);noStroke();fill(hit?'#ffffff':frightened?'#283dde':actor.color);
      beginShape();vertex(-19,16);vertex(-19,-2);bezierVertex(-19,-26,19,-26,19,-2);vertex(19,16);
      for(let i=0;i<6;i++)vertex(13-i*6.4,(i+(Math.floor(M.frame/5)%2))%2?10:16);endShape(CLOSE);
      if(frightened){
        fill('#ffebd2');rect(-9,-5,4,4);rect(5,-5,4,4);noFill();stroke('#ffebd2');strokeWeight(2);beginShape();
        for(let i=0;i<7;i++)vertex(-12+i*4,6+(i%2?3:0));endShape();
      }else{
        fill('#fffdf2');ellipse(-7,-3,11,14);ellipse(7,-3,11,14);
        fill('#2430af');const dx=Math.cos(actor.angle)*2.7,dy=Math.sin(actor.angle)*2.7;ellipse(-7+dx,-3+dy,5,7);ellipse(7+dx,-3+dy,5,7);
      }
      pop();
    },
    draw(M){
      image(this.backdrop,0,0);
      if(this.latch){stroke('#354cff');strokeWeight(2.5);line(70,90,70,145);}
      // Pellets affect score and appearance only. No pellet, power-up, or score
      // changes the orange ball's velocity, gravity, or collision materials.
      noStroke();
      for(const pellet of this.pellets){
        if(!pellet.alive)continue;
        const orange=M.state==='run'&&Math.hypot(M.x-pellet.x,M.y-pellet.y)<21;
        const pac=Math.hypot(this.pac.body.position.x-pellet.x,this.pac.body.position.y-pellet.y)<18;
        if(orange||pac){
          pellet.alive=false;
          if(orange)this.score+=pellet.power?50:10;else this.pacScore+=pellet.power?50:10;
          if(pellet.power)this.powerUntil=M.frame+90;
          if(M.frame-this.lastChomp>4){M.note(pellet.power?84:79,0.12,'pluck');this.lastChomp=M.frame;}
          continue;
        }
        if(pellet.power){fill('#ffe5be');circle(pellet.x,pellet.y,Math.floor(M.frame/8)%2?11:8);}
        else{fill('#e4c7ad');circle(pellet.x,pellet.y,3.6);}
      }
      for(const ghost of this.ghosts)this.drawGhost(ghost,M);
      const pos=this.pac.body.position,mouth=0.18+Math.abs(Math.sin(M.frame*0.28))*0.48;
      push();translate(pos.x,pos.y);rotate(this.pac.angle);noStroke();fill('#ffdf38');arc(0,0,30,30,mouth,TWO_PI-mouth,PIE);pop();
      // The orange visitor is drawn unchanged by the class template, over the maze.
      noStroke();textFont('monospace');textSize(20);fill('#f4e7cd');textAlign(LEFT,CENTER);text(String(this.pacScore).padStart(6,'0'),83,42);
      textAlign(RIGHT,CENTER);fill('#ffb28a');text(String(this.score).padStart(6,'0'),1147,42);
      if(M.state!=='run'){
        fill('#020207');rect(540,448,202,38,4);fill('#ffdf38');textAlign(CENTER,CENTER);textSize(19);text('MAZE CLEARED!',641,467);
      }
    },
  });
}
