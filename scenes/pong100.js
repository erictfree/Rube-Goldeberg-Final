/* PONG100 — John Smith — "One Among a Hundred"
 * One orange ball enters a flat Pong court containing a hundred colliding white pucks and finds an always-open right goal.
 */
{
  const L={
    left:70,right:1140,top:65,bottom:690,goalTop:550,
    puckCount:100,radius:[9,12],speed:[9,16],
    walls:[[70,65,1140,65],[70,145,70,690],[70,65,70,90],[1140,65,1140,550],[70,690,1210,690],[1140,550,1210,550]],
    paddles:[[140,365,14,110],[1080,310,14,110]],
    paddleMotion:[{amplitude:210,hz:0.23,phase:0},{amplitude:180,hz:0.29,phase:0}],
  };
  registerScene({
    name:'pong100',seed:97,voice:'thunk',pipe:{line:'#c4d0cc',weight:3},
    build(M){
      M.engine.gravity.y=0; // Flat Pong court: straight free flight between collisions.
      this.walls=L.walls.map(r=>M.wall(...r,{label:'court'}));
      this.paddles=L.paddles.map(([x,y,w,h])=>M.add(Bodies.rectangle(x,y,w,h,{isStatic:true,label:'paddle'})));
      for(const b of [...this.walls,...this.paddles])b.restitution=1;
      this.pucks=[];
      for(let i=0;i<L.puckCount;i++){
        const x=225+(i%10)*85+random(-8,8),y=133+Math.floor(i/10)*55+random(-7,7);
        const r=random(...L.radius);
        const b=M.add(Bodies.circle(x,y,r,{restitution:1,friction:0,frictionStatic:0,frictionAir:0.00005,density:0.005,label:'puck'}));
        const angle=random(TWO_PI),speed=random(...L.speed);
        Body.setVelocity(b,{x:Math.cos(angle)*speed,y:Math.sin(angle)*speed});
        this.pucks.push(b);
      }
      this.latch=null;this.hits=0;this.puckHits=0;this.exited=new Set();this.flash=-100;this.paddleFlashes=new Map();
      this.substep=0;
      this.physicsHook=()=>{
        // Independent motor sweeps. A moving collision body supplies every return;
        // neither paddle reads the orange ball's location to choose its motion.
        const time=(M.frame+(this.substep++%SPEC.STEPS_PER_FRAME)/SPEC.STEPS_PER_FRAME)/SPEC.FPS;
        for(let i=0;i<this.paddles.length;i++){
          const motion=L.paddleMotion[i],home=L.paddles[i];
          const y=home[1]+motion.amplitude*Math.sin(TWO_PI*motion.hz*time+motion.phase);
          Body.setPosition(this.paddles[i],{x:home[0],y},true);
        }
        // Close the inlet only after the orange ball has cleared it. No timer,
        // puck steering, or changes to the orange ball's position or velocity.
        if(!this.latch&&M.ball.position.x>122){this.latch=M.wall(70,90,70,145,{label:'court'});this.latch.restitution=1;}
      };
      Events.on(M.engine,'beforeUpdate',this.physicsHook);
    },
    cleanup(M){if(this.physicsHook)Events.off(M.engine,'beforeUpdate',this.physicsHook);},
    hit(M,h){
      this.hits++;this.flash=M.frame;
      if(h.label==='puck')this.puckHits++;
      if(h.label==='paddle')this.paddleFlashes.set(h.body.id,M.frame);
      M.note(h.label==='puck'?60:h.label==='paddle'?72:43,constrain(h.speed/30,0.08,0.32),'thunk');
    },
    digits(value,x,y){
      // Seven-segment numerals, drawn locally without a font download.
      const glyphs=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
      const positions=[[3,0,18,4],[21,3,4,18],[21,25,4,18],[3,42,18,4],[0,25,4,18],[0,3,4,18],[3,21,18,4]];
      noStroke();fill('#e8efeb');
      for(const [i,char] of [...String(value%100).padStart(2,'0')].entries()){
        const mask=glyphs[Number(char)];
        for(let k=0;k<7;k++)if(mask&(1<<k)){const [dx,dy,w,h]=positions[k];rect(x+i*34+dx,y+dy,w,h);}
      }
    },
    draw(M){
      background('#030504');
      // The centre line is paint only. Every puck crosses it freely.
      strokeCap(SQUARE);stroke('#54605b');strokeWeight(3);
      for(let y=83;y<679;y+=27)line(605,y,605,y+14);
      noFill();stroke('#cbd5cf');strokeWeight(3);
      for(const b of this.walls)line(b.seg.x1,b.seg.y1,b.seg.x2,b.seg.y2);
      if(this.latch){stroke('#cbd5cf');strokeWeight(3);line(70,90,70,145);}
      // Draw the actual moving bodies, including their contact flashes.
      for(const b of this.paddles){
        const born=this.paddleFlashes.get(b.id),hot=born!==undefined&&M.frame-born<5;
        noStroke();fill(hot?'#ffffff':'#e8efeb');rect(b.bounds.min.x,b.bounds.min.y,14,110);
        if(hot){noFill();stroke('#90a79a');strokeWeight(1);rect(b.bounds.min.x-5,b.bounds.min.y-5,24,120);}
      }
      noStroke();fill('#e9eeeb');
      for(const b of this.pucks){
        circle(b.position.x,b.position.y,b.circleRadius*2);
        if(b.position.x>L.right&&b.position.y>L.goalTop)this.exited.add(b.id);
      }
      // Restrained backglass typography: a field of white pucks, one orange player.
      noStroke();fill('#e8efeb');textFont('monospace');textAlign(LEFT,CENTER);textSize(22);text('PONG / 100',80,26);
      fill('#87958c');textSize(9);text('JOHN SMITH  ·  100 PUCKS + YOU',81,50);
      this.digits(this.hits,477,9);this.digits(this.exited.size,667,9);
      fill('#7f8d84');textSize(8);textAlign(CENTER,CENTER);text('ORANGE CONTACTS',507,57);text('PUCKS THROUGH',698,57);
      textAlign(RIGHT,CENTER);textSize(11);fill('#c5d2c8');text(M.state==='run'?'FIND THE OPEN GOAL':'ORANGE SCORES',1126,27);
      fill('#718078');textSize(9);text('ELASTIC COLLISIONS  /  HANDS OFF',1126,48);
      // The entire goal is open from the first frame. All balls share its physics.
      noFill();stroke('#bdcbc1');strokeWeight(2);line(1154,624,1185,624);line(1176,616,1185,624);line(1176,632,1185,624);
      noStroke();fill('#a6b6aa');textAlign(CENTER,CENTER);textSize(9);text('GOAL',1174,590);
      // The shared template draws the orange ball last, unchanged and fully visible.
    },
  });
}
