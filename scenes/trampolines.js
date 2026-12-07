/* TRAMPOLINES — John Smith — "Ten Seconds of Spring"
 * Spring-assisted membranes propel one ball into gravity-driven arcs until the floor folds open at exactly ten seconds.
 */
{
  const L={
    floorY:535,left:70,right:1170,split:620,openFrame:300,foldFrames:12,
    membranes:[[70,180,70,535],[1170,100,1170,535],[70,65,1170,65],[192,331,376,253],[461,154,635,226],[741,354,897,318],[928,196,1108,236]],
    return:[[55,625,1190,700],[55,180,55,625]],
    restitution:0.99,
    springDensity:0.015, springStiffness:0.06, driveForce:1.52, driveMs:35,
    colors:['#54d9ca','#54d9ca','#99cba5','#ff9b77','#ac9cf1','#f6cc7a','#72c7e9'],
  };
  registerScene({
    name:'trampolines',seed:51,voice:'pluck',pipe:{line:'#b7d0d2',weight:4},
    build(M){
      this.membranes=L.membranes.map((r,i)=>{
        let b;
        if(i<3)b=M.wall(...r,{label:'trampoline'});
        else{
          const dx=r[2]-r[0],dy=r[3]-r[1],len=Math.hypot(dx,dy);
          const x=(r[0]+r[2])/2,y=(r[1]+r[3])/2;
          b=M.add(Bodies.rectangle(x,y,len,12,{angle:Math.atan2(dy,dx),density:L.springDensity,
            frictionAir:0.025,collisionFilter:M.ballOnly,label:'trampoline'}));
          Body.setInertia(b,Infinity);
          b.seg={x1:r[0],y1:r[1],x2:r[2],y2:r[3]};
          b.home={x,y};b.normal={x:dy/len,y:-dx/len};b.halfLength=len/2;
          b.ready=true;b.drive=0;b.fires=0;b.driveNormal={x:0,y:0};
          M.add(Constraint.create({pointA:{x,y},bodyB:b,length:0,
            stiffness:L.springStiffness,damping:0.12}));
        }
        b.memIndex=i;return b;
      });
      this.floor=[M.wall(L.left,L.floorY,L.split,L.floorY,{label:'floor'}),M.wall(L.split,L.floorY,L.right,L.floorY,{label:'floor'})];
      for(const b of [...this.membranes,...this.floor])b.restitution=L.restitution;
      this.returns=L.return.map(r=>M.wall(...r,{label:'return'}));
      this.flashes=new Map();this.rings=[];this.touched=new Set();
      this.backdrop=createGraphics(SPEC.W,SPEC.H);this.paintRoom(this.backdrop);
      this.entryLatch=null;
      this.springHook=e=>this.stepSprings(M,e.delta);
      Events.on(M.engine,'beforeUpdate',this.springHook);
      this.hits=0;this.opened=-1;this.drained=-1;this.removed=false;
    },
    cleanup(M){if(this.springHook)Events.off(M.engine,'beforeUpdate',this.springHook);if(this.backdrop)this.backdrop.remove();this.backdrop=null;},
    hit(M,h){
      if(h.label==='trampoline'||h.label==='floor'){
        this.hits++;if(h.body.memIndex!==undefined)this.touched.add(h.body.memIndex);this.flashes.set(h.body.id,{born:M.frame,power:constrain(h.speed/15,0.1,1)});
        this.rings.push({x:h.x,y:h.y,born:M.frame,power:constrain(h.speed/15,0.1,1)});
        M.note(48+[0,4,7,12,16][this.hits%5],constrain(h.speed/22,0.12,0.45),'pluck');
      }
    },
    // Each short coil pulse acts on a spring-mounted mat, never on the ball.
    // Approach sensors fire once per visit; a real constraint brings the mat home.
    stepSprings(M,dt){
      if(M.state!=='run')return;
      const ball=M.ball.position,v=Body.getVelocity(M.ball);
      if(!this.entryLatch&&ball.x>115){this.entryLatch=M.wall(70,65,70,180,{label:'trampoline'});this.entryLatch.restitution=L.restitution;}
      for(const b of this.membranes.slice(3)){
        const dx=ball.x-b.position.x,dy=ball.y-b.position.y;
        const signed=dx*b.normal.x+dy*b.normal.y;
        const along=Math.abs(dx*(-b.normal.y)+dy*b.normal.x);
        const side=signed>=0?1:-1,nx=b.normal.x*side,ny=b.normal.y*side;
        const closing=(v.x-b.velocity.x)*nx+(v.y-b.velocity.y)*ny;
        if(Math.abs(signed)>110||along>b.halfLength+80)b.ready=true;
        if(b.ready&&Math.abs(signed)>16&&Math.abs(signed)<43&&along<b.halfLength+6&&closing<-1){
          b.drive=L.driveMs;b.driveNormal={x:nx,y:ny};b.ready=false;b.fires++;
        }
        if(b.drive>0){
          Body.applyForce(b,b.position,{x:b.driveNormal.x*L.driveForce,y:b.driveNormal.y*L.driveForce});
          b.drive=Math.max(0,b.drive-dt);
        }
      }
    },
    updateGate(M){
      if(M.frame<L.openFrame)return;
      if(this.opened<0){this.opened=M.frame;M.note(36,0.4,'thunk');}
      const t=Math.min(1,(M.frame-L.openFrame+1)/L.foldFrames),a=t*Math.PI/2;
      for(let i=0;i<2;i++){
        const pivot=i===0?L.left:L.right,half=(L.right-L.left)/4,dir=i===0?1:-1;
        Body.setPosition(this.floor[i],{x:pivot+dir*Math.cos(a)*half,y:L.floorY+Math.sin(a)*half},true);
        Body.setAngle(this.floor[i],dir*a,true);
      }
      if(t===1&&!this.removed){this.floor.forEach(b=>Composite.remove(M.world,b));this.removed=true;}
    },
    paintRoom(g){
      g.background('#122c35');
      // Cached soft lighting, architectural grid, inset floor and observation windows.
      for(let y=0;y<720;y+=3){const t=y/720;g.stroke(16+14*t,36+12*t,45+13*t);g.line(0,y,1280,y);}
      g.stroke(100,170,170,14);g.strokeWeight(1);
      for(let x=90;x<1200;x+=40)g.line(x,105,x,590);
      for(let y=105;y<590;y+=40)g.line(90,y,1160,y);
      g.noFill();g.stroke('#365861');g.strokeWeight(1);g.rect(95,98,1045,L.floorY-145,22);
      // Wall panels follow the four suspended trampolines.
      for(let i=3;i<L.membranes.length;i++){
        const m=L.membranes[i],x=(m[0]+m[2])/2,y=(m[1]+m[3])/2;
        g.noStroke();g.fill(i%2?'#1c3b44':'#203d4b');g.circle(x,y,202);
        g.noFill();g.stroke(i%2?'#355861':'#3c5269');g.circle(x,y,184);
      }
      g.fill('#c2d3c9');g.noStroke();g.textFont('Helvetica');g.textStyle(BOLD);g.textAlign(LEFT,CENTER);g.textSize(31);g.text('BOUNCE ROOM',72,24);
      g.textStyle(NORMAL);g.textFont('monospace');g.textSize(9);g.fill('#8aa9a9');g.text('JOHN SMITH  /  TEN SECONDS OF SPRING',367,26);
      // Number each actual suspended mat, using its own accent color.
      g.textFont('monospace');g.textSize(11);g.noStroke();
      for(let i=3;i<L.membranes.length;i++){
        g.fill(L.colors[i]);g.text(String(i-2).padStart(2,'0'),L.membranes[i][0],L.membranes[i][1]-32);
      }
      g.fill('#5f858c');g.textSize(9);g.text('SPRING ASSIST + GRAVITY',430,458);
      // Open underfloor return gallery: steep enough to carry the drain naturally onward.
      g.fill('#10242c');g.stroke('#36515b');g.strokeWeight(2);g.rect(48,604,1149,108,12);
      g.noStroke();g.fill('#829a9d');g.textSize(10);g.text('DRAIN GALLERY',76,681);g.text('→  NEXT SCENE',1039,616);
      g.stroke('#253c45');g.strokeWeight(22);g.line(60,629,1190,700);
      g.stroke('#0c1d26');g.strokeWeight(15);g.line(60,629,1190,700);
      // Corner brackets, recessed bolts and architectural footings.
      g.stroke('#55767d');g.strokeWeight(3);for(let x of [96,1143]){g.line(x,117,x,99);g.line(x,99,x+(x<600?18:-18),99);}
      g.noStroke();g.fill('#6f8d92');for(let x of [55,1190])for(let y of [612,702])g.circle(x,y,4);
    },
    springBetween(x1,y1,x2,y2){
      const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
      for(const [ink,weight,offset] of [['#0b1b23',5,0],['#a5babe',1.7,-1]]){
        noFill();stroke(ink);strokeWeight(weight);beginShape();vertex(x1+offset,y1);
        for(let i=1;i<8;i++){const t=i/8,k=i%2?3:-3;vertex(x1+dx*t+nx*k+offset,y1+dy*t+ny*k);}
        vertex(x2+offset,y2);endShape();
      }
    },
    membrane(b,color,M,backSign=1){
      const len=Math.hypot(b.seg.x2-b.seg.x1,b.seg.y2-b.seg.y1);
      const f=this.flashes.get(b.id),age=f?M.frame-f.born:100;
      const ring=f?Math.sin(age*0.8)*Math.max(0,1-age/16)*f.power:0;
      push();translate(b.position.x,b.position.y);rotate(b.angle);
      // Support frames stay fixed at their anchors while the driven mat moves.
      const home=b.home||b.position,dx=home.x-b.position.x,dy=home.y-b.position.y;
      const hx=dx*Math.cos(b.angle)+dy*Math.sin(b.angle);
      const hy=-dx*Math.sin(b.angle)+dy*Math.cos(b.angle);
      stroke('#091b25');strokeWeight(8);line(-len/2+hx+4,hy+backSign*25+5,len/2+hx+4,hy+backSign*25+5);
      stroke('#59767e');strokeWeight(6);line(-len/2+hx,hy+backSign*25,len/2+hx,hy+backSign*25);
      stroke('#bed0cf');strokeWeight(1);line(-len/2+hx,hy+backSign*23,len/2+hx,hy+backSign*23);
      for(let x=-len/2+10;x<len/2-5;x+=22)this.springBetween(x,0,x+hx,hy+backSign*21);
      if(b.home){
        noStroke();fill(b.drive>0?'#ffe8a0':'#375d67');rect(hx-16,hy+backSign*25-4,32,8,3);
        fill(b.drive>0?'#fff4d0':color);circle(hx,hy+backSign*25,3);
      }
      stroke('#081e26');strokeWeight(15);line(-len/2+1,5,len/2+1,5);
      stroke(color);strokeWeight(13);line(-len/2,0,len/2,0);
      stroke('#14323b');strokeWeight(7);line(-len/2+4,0,len/2-4,0);
      // Woven diagonal filaments, with a restrained glossy padded edge.
      stroke('#75969d');strokeWeight(0.7);
      for(let x=-len/2+7;x<len/2-5;x+=7){line(x-2,-3,x+2,3);line(x+2,-3,x-2,3);}
      stroke(color);strokeWeight(1.5);line(-len/2+3,-5,len/2-3,-5);
      noStroke();fill('#c8d7d5');circle(-len/2,0,7);circle(len/2,0,7);fill('#4b6770');circle(-len/2,0,2);circle(len/2,0,2);
      if(age<8){noFill();stroke(224,255,239,100*(1-age/12));strokeWeight(2);line(-len/2,-10-ring*2,len/2,-10-ring*2);}
      pop();
    },
    draw(M){
      this.updateGate(M);
      if(M.state==='run'&&M.y>L.floorY+30&&this.drained<0)this.drained=M.frame;
      image(this.backdrop,0,0);
      for(let i=0;i<this.membranes.length;i++)this.membrane(this.membranes[i],L.colors[i],M,i===1||i===2?-1:1);
      if(this.entryLatch)this.membrane(this.entryLatch,L.colors[0],M);
      if(!this.removed)for(const b of this.floor)this.membrane(b,'#f6cc7a',M);
      // Outer hinges remain after the two floor leaves drop clear of the gallery.
      for(const x of [L.left,L.right]){fill('#53757c');stroke('#c2d5d0');strokeWeight(2);circle(x,L.floorY,18);fill('#b9cbca');noStroke();circle(x,L.floorY,5);}
      // The return is a smooth passive chute, beneath the trampoline chamber.
      for(const r of this.returns){stroke('#0b1c24');strokeWeight(14);line(r.seg.x1+2,r.seg.y1+3,r.seg.x2+2,r.seg.y2+3);stroke('#708c91');strokeWeight(8);line(r.seg.x1,r.seg.y1,r.seg.x2,r.seg.y2);stroke('#c1d0cd');strokeWeight(2);line(r.seg.x1,r.seg.y1-3,r.seg.x2,r.seg.y2-3);}
      this.rings=this.rings.filter(q=>M.frame-q.born<14);
      for(const q of this.rings){const t=(M.frame-q.born)/14;noFill();stroke(214,245,221,120*(1-t));strokeWeight(1.5);circle(q.x,q.y,5+t*32*q.power);}
      // A precise frame-based countdown controls the gate only, never the ball.
      const remaining=Math.max(0,(L.openFrame-M.frame)/30),open=M.frame>=L.openFrame;
      noStroke();fill('#0c242d');rect(899,8,279,34,7);fill(open?'#f4d387':'#b9dbd2');textFont('monospace');textAlign(RIGHT,CENTER);textSize(18);text(open?'FLOOR OPEN':remaining.toFixed(2)+' s',1164,25);
      textAlign(LEFT,CENTER);textSize(9);fill('#88a8aa');text(open?'DRAIN RELEASED':'FLOOR RELEASE IN',912,25);
      // A quiet progress rail shows the ten-second interval without chasing lights.
      fill('#304c54');rect(73,L.floorY+63,1094,3,2);fill(open?'#f6cc7a':'#73ccbc');rect(73,L.floorY+63,1094*Math.min(M.frame/L.openFrame,1),3,2);
      textAlign(CENTER,CENTER);textSize(12);fill(open?'#f1d49b':'#9fb9b6');text(open?'OPEN — LET GRAVITY TAKE IT': 'THE FLOOR OPENS AT 10.00 SECONDS',620,L.floorY+49);
      // Do not draw another ball: the template supplies the shared orange marble.
    },
  });
}
