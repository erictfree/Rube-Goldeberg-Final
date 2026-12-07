/* ARCADERELAY — John Smith — "Four Quarters, One Credit"
 * A seesaw, domino cascade and tipping cup release four separate balls; a different gold ball earns the final payout.
 */
{
  const L={
    rails:[[46,165,300,210],[430,145,600,170],[710,365,955,365],[1160,275,1060,295],[350,500,1190,690]],
    gates:[[518,90,518,180],[1108,230,1108,310],[455,440,455,540]],
    held:[[490,110],[1132,245],[420,480]],
    colors:['#ff754d','#59dfec','#f4a0d0','#ffdf61'],
    see:{x:365,y:250,length:160},domino:{x:740,y:326,count:5,spacing:30,height:66},
  };
  registerScene({
    name:'arcaderelay',seed:41,voice:'pluck',pipe:{line:'#4a65ff',weight:3},
    build(M){
      this.rails=L.rails.map(r=>M.wall(...r,{label:'rail'}));
      this.gates=L.gates.map(r=>M.wall(...r,{label:'latch'}));
      this.balls=[M.ball,...L.held.map(([x,y],i)=>M.add(Bodies.circle(x,y,18,{
        restitution:0.25,friction:0,frictionStatic:0,frictionAir:0.0005,density:0.002,
        label:'relay ball',collisionFilter:{category:0x0002,mask:0xffffffff,group:0},
      })))];
      this.seesaw=M.add(Bodies.rectangle(L.see.x,L.see.y,L.see.length,12,{
        density:0.0007,frictionAir:0.008,collisionFilter:{category:4,mask:2|8,group:0},label:'seesaw',
      }));M.pin(this.seesaw,L.see.x,L.see.y);
      this.leverStops=[300,430].map(x=>M.add(Bodies.rectangle(x,289,24,12,{
        isStatic:true,label:'lever stop',collisionFilter:{category:8,mask:4,group:0},
      })));
      this.dominoes=[];
      for(let i=0;i<L.domino.count;i++)this.dominoes.push(M.add(Bodies.rectangle(L.domino.x+i*L.domino.spacing,L.domino.y,10,L.domino.height,{
        density:0.0003,friction:0.05,frictionAir:0.002,label:'domino',
      })));
      this.bucket=Body.create({parts:[Bodies.rectangle(1020,470,140,12),Bodies.rectangle(956,447,12,46),Bodies.rectangle(1084,447,12,46)],
        density:0.0003,frictionAir:0.008,collisionFilter:{category:4,mask:2|16,group:0},label:'bucket'});
      M.add(this.bucket);M.pin(this.bucket,1020,450);
      this.bucketStops=[960,1080].map(x=>M.add(Bodies.rectangle(x,510,24,12,{
        isStatic:true,label:'bucket stop',collisionFilter:{category:16,mask:4,group:0},
      })));
      this.parkWalls=[
        [400,350,510,350],[400,250,400,350],[510,200,510,350],
        [940,560,1160,560],[940,490,940,560],[1160,480,1160,560],[690,335,690,365],
      ].map(r=>M.wall(...r,{label:'catch tray'}));
      this.wheel=Body.create({parts:[Bodies.rectangle(700,505,84,8),Bodies.rectangle(700,505,8,84)],
        density:0.00005,frictionAir:0.006,collisionFilter:M.ballOnly,label:'turnstile'});
      Body.setAngle(this.wheel,0.4);M.add(this.wheel);M.pin(this.wheel,700,505);
      this.active=0;this.released=[0,-1,-1,-1];this.observations=[];
      this.spin=[0,0,0,0];this.lastBallX=this.balls.map(b=>b.position.x);
      this.impacts=[];this.wheelHit=-1;this.finishedAt=-1;
      this.backdrop=createGraphics(SPEC.W,SPEC.H);this.paintCabinet(this.backdrop);
      this.physicsHook=()=>{
        if(this.active===0&&this.seesaw.angle>0.12)this.release(M,1);
        if(this.active===1&&this.dominoes[this.dominoes.length-1].angle>0.45)this.release(M,2);
        if(this.active===2&&Math.abs(this.bucket.angle)>0.18)this.release(M,3);
      };
      Events.on(M.engine,'beforeUpdate',this.physicsHook);
      M.ballVisible=false;
    },
    release(M,index){
      Composite.remove(M.world,this.gates[index-1]);
      this.observations.push({ball:index+1,frame:M.frame,seesaw:this.seesaw.angle,
        lastDomino:this.dominoes[this.dominoes.length-1].angle,bucket:this.bucket.angle});
      this.released[index]=M.frame;this.active=index;
      // Tracking changes, not physics. Every ball already exists at its real
      // position, with its current momentum; the previous ball stays in the world.
      M.ball=this.balls[index];M.x=M.ball.position.x;M.y=M.ball.position.y;
      M._stillFrames=0;M._lastX=M.x;M._cool.clear();
      M.note([60,67,72,84][index],0.45,'bell');
    },
    cleanup(M){if(this.physicsHook)Events.off(M.engine,'beforeUpdate',this.physicsHook);if(this.backdrop)this.backdrop.remove();this.backdrop=null;},
    hit(M,h){
      this.impacts.push({x:h.x,y:h.y,born:M.frame,power:constrain(h.speed/12,0.1,1)});
      if(h.body===this.wheel&&this.active===3&&this.wheelHit<0){this.wheelHit=M.frame;M.note(84,0.35,'bell');}
      else M.note(h.label==='domino'?55:48,constrain(h.speed/20,0.1,0.35),'thunk');
    },
    paintCabinet(g){
      g.background('#050613');
      for(let y=0;y<720;y+=3){const t=y/720;g.stroke(5+t*5,7+t*7,20+t*8);g.line(0,y,1280,y);}
      g.stroke(51,75,128,23);g.strokeWeight(1);
      for(let x=60;x<1200;x+=30)g.line(x,78,x,705);
      for(let y=78;y<710;y+=30)g.line(60,y,1205,y);
      // Blueprint-style corner plates connect the mechanisms into one cabinet.
      g.noFill();g.stroke('#22365f');g.strokeWeight(1);g.rect(59,75,1143,629,16);
      g.noStroke();g.fill('#101a30');
      g.rect(71,235,210,73,6);g.rect(701,204,225,60,6);g.rect(969,150,216,58,6);g.rect(72,466,252,78,6);
      g.textFont('monospace');g.textAlign(LEFT,CENTER);g.textStyle(BOLD);g.textSize(14);
      for(const [x,y,i,title,detail] of [[83,256,0,'01 / BALANCE','TIP THE SCALE. PULL THE PIN.'],
        [713,224,1,'02 / CASCADE','FIVE TILES. ONE RELEASE.'],[981,170,2,'03 / WEIGH & RELEASE','CATCH. TIP. PULL.'],
        [84,489,3,'04 / CASH OUT','A DIFFERENT BALL TAKES THE CHUTE.']]){
        g.fill(L.colors[i]);g.text(title,x,y);g.textStyle(NORMAL);g.textSize(9);g.fill('#95a3ba');g.text(detail,x,y+23);g.textStyle(BOLD);g.textSize(14);
      }
      g.textStyle(NORMAL);g.textSize(8);g.fill('#627592');g.text('HINGED SCALE',286,309);g.text('GRAVITY-FED MAGAZINE',431,81);g.text('LOAD-SENSING CUP',952,585);
      // Suspended magazines and board attachment points.
      g.stroke('#293c5d');g.strokeWeight(2);g.line(431,93,431,145);g.line(600,96,600,170);g.line(1060,221,1060,295);g.line(1160,221,1160,275);
      g.noStroke();g.fill('#7286a4');for(const [x,y]of [[66,82],[1194,82],[66,695],[1194,695],[431,93],[600,96],[1060,221],[1160,221]])g.circle(x,y,4);
      // A four-credit arcade backglass, retaining the Pac-Man palette.
      g.fill('#060a18');g.stroke('#2c4386');g.strokeWeight(2);g.rect(59,10,1144,53,6);
      g.noStroke();g.fill('#ffe084');g.textFont('monospace');g.textStyle(BOLD);g.textSize(25);g.textAlign(CENTER,CENTER);g.text('FOUR QUARTERS, ONE CREDIT',631,28);
      g.textStyle(NORMAL);g.textSize(8);g.fill('#8194b2');g.text('JOHN SMITH  /  A MECHANICAL ARCADE RELAY',631,51);
      g.fill('#8291a8');g.textAlign(LEFT,CENTER);g.textSize(9);g.text('BALL RELAY',79,610);
      g.textSize(8);g.text('FOLLOW THE COLOR',80,688);
    },
    rail(b,ink){
      const q=b.seg;strokeCap(ROUND);stroke('#02040b');strokeWeight(18);line(q.x1+3,q.y1+5,q.x2+3,q.y2+5);
      stroke('#182e66');strokeWeight(12);line(q.x1,q.y1,q.x2,q.y2);
      stroke(ink||'#5270ff');strokeWeight(3);line(q.x1,q.y1-4,q.x2,q.y2-4);
      const len=Math.hypot(q.x2-q.x1,q.y2-q.y1);
      for(let d=18;d<len-8;d+=30){const t=d/len;noStroke();fill(ink||'#7088ec');circle(q.x1+(q.x2-q.x1)*t,q.y1+(q.y2-q.y1)*t-1,2);}
    },
    pulley(x,y,color){
      fill('#0c1325');stroke('#58667e');strokeWeight(2);circle(x,y,17);noFill();stroke(color);strokeWeight(1.5);circle(x,y,11);noStroke();fill('#b9c4d5');circle(x,y,4);
    },
    cable(points,color,hot){
      noFill();stroke(hot?color:'#344157');strokeWeight(hot?2.2:1.3);beginShape();for(const p of points)vertex(p[0],p[1]);endShape();
      for(let i=1;i<points.length-1;i++)this.pulley(points[i][0],points[i][1],hot?color:'#59677d');
    },
    ghost(x,y,color,open){
      push();translate(x,y);noStroke();fill(open?'#414b66':color);
      beginShape();vertex(-10,8);vertex(-10,-2);bezierVertex(-10,-16,10,-16,10,-2);vertex(10,8);vertex(5,4);vertex(0,8);vertex(-5,4);endShape(CLOSE);
      fill('#f3f6ff');ellipse(-4,-3,5,7);ellipse(4,-3,5,7);fill('#263567');circle(-3,-3,2);circle(5,-3,2);pop();
    },
    ball(i,x,y){
      const dx=x-this.lastBallX[i];this.spin[i]+=dx/18;this.lastBallX[i]=x;
      push();translate(x,y);noStroke();fill(0,0,0,130);ellipse(4,10,35,19);
      const ctx=drawingContext,grad=ctx.createRadialGradient(-7,-8,1,1,2,21);
      grad.addColorStop(0,'#fff2da');grad.addColorStop(0.24,L.colors[i]);grad.addColorStop(0.76,L.colors[i]);grad.addColorStop(1,'#27213a');
      ctx.fillStyle=grad;ctx.beginPath();ctx.arc(0,0,18,0,TWO_PI);ctx.fill();
      push();ctx.beginPath();ctx.arc(0,0,17,0,TWO_PI);ctx.clip();rotate(this.spin[i]);stroke(255,245,217,150);strokeWeight(5);line(-18,0,18,0);pop();
      noFill();stroke('#151a2e');strokeWeight(2);circle(0,0,36);stroke(i===this.active?'#fff3c6':'#53617c');strokeWeight(1);circle(0,0,41);
      noStroke();fill(i===this.active?'#fff3c6':'#8996ad');textFont('monospace');textSize(10);textAlign(CENTER,CENTER);text('0'+(i+1),0,-30);pop();
    },
    draw(M){
      image(this.backdrop,0,0);
      // Three visible mechanical links correspond to the three physical triggers.
      const seeEnd=[this.seesaw.position.x+70*Math.cos(this.seesaw.angle),this.seesaw.position.y+70*Math.sin(this.seesaw.angle)];
      this.cable([seeEnd,[380,93],[518,93],[518,118]],L.colors[1],this.released[1]>=0);
      const last=this.dominoes[this.dominoes.length-1],top=[last.position.x+Math.sin(last.angle)*30,last.position.y-Math.cos(last.angle)*30];
      this.cable([top,[960,220],[1108,220],[1108,250]],L.colors[2],this.released[2]>=0);
      const cup=this.bucket,ca=cup.angle,attachment=[cup.position.x-62*Math.cos(ca)+13*Math.sin(ca),cup.position.y-62*Math.sin(ca)-13*Math.cos(ca)];
      this.cable([attachment,[915,400],[335,400],[335,438],[455,438],[455,464]],L.colors[3],this.released[3]>=0);
      // Draw every collider at its actual location; the diagrams are not scripted motion.
      for(let i=0;i<this.rails.length;i++)this.rail(this.rails[i],L.colors[[0,1,1,2,3][i]]);
      for(const r of this.parkWalls)this.rail(r,'#516eac');
      for(let i=0;i<this.gates.length;i++){
        const g=this.gates[i],q=g.seg,born=this.released[i+1];
        const u=born<0?0:constrain((M.frame-born)/8,0,1);
        push();translate(q.x1,q.y1);rotate(-u*HALF_PI);stroke('#0a1228');strokeWeight(14);line(0,0,0,q.y2-q.y1);
        stroke(L.colors[i+1]);strokeWeight(7);line(0,0,0,q.y2-q.y1);stroke('#eef5e9');strokeWeight(1);line(-2,0,-2,q.y2-q.y1);pop();
        this.ghost(q.x1+28,q.y1+10,L.colors[i+1],born>=0);
      }
      // The scale has a real hinge and physical travel stops.
      stroke('#4b5e81');strokeWeight(3);fill('#12213c');triangle(337,319,393,319,365,250);
      for(const b of this.leverStops){fill('#334361');stroke('#7586a5');strokeWeight(1);rect(b.position.x-12,b.position.y-6,24,12,3);}
      push();translate(this.seesaw.position.x,this.seesaw.position.y);rotate(this.seesaw.angle);stroke('#11182b');strokeWeight(17);line(-80,3,80,3);stroke(L.colors[0]);strokeWeight(10);line(-80,0,80,0);stroke('#ffd6a7');strokeWeight(2);line(-77,-4,77,-4);pop();
      fill('#f2dc93');stroke('#5f4d43');strokeWeight(2);circle(365,250,15);
      // Free-standing tiles topple through contact; their dots read as tiny ghosts.
      for(let i=0;i<this.dominoes.length;i++){
        const b=this.dominoes[i];push();translate(b.position.x,b.position.y);rotate(b.angle);
        fill('#d4e4ee');stroke('#5c83a4');strokeWeight(1.5);rect(-5,-33,10,66,2);
        fill('#203a67');noStroke();circle(-2,-21,2);circle(2,-21,2);rect(-2,-11,4,20,1);fill(L.colors[1]);rect(-3,22,6,5,1);pop();
      }
      // Hinged cup and its bounded motion are rendered from the compound body's vertices.
      stroke('#4c6382');strokeWeight(3);line(1020,450,1020,559);line(1004,559,1036,559);
      for(const part of this.bucket.parts.slice(1)){
        fill('#37273e');stroke(L.colors[2]);strokeWeight(2);beginShape();for(const v of part.vertices)vertex(v.x,v.y);endShape(CLOSE);
      }
      fill('#f4d5a1');stroke('#88688a');strokeWeight(2);circle(1020,450,13);
      // Passive turnstile: the fourth ball really spins its arms on the final run.
      stroke('#3e577a');strokeWeight(3);line(700,435,700,505);
      push();translate(this.wheel.position.x,this.wheel.position.y);rotate(this.wheel.angle);
      stroke('#39547d');strokeWeight(10);line(-42,0,42,0);line(0,-42,0,42);
      stroke('#ffdc73');strokeWeight(3);line(-42,0,42,0);line(0,-42,0,42);
      for(const [x,y]of [[-42,0],[42,0],[0,-42],[0,42]]){fill(this.wheelHit>=0?'#ffe2a4':'#778cbb');noStroke();circle(x,y,8);}pop();
      fill('#f4d5a1');noStroke();circle(700,505,10);
      // Completed balls remain visible. Tracking the next ball never moves either body.
      for(let i=0;i<this.balls.length;i++){
        if(i===this.active&&M.state!=='run')continue;
        this.ball(i,this.balls[i].position.x,this.balls[i].position.y);
      }
      if(M.state!=='run'&&M.state!=='done')this.ball(this.active,M.x,M.y);
      this.impacts=this.impacts.filter(q=>M.frame-q.born<14);
      for(const q of this.impacts){const t=(M.frame-q.born)/14;noFill();stroke(255,231,174,160*(1-t));strokeWeight(1.5);circle(q.x,q.y,8+35*t*q.power);}
      // Four individual credits show the visible relay, not a single ball changing color.
      for(let i=0;i<4;i++){
        const x=94+i*57,lit=i<=this.active;
        fill(lit?L.colors[i]:'#142039');stroke(lit?'#e9d9ad':'#39465c');strokeWeight(2);circle(x,645,29);
        noStroke();fill(lit?'#15213a':'#61708c');textFont('monospace');textAlign(CENTER,CENTER);textSize(12);text(i+1,x,645);
      }
      if(M.state!=='run'){
        if(this.finishedAt<0){this.finishedAt=M.frame;M.note(84,0.4,'bell');}
        fill('#10192d');stroke('#e6c76f');strokeWeight(2);rect(81,557,223,35,5);
        noStroke();fill('#ffe299');textAlign(CENTER,CENTER);textFont('monospace');textSize(15);text('CREDIT GRANTED!',192,575);
      }
    },
  });
}
