/* DOMINOHOUSE — John Smith — "Just One More Domino"
 * An incoming ball starts a household domino cascade; the last tile knocks a different ball into an air-driven exit tube.
 */
{
  const L={
    tiles:[
      [400,330],[430,330],[460,330],[490,330],[520,330],
      [550,348],[580,366],[610,384],[640,402],
      [670,420],[700,420],[730,420],[760,420],
      [790,442],[820,464],[850,486],[880,508],[910,530],
      [940,552],[970,552],[1000,552],[1030,574],[1060,596],[1090,618],[1120,640],
    ],
    height:78,width:10,density:0.0007,friction:0.015,
    input:[46,165,200,210],ball:[1170,619],suction:0.014,
  };
  registerScene({
    name:'dominohouse',seed:19,voice:'pluck',physicalExit:true,pipe:{line:'#8a765b',weight:4},
    build(M){
      this.input=M.ball;
      this.feed=M.wall(...L.input,{label:'entry rail'});
      this.platforms=L.tiles.map(([x,y])=>M.wall(x-16,y,x+16,y,{label:'step'}));
      this.tiles=L.tiles.map(([x,y],i)=>{
        const height=i===L.tiles.length-1?80:L.height,width=i===L.tiles.length-1?14:L.width;
        const b=M.add(Bodies.rectangle(x,y-6-height/2,width,height,{
          density:i===L.tiles.length-1?0.002:L.density,friction:L.friction,frictionAir:0.001,label:'domino',
        }));b.tileIndex=i;b.size={w:width,h:height};return b;
      });
      const last=this.tiles[this.tiles.length-1];
      M.pin(last,L.tiles[L.tiles.length-1][0]+last.size.w/2,L.tiles[L.tiles.length-1][1]-6);
      this.catchFork=M.add(Bodies.rectangle(430,312,8,36,{isStatic:true,label:'slotted ball stop',
        collisionFilter:{category:4,mask:2,group:0}}));
      this.catchWall=M.wall(340,300,340,330,{label:'catch tray'});
      this.catchFloor=M.wall(340,330,400,330,{label:'catch tray'});
      this.output=M.add(Bodies.circle(...L.ball,18,{density:0.002,restitution:0.25,friction:0,frictionStatic:0,frictionAir:0.0005,
        label:'delivery ball',collisionFilter:{category:2,mask:0xffffffff,group:0}}));
      this.cup=[M.wall(1145,647,1170,650,{label:'cup'}),M.wall(1170,650,1195,647,{label:'cup'})];
      this.tube=[M.wall(1210,570,1210,592,{label:'tube'}),M.wall(1210,660,1210,740,{label:'tube'}),
        M.wall(1195,660,1262,660,{label:'tube'}),M.wall(1262,146,1262,740,{label:'tube'}),
        M.wall(1210,94,1320,94,{label:'tube'}),M.wall(1215,115,1242,88,{label:'elbow'})];
      this.tube[5].restitution=0.85;
      this.triggered=false;this.inVacuum=false;this.strike=-1;this.hits=0;
      this.lastTileNote=-100;this.impacts=[];this.roll=[0,0];
      this.lastBallX=[this.input.position.x,this.output.position.x];
      this.backdrop=createGraphics(SPEC.W,SPEC.H);this.paintHouse(this.backdrop);
      this.physicsHook=()=>{
        for(const ball of [this.input,this.output]){
          const p=ball.position,v=Body.getVelocity(ball);
          let fx=0,fy=0;
          if(this.triggered&&p.x>1150&&p.x<1258&&p.y>586&&p.y<655){
            if(ball===this.output)this.inVacuum=true;
            fx=p.x<1222?0.019:0;
            fy=p.x>=1222?-L.suction:-0.007;
          }else if(p.x>1216&&p.x<1258&&p.y>145&&p.y<=586)fy=-L.suction;
          else if(p.x>1216&&p.y<=145&&p.y>95)fx=0.019;
          if(fx||fy)Body.applyForce(ball,p,{x:fx-0.00004*v.x*Math.abs(v.x),y:fy-0.00004*v.y*Math.abs(v.y)});
        }
      };
      this.collisionHook=e=>{
        for(const pair of e.pairs){
          const a=pair.bodyA.parent||pair.bodyA,b=pair.bodyB.parent||pair.bodyB;
          if(a.label==='domino'&&b.label==='domino'){
            a.hitFrame=M.frame;b.hitFrame=M.frame;
            if(M.frame-this.lastTileNote>2){M.note(55+(a.tileIndex%4)*4,0.13,'thunk');this.lastTileNote=M.frame;}
          }
          if(!this.triggered&&((a===this.tiles[this.tiles.length-1]&&b===this.output)||(b===this.tiles[this.tiles.length-1]&&a===this.output))){
            this.triggered=true;this.strike=M.frame;M.note(48,0.5,'whoosh');
            M._pending.push(()=>{M.ball=this.output;M.x=this.output.position.x;M.y=this.output.position.y;M._stillFrames=0;M._cool.clear();});
          }
        }
      };
      Events.on(M.engine,'beforeUpdate',this.physicsHook);Events.on(M.engine,'collisionStart',this.collisionHook);
      M.ballVisible=false;
    },
    hasMechanicalMotion(){return this.tiles.some(b=>Body.getSpeed(b)>0.08||Math.abs(Body.getAngularVelocity(b))>0.003);},
    cleanup(M){Events.off(M.engine,'beforeUpdate',this.physicsHook);Events.off(M.engine,'collisionStart',this.collisionHook);if(this.backdrop)this.backdrop.remove();this.backdrop=null;},
    hit(M,h){
      this.hits++;this.impacts.push({x:h.x,y:h.y,born:M.frame,power:Math.min(1,h.speed/12)});
      M.note(h.label==='tube'||h.label==='elbow'?79:48,Math.max(0.1,Math.min(0.3,h.speed/25)),'pluck');
    },
    paintHouse(g){
      g.background('#e9dfcf');
      g.noStroke();g.fill('#e9e1d2');g.rect(0,68,650,582);g.fill('#e6d5c0');g.rect(650,68,560,582);
      g.fill('#d7c7af');g.rect(0,635,1210,15);g.fill('#ad7955');g.rect(0,650,1210,70);
      g.stroke('#926141');g.strokeWeight(1);for(let y=657;y<720;y+=17)g.line(0,y,1210,y);
      for(let x=0;x<1210;x+=95)g.line(x,650,x-29,720);
      // Kitchen: tiled backsplash, sky-lit window and painted cabinets.
      g.stroke('#d4d5c7');g.strokeWeight(1);for(let x=55;x<620;x+=31)g.line(x,235,x,330);
      for(let y=235;y<=330;y+=24)g.line(55,y,620,y);
      g.fill('#739b9f');g.stroke('#fbf3df');g.strokeWeight(8);g.rect(78,95,225,148,3);
      g.noStroke();g.fill('#adc9c5');g.rect(85,103,210,132);g.fill('#e3d1a0');g.circle(240,132,38);
      g.fill('#8faea0');g.beginShape();g.vertex(85,208);g.vertex(132,171);g.vertex(194,209);g.vertex(250,174);g.vertex(295,202);g.vertex(295,235);g.vertex(85,235);g.endShape(CLOSE);
      g.stroke('#fff8e9');g.strokeWeight(6);g.line(190,103,190,235);g.line(85,174,295,174);
      g.fill('#648f80');g.stroke('#4c7567');g.strokeWeight(2);g.rect(343,94,240,125,5);
      g.noFill();g.stroke('#8bb09b');g.rect(351,102,102,107,3);g.rect(466,102,109,107,3);
      g.stroke('#e1bd71');g.strokeWeight(4);g.line(443,146,443,173);g.line(476,146,476,173);
      g.fill('#73988b');g.stroke('#426e62');g.strokeWeight(2);g.rect(80,348,144,298,9);
      g.line(81,434,223,434);g.stroke('#e1ddc2');g.strokeWeight(5);g.line(206,374,206,414);g.line(206,461,206,509);
      g.noStroke();g.fill('#f6d28c');g.rect(104,459,39,42,2);g.fill('#b56c63');g.circle(111,465,5);
      // Actual first-stage countertop aligns with the collider row at y=330.
      g.fill('#507d6c');g.stroke('#3f6457');g.strokeWeight(2);g.rect(253,341,282,302,4);
      for(let x of [262,354,446]){g.noFill();g.stroke('#759b82');g.rect(x,354,78,275,3);g.stroke('#d6bd7f');g.strokeWeight(3);g.line(x+54,373,x+68,373);}
      g.fill('#b28661');g.stroke('#795a43');g.strokeWeight(2);g.rect(249,328,288,15,3);
      g.noStroke();g.fill('#d4e1d7');g.rect(269,289,29,37,5);g.noFill();g.stroke('#d4e1d7');g.strokeWeight(5);g.circle(299,303,20);
      // Coffee table and the cookbook bridge between kitchen and living room.
      g.fill('#976445');g.stroke('#684a38');g.strokeWeight(2);g.rect(533,419,250,17,3);
      g.fill('#795438');g.rect(549,435,17,211);g.rect(754,435,17,211);g.line(560,573,760,573);
      // Living room: framed print, floor lamp, sofa and the low book bench.
      g.fill('#a87c54');g.stroke('#765c45');g.strokeWeight(3);g.rect(945,110,224,164,4);
      g.fill('#f3e6cf');g.noStroke();g.rect(955,120,204,144);
      g.fill('#68968e');g.circle(1001,170,50);g.fill('#bd7764');g.rect(1044,144,78,81,6);g.fill('#d4ae61');g.triangle(971,233,1031,184,1089,233);
      g.stroke('#765d48');g.strokeWeight(5);g.line(713,209,713,491);g.line(687,491,739,491);
      g.noStroke();g.fill(255,228,165,21);g.triangle(688,214,622,431,796,431);g.fill('#dfbc7e');g.quad(679,155,748,155,763,211,665,211);
      g.fill('#49776f');g.stroke('#315e59');g.strokeWeight(3);g.rect(761,356,369,165,21);
      g.fill('#638d7e');g.rect(780,367,164,80,15);g.rect(952,367,158,80,15);
      g.fill('#739885');g.rect(781,448,330,52,12);g.fill('#49776f');g.rect(748,408,45,107,14);g.rect(1097,408,45,107,14);
      g.fill('#b98767');g.noStroke();g.rect(797,516,15,22,3);g.rect(1080,516,15,22,3);
      g.fill('#e3bd80');g.rect(816,388,55,46,8);g.fill('#b77567');g.rect(1024,386,55,48,8);
      g.fill('#c99b6b');g.stroke('#956c48');g.strokeWeight(2);g.rect(775,552,245,17,4);
      g.fill('#97704e');g.rect(787,569,14,77);g.rect(991,569,14,77);
      // Book stacks are the visible supports of each descending tread.
      const bookColors=['#b86758','#527f83','#d2a75c','#6d8c69','#8d7292'];
      for(let i=0;i<L.tiles.length;i++){
        const [x,base]=L.tiles[i];if(base===330||base===420||base===552||i===L.tiles.length-1)continue;
        const bottom=x<660?420:x<930?552:650;
        for(let y=base+1,k=0;y<bottom;y+=12,k++){
          const h=Math.min(12,bottom-y);g.fill(bookColors[(i+k)%bookColors.length]);g.stroke('#765b47');g.strokeWeight(1);g.rect(x-17,y,34,h,2);
          if(h>6){g.stroke(239,225,192,100);g.line(x-12,y+4,x+11,y+4);}
        }
      }
      // Tableaux labels live on furniture fronts, clear of the falling pieces.
      g.noStroke();g.fill('#eddcba');g.textFont('monospace');g.textSize(9);g.textAlign(LEFT,CENTER);
      g.text('THE KITCHEN',275,560);g.fill('#634a39');g.text('COOKBOOK BRIDGE',564,476);g.text('THE LIVING ROOM',812,606);
      // The open pneumatic tube has a household vacuum motor and a mechanical valve.
      g.fill('#687d82');g.stroke('#435d64');g.strokeWeight(3);g.rect(1146,430,50,98,13);
      g.fill('#293d45');g.stroke('#a6b9b8');g.strokeWeight(2);g.circle(1171,458,29);
      g.noStroke();g.fill('#bfcfc6');g.rect(1155,487,31,6,2);g.rect(1155,500,31,6,2);
      // Warm title and a short cue explain the payoff without technical UI.
      g.noStroke();g.fill('#f4ead8');g.rect(0,0,1210,70);
      g.fill('#554335');g.textFont('Georgia');g.textStyle(BOLD);g.textSize(30);g.text('JUST ONE MORE DOMINO',70,29);
      g.textStyle(NORMAL);g.textFont('monospace');g.textSize(9);g.fill('#8c7259');g.text('JOHN SMITH  /  A SMALL ACCIDENT AT HOME',72,56);
      g.textAlign(RIGHT,CENTER);g.fill('#6c5140');g.textSize(11);g.text('START HERE',198,134);g.text('NEXT ROOM ↑',1187,697);
    },
    rail(b){
      const q=b.seg;strokeCap(ROUND);stroke('#584535');strokeWeight(13);line(q.x1+1,q.y1+3,q.x2+1,q.y2+3);
      stroke('#b68a60');strokeWeight(10);line(q.x1,q.y1,q.x2,q.y2);stroke('#e6cfa0');strokeWeight(2);line(q.x1,q.y1-4,q.x2,q.y2-4);
    },
    drawBall(ball,index){
      const x=ball.position.x,y=ball.position.y,dx=x-this.lastBallX[index];this.lastBallX[index]=x;this.roll[index]+=dx/18;
      push();translate(x,y);noStroke();fill(52,36,23,65);ellipse(4,10,36,20);
      const ctx=drawingContext,shade=ctx.createRadialGradient(-7,-8,1,2,4,23),base=index?'#f7d66e':'#ff784d';
      shade.addColorStop(0,'#fff5cf');shade.addColorStop(0.25,base);shade.addColorStop(0.7,base);shade.addColorStop(1,'#715244');
      ctx.fillStyle=shade;ctx.beginPath();ctx.arc(0,0,18,0,TWO_PI);ctx.fill();
      push();ctx.beginPath();ctx.arc(0,0,17,0,TWO_PI);ctx.clip();rotate(this.roll[index]);stroke(255,248,214,170);strokeWeight(5);line(-18,0,18,0);pop();
      noFill();stroke('#66503a');strokeWeight(2);circle(0,0,36);stroke('#f5ead2');strokeWeight(1);circle(0,0,40);pop();
    },
    draw(M){
      image(this.backdrop,0,0);
      this.rail(this.feed);this.rail(this.catchFloor);
      stroke('#9f987e');strokeWeight(3);line(this.catchWall.seg.x1,this.catchWall.seg.y1,this.catchWall.seg.x2,this.catchWall.seg.y2);
      // A slotted fork catches the large starter ball while the thin tiles pass between tines.
      stroke('#bcc1af');strokeWeight(3);line(430,292,430,331);line(424,294,424,311);line(436,294,436,311);
      for(const b of this.platforms)this.rail(b);
      let toppled=0;
      for(const b of this.tiles){
        const falling=Math.abs(b.angle)>0.4;
        if(falling){toppled++;if(b.fellAt===undefined)b.fellAt=M.frame;}
        const last=b===this.tiles[this.tiles.length-1];
        push();translate(b.position.x,b.position.y);rotate(b.angle);
        fill(last?'#477c8b':'#f4edda');stroke(last?'#315b68':'#9a8974');strokeWeight(1.4);rect(-b.size.w/2,-b.size.h/2,b.size.w,b.size.h,2);
        stroke(last?'#eacb82':'#cfc3a9');strokeWeight(1);line(-b.size.w/2+2,-b.size.h/2+3,-b.size.w/2+2,b.size.h/2-3);
        if(last){noStroke();fill('#e8d49b');rect(-b.size.w/2+2,-22,b.size.w-4,5,1);rect(-b.size.w/2+2,17,b.size.w-4,5,1);}
        else{
          stroke('#867964');line(-b.size.w/2+2,0,b.size.w/2-2,0);noStroke();fill('#635747');
          for(let k=0;k<(b.tileIndex%3)+1;k++){circle(0,-14-k*6,2.1);circle(0,14+k*6,2.1);}
        }
        pop();
      }
      // The last hinged book is the air valve's physical striker.
      const last=this.tiles[this.tiles.length-1];fill('#bfa071');stroke('#785a43');strokeWeight(1);circle(1127,634,7);
      for(const b of this.cup){const q=b.seg;stroke('#777b70');strokeWeight(8);line(q.x1,q.y1,q.x2,q.y2);stroke('#dce0cf');strokeWeight(2);line(q.x1,q.y1-2,q.x2,q.y2-2);}
      // Glass-and-brass suction inlet. The air field begins locally at this mouth.
      noFill();stroke('#8a765b');strokeWeight(4);
      line(1188,586,1210,586);line(1188,660,1262,660);line(1210,570,1210,592);line(1210,660,1210,720);
      stroke('#c4c6ab');strokeWeight(2);line(1192,590,1206,590);line(1192,656,1258,656);
      stroke('#b9aa83');strokeWeight(7);line(1188,590,1188,655);stroke('#e4d9ba');strokeWeight(2);line(1186,590,1186,655);
      // Visible mechanical valve changes only when the final book contacts the delivery ball.
      push();translate(1172,575);rotate(this.triggered?HALF_PI:0);stroke(this.triggered?'#4d8c80':'#b56d56');strokeWeight(5);line(-13,0,13,0);pop();
      fill(this.triggered?'#78b39a':'#bb7a60');noStroke();circle(1172,575,7);
      if(this.triggered){
        // Moving chevrons visualize the same upward airflow used by the physics.
        stroke(206,231,213,145);strokeWeight(1.5);
        for(let k=0;k<10;k++){const y=610-((M.frame*13+k*51)%470);line(1230,y+5,1236,y);line(1236,y,1242,y+5);}
        push();translate(1171,458);rotate(M.frame*0.32);stroke('#d8eadb');strokeWeight(3);line(-10,0,10,0);line(0,-10,0,10);pop();
      }
      this.drawBall(this.input,0);this.drawBall(this.output,1);
      this.impacts=this.impacts.filter(q=>M.frame-q.born<12);
      for(const q of this.impacts){const t=(M.frame-q.born)/12;noFill();stroke(215,163,81,140*(1-t));strokeWeight(1.4);circle(q.x,q.y,5+t*25*q.power);}
      noStroke();textFont('monospace');textAlign(RIGHT,CENTER);textSize(10);fill('#86694d');text(toppled+' / 25 DOMINOES',1185,29);
      fill('#6b5342');textSize(9);text(this.triggered?'VALVE OPEN — WHOOSH!':'LAST BOOK OPENS THE AIR VALVE',1185,52);
    },
  });
}
