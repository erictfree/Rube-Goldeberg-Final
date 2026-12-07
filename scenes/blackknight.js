/* BLACKKNIGHT — John Smith — "The Black Knight's Challenge"
 * A direct-drop pinball keep uses sensor-fired solenoid flippers and a short-stroke piston that launches the ball into free flight.
 */
{
  // Geometry and physical actuator settings. No whole-scene timers or ball velocity overrides.
  const L={
    gravity:0.65, // gravity projected down an inclined playfield; never a force on a scripted path
    walls:[[65,185,65,470],[65,88,1100,88],[1100,88,1100,470],[65,470,430,535],[1100,470,820,535]],
    chute:[[500,640,1190,700],[490,590,490,640]],
    bumpers:[[220,260,38],[450,220,36],[700,240,38],[930,280,36],[390,400,32],[740,390,34]],
    flippers:[[470,545,580,580],[780,545,670,580]],
    rubber:0.9, railRubber:0.9, flipperDensity:0.006, motor:0.00016, returnSpring:0.00004, motorDamping:0.0015, strokeMs:95,
  };
  const C={gold:'#cba65d',light:'#ffdf93',steel:'#9cabb8',red:'#b33146',ink:'#10131d',blue:'#75cddd'};
  registerScene({
    name:'blackknight',seed:23,voice:'bell',physicalExit:true,
    pipe:{line:C.steel,weight:4},ball:{outline:'#322024',rim:'#fff0b0'},
    preload(){this.art=loadImage('assets/blackknight/playfield.png');},
    build(M){
      M.engine.gravity.y=L.gravity;
      this.walls=L.walls.map(r=>M.wall(...r,{label:'rail'}));
      this.walls.forEach(b=>b.restitution=L.railRubber);
      this.chute=L.chute.map(r=>M.wall(...r,{label:'return'}));
      this.bumpers=L.bumpers.map(([x,y,r],i)=>{
        const b=M.add(Bodies.circle(x,y,r,{isStatic:true,label:'bumper'}));
        // Purely passive rubber: restitution stays below one for the entire run.
        // Matter resets static restitution on construction; set the material afterward.
        b.restitution=L.rubber;b.target=i;return b;
      });
      // Real hinged flippers: short proximity-triggered coil pulses apply torque.
      // Return springs remain active between approaches; there is no scene clock trigger.
      this.flippers=L.flippers.map(([px,py,tx,ty])=>{
        const x=(px+tx)/2,y=(py+ty)/2,len=Math.hypot(tx-px,ty-py);
        const body=M.add(Bodies.rectangle(x,y,len,14,{
          angle:Math.atan2(ty-py,tx-px),density:L.flipperDensity,
          frictionAir:0.008,collisionFilter:M.ballOnly,label:'flipper',
        }));
        M.pin(body,px,py);
        body.restAngle=body.angle;
        body.strikeAngle=body.angle+(tx>px?-0.8:0.8);
        body.stroke=0;body.ready=true;body.fires=0;body.pivot={x:px,y:py};
        body.displayLength=len;return body;
      });
      // Right exit is an actual bounded piston and a stationary 45-degree elbow.
      this.exitWalls=[M.wall(1210,570,1210,646,{label:'exit guide'}),M.wall(1262,146,1262,740,{label:'exit guide'}),
        M.wall(1210,94,1320,94,{label:'exit guide'}),
        M.wall(1215,115,1242,88,{label:'exit elbow'}),
        M.wall(1190,700,1212,700,{label:'return'})];
      this.exitWalls[3].restitution=0.85;
      this.piston=M.add(Bodies.rectangle(1236,686,40,12,{
        density:0.05,frictionAir:0.005,collisionFilter:{category:0x0004,mask:0x0002|0x0008,group:0},label:'piston',
      }));
      Body.setInertia(this.piston,Infinity);
      // Guide stops collide with the piston category only, bounding its 28px stroke.
      for(const [x,y,w,h] of [[1236,640,80,62],[1236,724,80,20]])
        M.add(Bodies.rectangle(x,y,w,h,{isStatic:true,label:'piston stop',
          collisionFilter:{category:0x0008,mask:0x0004,group:0}}));
      M.add(Constraint.create({pointA:{x:1236,y:686},bodyB:this.piston,
        length:0,stiffness:0.0005,damping:0.04}));
      this.piston.fired=false;this.piston.running=false;this.piston.taps=0;
      this.physicsHook=e=>this.stepActuators(M,e.delta);
      Events.on(M.engine,'beforeUpdate',this.physicsHook);
      this.count=0;this.contacts=0;this.flipperHits=0;this.score=0;this.drained=-1;
      this.flashes=new Map();this.impacts=[];this.lit=new Set();
      this.backdrop=createGraphics(SPEC.W,SPEC.H);this.paintTable(this.backdrop);
    },
    cleanup(M){if(this.physicsHook)Events.off(M.engine,'beforeUpdate',this.physicsHook);if(this.backdrop)this.backdrop.remove();this.backdrop=null;},
    hit(M,h){
      const power=constrain(h.speed/12,0.15,1);
      this.contacts++;
      this.flashes.set(h.body.id,M.frame);
      this.impacts.push({x:h.x,y:h.y,born:M.frame,power});
      if(h.label==='piston'&&!this.piston.fired){this.piston.running=true;this.piston.fired=true;this.piston.taps++;M.note(43,0.5,'thunk');}
      if(h.label==='bumper'){
        this.count++;this.score+=1000+250*h.body.target;this.lit.add(h.body.target);
        M.note([60,67,72,64,76,79,55][h.body.target],0.3+0.25*power,'bell');
      }else if(h.label==='flipper'){this.flipperHits++;M.note(43,0.35,'thunk');}
      else M.note(h.label==='return'?48:36,0.12+power*0.16,'thunk');
    },
    stepActuators(M,dt){
      if(M.state!=='run')return;
      const ball=M.ball.position,velocity=Body.getVelocity(M.ball);
      for(const f of this.flippers){
        const d=Math.hypot(ball.x-f.position.x,ball.y-f.position.y);
        if(d>145)f.ready=true;
        if(f.ready&&d<100&&ball.y<f.position.y+10&&ball.y>f.position.y-85&&velocity.y>0.5){
          f.stroke=L.strokeMs;f.ready=false;f.fires++;
        }
        const active=f.stroke>0,target=active?f.strikeAngle:f.restAngle;
        const stiffness=active?L.motor:L.returnSpring;
        f.torque+=f.inertia*((target-f.angle)*stiffness-f.angularVelocity*L.motorDamping);
        f.stroke=Math.max(0,f.stroke-dt);
      }
      // The coil acts on the piston only. It releases after a 28px stroke;
      // the piston spring returns while the ball continues free flight.
      if(this.piston.running){
        if(this.piston.position.y>678)Body.applyForce(this.piston,this.piston.position,{x:0,y:-1.8});
        else this.piston.running=false;
      }
    },
    paintTable(g){
      g.background('#080a10');
      // Rich painted art is printed beneath the lacquer; every physical object is drawn on top.
      g.fill('#28171e');g.stroke('#7a5844');g.strokeWeight(4);g.rect(43,76,1075,540,25);
      g.fill('#0e111a');g.stroke('#c4a266');g.strokeWeight(2);g.rect(56,85,1050,520,18);
      g.image(this.art,70,100,1020,487);
      g.noStroke();g.fill(6,9,17,48);g.rect(70,100,1020,487);
      // Glass catches a restrained reflection, keeping the artwork readable.
      g.fill(207,225,238,6);g.quad(140,102,370,102,1000,587,815,587);
      // Solid wood side rails and chrome wireform mounting posts.
      for(let y=92;y<601;y+=5){g.stroke(114,75,54,60);g.strokeWeight(1);g.line(47,y,53,y+2);g.line(1110,y,1114,y+2);}
      g.noFill();g.stroke('#4e272c');g.strokeWeight(8);g.rect(60,90,1040,509,17);
      g.stroke('#c2a16d');g.strokeWeight(1);g.rect(59,89,1042,511,18);
      // Separate brass backglass, softly illuminated score displays.
      g.fill('#15141b');g.stroke('#846b48');g.strokeWeight(2);g.rect(43,10,1075,59,5);
      g.noStroke();g.fill('#f0d5a0');g.textFont('Georgia');g.textStyle(BOLD);g.textAlign(LEFT,CENTER);g.textSize(32);g.text('BLACK KNIGHT',63,34);
      g.textStyle(NORMAL);g.textFont('monospace');g.textSize(9);g.fill('#a99c8c');g.text('JOHN SMITH  /  THE SWORD & SHIELD CHALLENGE',65,58);
      g.fill('#090c12');g.stroke('#65553d');g.strokeWeight(1);g.rect(630,20,235,39,4);g.rect(884,20,216,39,4);
      g.noStroke();g.fill('#b7a079');g.textSize(8);g.text('SCORE',642,29);g.text('HITS',895,29);
      // Printed rollovers identify the feed lane and the different target banks.
      g.textAlign(CENTER,CENTER);g.textSize(9);
      g.textFont('Georgia');g.textSize(15);g.fill('#f2d6a2');g.text('THE KINGDOM WILL REMEMBER',620,477);
      g.textFont('monospace');g.textSize(8);g.fill('#c7b7a2');g.text('SWORD',459,536);g.text('SHIELD',786,536);
      g.text('D R A I N',620,613);
      // Permanent drain apron and return trough. These never close or disappear.
      g.fill('#111824');g.stroke('#5d6c7d');g.strokeWeight(2);g.rect(484,622,708,85,8);
      g.stroke('#27384a');g.strokeWeight(35);g.line(506,641,1186,699);
      g.stroke('#090e16');g.strokeWeight(25);g.line(506,641,1186,699);
      g.noStroke();g.fill('#8fa6b4');g.textSize(9);g.textAlign(LEFT,CENTER);g.text('RETURN TROUGH',544,675);g.text('→  PISTON  →  OUT',955,686);
      // Rivets and brass inserts are attached hardware rather than floating decoration.
      for(let x of [51,1109])for(let y of [84,607]){g.fill('#b3ac96');g.noStroke();g.circle(x,y,6);g.stroke('#34322c');g.line(x-2,y,x+2,y);}

      g.push();g.translate(1158,354);g.rotate(-HALF_PI);g.noStroke();g.fill('#8e9eaa');g.textAlign(CENTER,CENTER);g.textSize(10);g.text('PISTON RETURN   →   OUT CHUTE',0,0);g.pop();
    },
    shield(x,y,r,hot,index){
      push();translate(x,y);
      noStroke();fill(203,93,70,hot*50);circle(0,0,r*3.2);
      fill(0,0,0,140);circle(3,10,r*2+13);
      // Machined collar and molded rubber cap, shaded independently of the print.
      const ctx=drawingContext;
      const metal=ctx.createLinearGradient(-r,-r,r,r);
      metal.addColorStop(0,'#edf1e8');metal.addColorStop(0.2,'#7d858b');metal.addColorStop(0.48,'#d6c59d');metal.addColorStop(0.65,'#303b46');metal.addColorStop(1,'#9b8669');
      ctx.fillStyle=metal;ctx.beginPath();ctx.arc(0,3,r+5,0,TWO_PI);ctx.fill();
      const cap=ctx.createRadialGradient(-r*0.3,-r*0.4,2,0,0,r);
      cap.addColorStop(0,hot>0?'#f29d77':'#a95b60');cap.addColorStop(0.45,hot>0?'#ae4852':'#622c40');cap.addColorStop(1,'#211722');
      ctx.fillStyle=cap;ctx.beginPath();ctx.arc(0,0,r,0,TWO_PI);ctx.fill();
      noFill();stroke(hot>0?C.light:C.gold);strokeWeight(3);circle(0,0,r*2-1);
      noFill();stroke(hot>0?'#ffe9b1':'#e2c986');strokeWeight(2);circle(0,-1,r*2-9);
      fill(hot>0?'#713644':'#253241');stroke('#96a3ad');strokeWeight(2);
      beginShape();vertex(-r*0.57,-r*0.47);vertex(r*0.57,-r*0.47);vertex(r*0.49,r*0.22);quadraticVertex(r*0.25,r*0.64,0,r*0.76);quadraticVertex(-r*0.25,r*0.64,-r*0.49,r*0.22);endShape(CLOSE);
      stroke(hot>0?C.light:'#c4a466');strokeWeight(3);line(0,-r*0.38,0,r*0.45);line(-r*0.28,-r*0.08,r*0.28,-r*0.08);
      noStroke();fill('#eee0ac');circle(-r*0.65,-r*0.48,3);circle(r*0.65,-r*0.48,3);
      fill(hot>0?C.light:'#9c8160');textFont('monospace');textSize(8);textAlign(CENTER,CENTER);text(['KEEP','CROWN','KNIGHT','SWORD','SIEGE','VALOR','GATE'][index],0,r+16);pop();
    },
    metalRail(b){
      const s=b.seg;strokeCap(ROUND);stroke('#050910');strokeWeight(18);line(s.x1+3,s.y1+5,s.x2+3,s.y2+5);
      stroke('#576575');strokeWeight(12);line(s.x1,s.y1,s.x2,s.y2);stroke('#c1c8c9');strokeWeight(3);line(s.x1-1,s.y1-3,s.x2-1,s.y2-3);
    },
    drawFlipper(body){
      push();translate(body.position.x,body.position.y);rotate(body.angle);
      const len=body.displayLength;
      noStroke();fill(0,0,0,100);rect(-len/2+3,-4,len,17,7);
      fill('#6d2036');stroke('#e7a6a4');strokeWeight(2);rect(-len/2,-7,len,14,7);
      fill('#a6b6c1');noStroke();rect(-len/2+5,-3,len-10,6,3);
      fill('#e8d09a');circle(-len/2+4,0,9);pop();
    },
    draw(M){
      // All mechanics are integrated by the 120Hz beforeUpdate hook. Drawing is cosmetic.
      if(M.state==='run'&&M.y>605&&this.drained<0){this.drained=M.frame;M.note(36,0.4,'whoosh');}
      image(this.backdrop,0,0);
      for(const b of [...this.walls,...this.chute])this.metalRail(b);
      this.metalRail(this.exitWalls[0]);
      // Lamps light on impact; stars and metal sparks remain behind the shared ball.
      for(let i=0;i<this.bumpers.length;i++){
        const b=this.bumpers[i],born=this.flashes.get(b.id),hot=born===undefined?0:max(0,1-(M.frame-born)/18);
        this.shield(b.position.x,b.position.y,b.circleRadius,hot,i);
      }
      for(const f of this.flippers)this.drawFlipper(f);
      // All insert illumination is driven by actual collisions.
      for(let i=0;i<6;i++){
        const x=493+i*50,y=499+abs(i-2.5)*3,lit=this.lit.has(i);
        fill(lit?'#efc56d':'#292229');stroke(lit?'#ffedb3':'#6b584c');strokeWeight(1.5);quad(x,y-6,x+4,y,x,y+6,x-4,y);
      }
      this.impacts=this.impacts.filter(q=>M.frame-q.born<16);
      for(const q of this.impacts){const u=(M.frame-q.born)/16;noFill();stroke(255,215,131,180*(1-u));strokeWeight(2);circle(q.x,q.y,5+u*45*q.power);
        for(let i=0;i<5;i++){const a=i*TWO_PI/5+q.born;line(q.x+cos(a)*u*30,q.y+sin(a)*u*30,q.x+cos(a)*(u*30+6),q.y+sin(a)*(u*30+6));}}
      // A local contact shadow adds depth without drawing another ball.
      if(M.state==='run'){noStroke();fill(0,0,0,85);ellipse(M.x+4,M.y+8,34,20);}
      // Scoreboard and changing pinball callouts.
      noStroke();fill(C.light);textFont('monospace');textAlign(RIGHT,CENTER);textSize(24);text(String(this.score).padStart(7,'0'),839,48);
      textAlign(LEFT,CENTER);text(String(this.count).padStart(2,'0'),889,49);
      textSize(9);fill(C.blue);textAlign(RIGHT,CENTER);text(this.piston.running?'PISTON STRIKE':M.state==='fire'||M.state==='done'?'BALL SENT →':this.drained>=0?'DRAIN / RETURN':'DEFEND THE KEEP',1081,49);
      push();const piston=this.piston;
      stroke('#40515e');strokeWeight(9);line(piston.position.x,piston.position.y+4,piston.position.x,750);
      stroke('#bccbd0');strokeWeight(2);line(piston.position.x-2,piston.position.y+4,piston.position.x-2,750);
      fill('#6a7e8c');stroke('#d7e2e3');strokeWeight(2);rect(piston.position.x-20,piston.position.y-6,40,12,3);pop();
      // Steady perimeter lamps; recent impact flashes follow contact, never a chase timer.
      const recent=this.impacts.some(q=>M.frame-q.born<4);
      for(let x=86;x<1090;x+=31){noStroke();fill(recent?C.light:'#9a7041');circle(x,96,3);}

    },
  });
}
