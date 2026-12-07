/* MADSCIENCE — John Smith — "A Questionable Spark of Genius"
 * A spring-powered marble run electrifies a gothic laboratory and wakes its sleeping monster.
 */
{
  // Tune the physical layout here. Nothing is built inside the lift's catch zone.
  const L={
    rails:[[40,162,200,182],[570,276,1085,330],[1152,402,420,525],[292,606,500,650],[500,650,1190,700]],
    stops:[[1178,150,1178,430],[300,430,300,640]],
    launcher:{x:265,y:240,w:150,angle:-0.18},
    skull:{x:795,y:300,length:140,density:0.002,stiffness:0.000005},
    brain:{x:1010,y:663},monster:{x:155,y:480},
    coils:[{x:484,y:236},{x:1050,y:199}],
  };
  const C={bg:'#101321',steel:'#7896a9',shine:'#d5e5eb',green:'#b9ff57',mint:'#54ecc3',purple:'#ab7bee',pink:'#ed91b0',ink:'#121927'};
  registerScene({
    name:'madscience',seed:42,voice:'thunk',
    pipe:{line:C.steel,weight:4},ball:{outline:'#442a31',rim:'#e6ffe0'},
    build(M){
      this.rails=L.rails.map((r,i)=>M.wall(...r,{label:i===1?'trampoline':i===3?'final spring':'rail'}));
      this.stops=L.stops.map(r=>M.wall(...r,{label:'wall spring',thickness:r[0]>1000?56:16}));
      this.launcher=M.add(Bodies.rectangle(L.launcher.x,L.launcher.y,L.launcher.w,16,{isStatic:true,angle:L.launcher.angle,label:'launcher'}));
      // Restitution > 1 models stored energy in a preloaded spring. Set it after
      // creation because Matter zeroes restitution when making a body static.
      this.launcher.restitution=1.15;
      this.rails[1].restitution=1.1;
      this.rails[2].restitution=0.8;
      this.rails[3].restitution=1.05;
      const s=L.skull;
      this.skull=M.add(Bodies.rectangle(s.x,s.y+s.length/2,16,s.length,{
        density:s.density,frictionAir:0.006,collisionFilter:M.ballOnly,label:'skull',
      }));
      M.pin(this.skull,s.x,s.y);
      // A weak restoring spring lets the skull move rather than blocking the ball.
      this.skullSpring=M.add(Constraint.create({pointA:{x:s.x,y:s.y+130},bodyB:this.skull,
        pointB:{x:0,y:60},length:0,stiffness:s.stiffness,damping:0.015}));
      this.button=M.add(Bodies.circle(L.brain.x,L.brain.y,29,{isStatic:true,isSensor:true,label:'brain switch'}));
      this.impacts=[];this.recoil=new Map();this.launchFrame=-1;this.finale=-1;this.fanfare=0;this.charge=-100;
      this.particles=[];
      this.backdrop=createGraphics(SPEC.W,SPEC.H);this.paintLab(this.backdrop);
    },
    cleanup(){if(this.backdrop)this.backdrop.remove();this.backdrop=null;},
    hit(M,h){
      const power=constrain(h.speed/12,0.15,1);
      this.impacts.push({x:h.x,y:h.y,born:M.frame,power});
      this.recoil.set(h.body.id,{born:M.frame,power});this.charge=M.frame;
      if(h.label==='launcher'&&this.launchFrame<0)this.launchFrame=M.frame;
      if(h.label==='brain switch'){
        if(this.finale>=0)return;
        this.finale=M.frame;M.note(36,0.6,'thunk');
        for(let i=0;i<65;i++)this.particles.push({x:random(55,1150),y:random(90,560),vx:random(-2,2),vy:random(-3,1),born:M.frame});
      }else{
        const spring=['launcher','trampoline','final spring','wall spring'].includes(h.label);
        M.note(spring?48+floor(power*3)*7:h.label==='skull'?36:55,0.18+power*0.35,spring?'whoosh':'thunk');
      }
    },
    paintLab(g){
      g.background(C.bg);
      // This static layer is cached: masonry, gothic glass, wiring and workbenches.
      for(let y=0;y<720;y+=3){const u=y/720;g.stroke(17+u*7,21+u*6,35+u*8);g.line(0,y,1280,y);}
      g.stroke('#292d40');g.strokeWeight(1);
      for(let y=74;y<640;y+=34){g.line(0,y,1210,y);for(let x=y%68?0:48;x<1210;x+=96)g.line(x,y,x,y+34);}
      for(let x=350;x<1150;x+=265){
        g.fill('#1a223c');g.stroke('#3b4260');g.strokeWeight(7);
        g.beginShape();g.vertex(x,395);g.vertex(x,158);g.bezierVertex(x,111,x+65,63,x+75,63);g.bezierVertex(x+85,63,x+150,111,x+150,158);g.vertex(x+150,395);g.endShape(CLOSE);
        g.stroke('#434966');g.strokeWeight(3);g.line(x+75,67,x+75,395);g.line(x+5,175,x+145,175);g.line(x+3,283,x+147,283);
        g.noStroke();g.fill(147,130,203,12);g.triangle(x+20,130,x-110,610,x+140,610);
      }
      g.noStroke();g.fill('#242e39');g.rect(0,638,1210,82);
      g.stroke('#34414b');for(let y=644;y<720;y+=25)g.line(0,y,1210,y);
      for(let x=0;x<1210;x+=90)g.line(x,638,x-90,720);
      // Wiring follows the architecture rather than crossing the marble path.
      for(let k=0;k<3;k++){g.noFill();g.stroke(['#5d4c86','#36716a','#6a526a'][k]);g.strokeWeight(3);g.rect(38+k*10,340+k*9,224,252,20);}
      g.fill('#1c2634');g.stroke('#667e85');g.strokeWeight(2);g.rect(42,548,200,68,7);
      g.noStroke();g.fill(C.green);g.textAlign(CENTER,CENTER);g.textFont('monospace');g.textSize(12);g.text('REANIMATION DIVISION',142,569);g.fill('#a5b4bd');g.textSize(10);g.text('JOHN SMITH  /  EXPERIMENT 042',142,591);
      // Workbench and equipment plinths.
      g.fill('#3e3b4c');g.stroke('#7f748c');g.strokeWeight(3);g.rect(43,297,298,17,3);g.line(57,314,57,336);g.line(328,314,328,380);
      g.fill('#273442');g.stroke(C.steel);g.rect(407,236,154,35,5);g.rect(971,199,163,42,5);
      g.fill('#121c29');g.rect(44,504,211,29,4);g.line(61,533,61,588);g.line(236,533,236,588);
      for(let x=67;x<249;x+=30){g.fill('#617784');g.circle(x,518,5);}
      // A large transformer with heat sinks and striped hazard panels.
      g.fill('#283042');g.stroke('#75828f');g.rect(890,462,245,112,8);
      for(let x=906;x<1028;x+=13){g.stroke('#4e6674');g.line(x,478,x,558);g.stroke('#192333');g.line(x+4,478,x+4,558);}
      g.fill('#101d26');g.stroke('#a1b683');g.circle(1070,503,42);
      g.noStroke();g.fill('#c2d986');g.textSize(8);g.text('VOLTS',1070,514);
      g.fill('#202636');g.stroke('#6c7d8a');g.rect(1036,537,79,22,3);
      g.noStroke();g.fill('#a4bd80');g.textSize(8);g.text('CAUTION: LIFE',1075,548);
      // Upper-left title keeps the moving ball's entry unobstructed.
      g.fill('#1a2333');g.stroke('#667c86');g.strokeWeight(2);g.rect(44,13,579,58,5);
      g.noStroke();g.fill('#d5eac4');g.textFont('Georgia');g.textSize(27);g.textAlign(LEFT,CENTER);g.text('A QUESTIONABLE SPARK OF GENIUS',58,37);
      g.fill('#8ea8ad');g.textFont('monospace');g.textSize(10);g.text('APPLIED SPRING THEORY  /  KEEP ALL LIMBS INSIDE THE LAB',59,59);
      g.fill('#8d9ea8');g.textSize(10);g.text('01 / STORED ENERGY',328,374);g.text('02 / ELASTIC COLLISIONS',720,250);g.text('03 / THE POINT OF NO RETURN',815,609);
      // Tiny rivets and instrument labels.
      g.fill(C.steel);for(let x=55;x<615;x+=112)g.circle(x,20,3);
      g.textSize(8);g.fill('#a9c6ac');g.text('DO NOT LICK',457,256);g.text('HIGHLY IMPROBABLE VOLTAGE',984,222);
    },
    spring(x1,y1,x2,y2,width,turns=10){
      const dx=x2-x1,dy=y2-y1,d=Math.hypot(dx,dy),nx=-dy/(d||1),ny=dx/(d||1);
      stroke('#1a2533');strokeWeight(6);noFill();beginShape();vertex(x1,y1);
      for(let i=1;i<turns*2;i++){const t=i/(turns*2),side=i%2?1:-1;vertex(x1+dx*t+nx*width*side,y1+dy*t+ny*width*side);}vertex(x2,y2);endShape();
      stroke(C.steel);strokeWeight(3);beginShape();vertex(x1-1,y1-1);
      for(let i=1;i<turns*2;i++){const t=i/(turns*2),side=i%2?1:-1;vertex(x1+dx*t+nx*width*side-1,y1+dy*t+ny*width*side-1);}vertex(x2-1,y2-1);endShape();
    },
    pulse(body,M){const q=this.recoil.get(body.id);return q?sin(min(PI,(M.frame-q.born)*0.27))*max(0,1-(M.frame-q.born)/24)*q.power:0;},
    rail(b,i,M){
      const s=b.seg,v=this.pulse(b,M),elastic=i===1||i===3;
      strokeCap(ROUND);stroke('#0b101a');strokeWeight(19);line(s.x1+3,s.y1+6,s.x2+3,s.y2+6);
      if(elastic){
        for(let t=0.09;t<0.97;t+=0.17){const x=lerp(s.x1,s.x2,t),y=lerp(s.y1,s.y2,t);this.spring(x,y+4,x,y+45-v*10,8,5);stroke(C.steel);strokeWeight(4);line(x-14,y+47,x+14,y+47);}
        stroke('#3f526b');strokeWeight(14);line(s.x1,s.y1,s.x2,s.y2);stroke(i===1?'#a784d4':'#72bca4');strokeWeight(7);line(s.x1,s.y1-2,s.x2,s.y2-2);
        stroke('#d6dfdf');strokeWeight(1.5);line(s.x1,s.y1-6,s.x2,s.y2-6);
        for(let t=0.03;t<1;t+=0.04){const x=lerp(s.x1,s.x2,t),y=lerp(s.y1,s.y2,t);stroke('#e4dffd');strokeWeight(1);line(x-3,y+1,x+3,y+6);}
      }else{
        stroke('#486171');strokeWeight(12);line(s.x1,s.y1,s.x2,s.y2);stroke(C.shine);strokeWeight(3);line(s.x1,s.y1-4,s.x2,s.y2-4);
        for(let t=0.15;t<1;t+=0.25){const x=lerp(s.x1,s.x2,t),y=lerp(s.y1,s.y2,t);stroke('#4b6572');strokeWeight(3);line(x,y+5,x,y+29);line(x-10,y+29,x+10,y+29);}
      }
    },
    arc(x1,y1,x2,y2,t,alpha=255){
      push();noFill();stroke(149,112,245,alpha*0.28);strokeWeight(9);beginShape();
      for(let i=0;i<=14;i++){const u=i/14,j=i===0||i===14?0:sin(i*17+t*2.1)*12;vertex(lerp(x1,x2,u)+j,lerp(y1,y2,u)+j*0.5);}endShape();
      stroke(200,255,180,alpha);strokeWeight(1.7);beginShape();
      for(let i=0;i<=14;i++){const u=i/14,j=i===0||i===14?0:sin(i*17+t*2.1)*12;vertex(lerp(x1,x2,u)+j,lerp(y1,y2,u)+j*0.5);}endShape();pop();
    },
    flask(x,y,w,h,M,k){
      push();translate(x,y);stroke('#96bbc1');strokeWeight(2);fill(94,185,161,22);
      beginShape();vertex(-w*0.16,-h);vertex(w*0.16,-h);vertex(w*0.16,-h*0.6);vertex(w*0.5,-8);quadraticVertex(w*0.55,0,w*0.35,0);vertex(-w*0.35,0);quadraticVertex(-w*0.55,0,-w*0.5,-8);vertex(-w*0.16,-h*0.6);endShape(CLOSE);
      noStroke();fill(k%2?C.mint:C.green);beginShape();vertex(-w*0.38,-h*0.28);quadraticVertex(0,-h*0.23+sin(M.frame*0.15+k)*3,w*0.38,-h*0.28);vertex(w*0.43,-5);vertex(-w*0.43,-5);endShape(CLOSE);
      stroke(228,255,231,190);strokeWeight(2);line(-w*0.29,-11,-w*0.12,-h*0.45);
      noFill();for(let i=0;i<4;i++){const q=(M.frame*0.012+i*0.25+k*0.3)%1;stroke(200,255,174,180*(1-q));circle(sin(i*7+k)*w*0.17,-8-q*h*0.65,3+q*6);}pop();
    },
    coil(x,y,M,k){
      const hot=M.frame-this.charge<15||this.finale>=0;
      stroke('#4e506e');strokeWeight(18);line(x,y,x,y-85);stroke('#a7a0ba');strokeWeight(2);
      for(let i=0;i<11;i++){fill(i%2?'#786990':'#ada0bf');ellipse(x,y-i*7,50-i*0.8,9);}
      fill('#688594');stroke('#c1d5e3');strokeWeight(2);ellipse(x,y-91,76,24);fill('#d6e8e9');ellipse(x-7,y-96,48,9);
      if(hot&&M.frame%4<3)this.arc(x,y-102,x+(k?64:-54),y-148,M.frame+k,210);
      noStroke();fill(hot?C.green:'#5b625b');circle(x+43,y+13,6);
    },
    monster(M,age){
      // The body is only scenery. Rotation makes it visibly sit up after the switch.
      const u=age<0?0:constrain((age-5)/24,0,1);
      push();translate(L.monster.x,L.monster.y);rotate(-HALF_PI*(1-u));
      stroke('#1d2732');strokeWeight(3);fill('#4e4269');rect(-29,-58,58,62,8);fill('#6d8572');rect(-22,-110,44,50,6);
      fill('#26333b');rect(-24,-113,48,14,3);fill('#a9bbc0');rect(-31,-84,10,9,2);rect(21,-84,10,9,2);
      fill(u>0.5?C.green:'#263d38');ellipse(-10,-85,9,5);ellipse(10,-85,9,5);stroke('#384943');line(-13,-70,13,-70);line(6,-101,15,-95);line(10,-103,8,-96);
      stroke('#667c68');strokeWeight(13);line(-29,-45,-42,-11-u*24);line(29,-45,42,-11-u*24);
      stroke('#445161');strokeWeight(16);line(-13,0,-18,23);line(13,0,18,23);stroke('#1c2530');line(-18,23,-26,23);line(18,23,26,23);
      noStroke();fill('#c5ba78');circle(0,-27,5);pop();
    },
    brain(x,y,alive,M){
      push();translate(x,y+(alive?4:0));stroke('#53686f');strokeWeight(3);fill('#263c42');rect(-46,13,92,18,5);
      fill(alive?'#b6ff69':'#c28aaf');stroke(alive?'#dcffb4':'#f1b3cf');strokeWeight(2);
      beginShape();vertex(-34,10);bezierVertex(-50,-3,-35,-17,-27,-14);bezierVertex(-29,-30,-9,-34,0,-23);bezierVertex(10,-34,29,-30,28,-16);bezierVertex(45,-17,49,4,34,10);endShape(CLOSE);
      noFill();stroke(alive?'#5e983f':'#865f86');strokeWeight(2);line(0,-23,0,9);
      bezier(-26,-10,-9,-22,-6,-10,-20,-4);bezier(-28,0,-15,-9,-8,3,-14,8);bezier(24,-14,6,-18,10,-4,27,-5);bezier(13,3,24,-6,33,1,30,7);
      noStroke();fill('#c1d3bd');textFont('monospace');textSize(8);textAlign(CENTER,CENTER);text('CEREBRAL OVERRIDE',0,23);pop();
    },
    draw(M){
      image(this.backdrop,0,0);
      const age=this.finale<0?-1:M.frame-this.finale,hot=M.frame-this.charge<15||age>=0;
      // Gentle chemical light pools sit under the crisp foreground machinery.
      noStroke();for(let r=100;r>0;r-=20){fill(132,255,64,3);ellipse(164,286,r*2,r*0.8);}
      this.flask(88,295,46,75,M,0);this.flask(153,295,62,102,M,1);this.flask(219,295,43,65,M,2);
      for(let k=0;k<8;k++){const a=(M.frame+k*11)%90;fill(128,255,99,30*(1-a/90));ellipse(154+sin(k+a*0.03)*14,190-a*0.6,7+a*0.2,5+a*0.15);}
      for(let k=0;k<L.coils.length;k++)this.coil(L.coils[k].x,L.coils[k].y,M,k);
      if(hot)this.arc(484,145,1050,108,M.frame,age>=0?230:110);
      // Gauge needle responds to collisions as well as the final power surge.
      push();translate(1070,503);rotate(-1.7+(hot?sin(M.frame*0.5)*1.5:sin(M.frame*0.05)*0.4));stroke(C.green);strokeWeight(2);line(0,0,15,0);pop();
      this.monster(M,age);
      // Entry launcher: the collision face is fixed, and the idealized spring returns
      // stored energy instantly. Its coils visibly ring after that elastic impact.
      const pulse=this.pulse(this.launcher,M);
      stroke('#4a6072');strokeWeight(6);line(220,349,310,349);
      this.spring(265,345,265,250,27-pulse*8,10);
      push();translate(L.launcher.x,L.launcher.y);rotate(L.launcher.angle);fill('#344b60');stroke('#a5c1cf');strokeWeight(3);rect(-75,-8,150,16,4);stroke(C.green);strokeWeight(3);line(-66,-7,66,-7);pop();
      for(let i=0;i<this.rails.length;i++)this.rail(this.rails[i],i,M);
      // Right-side piston and boxing glove share the tested wall collider.
      const right=this.pulse(this.stops[0],M);
      fill('#29394e');stroke(C.steel);strokeWeight(3);rect(1150,150,56,280,7);
      for(let y=170;y<425;y+=25){stroke('#3d5565');line(1157,y,1198,y);}
      this.spring(1200,365,1165+right*6,365,13,6);
      push();translate(1157+right*6,365);fill('#9c4f70');stroke('#e391b0');strokeWeight(3);rect(-18,-20,30,37,10);ellipse(-20,3,14,20);fill('#5a3752');rect(7,-16,12,31,3);pop();
      // Accordion spring at the lower turnaround.
      const left=this.pulse(this.stops[1],M);this.spring(249,550,296-left*7,550,35,8);
      stroke('#a6b8c1');strokeWeight(12);line(300,430,300,640);stroke('#ddf4e4');strokeWeight(2);line(296,430,296,640);
      // Live constraint endpoints match the spring-mounted skull's physical motion.
      const s=this.skull,a=s.angle,ex=s.position.x-sin(a)*60,ey=s.position.y+cos(a)*60;
      this.spring(795,430,ex,ey,6,7);
      push();translate(s.position.x,s.position.y);rotate(s.angle);stroke('#65798d');strokeWeight(9);line(0,-70,0,70);stroke('#b5c4cb');strokeWeight(2);line(-2,-70,-2,70);
      translate(0,60);fill('#dbd8b4');stroke('#8b907c');strokeWeight(2);ellipse(0,-7,32,33);rect(-10,4,20,14,3);fill('#253138');noStroke();ellipse(-7,-9,9,11);ellipse(7,-9,9,11);triangle(0,-3,-3,2,3,2);stroke('#7e856e');line(-5,7,-5,16);line(2,7,2,16);pop();
      fill('#202d3a');stroke(C.steel);strokeWeight(3);circle(795,300,22);noStroke();fill(C.green);circle(795,300,6);
      // Wall-mounted mechanical bat follows frame timing, never the mouse.
      push();translate(638,369);const flap=sin(M.frame*0.18)*10;fill('#65527f');stroke('#b08dbb');strokeWeight(2);triangle(-7,0,-48,-19-flap,-35,14);triangle(7,0,48,-19-flap,35,14);fill('#a7b29c');ellipse(0,0,18,26);fill(hot?C.green:'#3b4350');circle(-4,-5,4);circle(4,-5,4);pop();
      this.brain(L.brain.x,L.brain.y,age>=0,M);
      // Visible impact rings and sparks scale with collision speed.
      this.impacts=this.impacts.filter(q=>M.frame-q.born<22);
      for(const q of this.impacts){const u=(M.frame-q.born)/22;noFill();stroke(193,255,121,190*(1-u));strokeWeight(2);circle(q.x,q.y,8+u*45*q.power);
        for(let k=0;k<5;k++){const a=k*TWO_PI/5+q.born;line(q.x+cos(a)*u*22,q.y+sin(a)*u*22,q.x+cos(a)*(u*22+5*q.power),q.y+sin(a)*(u*22+5*q.power));}}
      if(age>=0){
        if(age<5){noStroke();fill(205,255,190,65*(1-age/5));rect(0,0,1210,720);}
        if(age>4){
          if(age%5!==0)this.arc(484,143,155,375,M.frame,210);
          this.arc(1050,108,1070,480,M.frame+5,200);
          for(const q of this.particles){const n=M.frame-q.born,x=q.x+q.vx*n,y=q.y+q.vy*n;noStroke();fill(n%7<4?C.green:C.mint);circle(x,y,2+sin(n*0.3));}
          push();translate(715,41);fill('#172b2b');stroke(C.green);strokeWeight(3);rect(0,0,413,51,6);noStroke();fill(age<14&&M.frame%4<2?'#52773f':C.green);textAlign(CENTER,CENTER);textFont('Georgia');textSize(34);text("IT’S ALIVE!",206,27);pop();
        }
        if(this.fanfare<4&&age>=5+this.fanfare*5)M.note([48,60,67,84][this.fanfare++],0.5,'bell');
      }
      // Instrument lamps brighten sequentially during the final surge.
      for(let k=0;k<5;k++){noStroke();fill(age>=0||hot&&k<M.frame%5?C.green:'#48615b');circle(897+k*16,457,5);}
    },
  });
}
