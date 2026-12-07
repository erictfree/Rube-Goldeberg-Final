/* CHEESEWORKS — Cameron Allison — "The Great Cheese Delivery"
 * A toy workshop uses a lever, tumbling tiles and a pulley to deliver a mouse's snack.
 */
{
  const L = {
    tracks: [[42,161,620,236],[670,335,155,450],[110,541,595,592],[595,592,1196,670]],
    stops: [[690,165,690,355],[100,345,100,552]],
    lever: {x:225,y:112,length:94},
    domino: {x:326,y:135,count:5,gap:34,h:63,w:16},
    weight: {x:790,y:123,travel:142},
    gate:{x:435,y:345,h:105},
    wheel:{x:530,y:485,r:78},
    cheese:{x:852,startY:424,plateY:548},
  };
  registerScene({
    name: 'cheeseworks', seed: 14, voice:'pluck', pipe:{line:'#184b91',weight:8},
    build(M) {
      // Standalone presentation settings only; preserve shared class playback and music.
      if (!this._standaloneInitialized) {
        this._standaloneInitialized = true;
        if (SCENES.length === 1 && typeof location !== 'undefined') {
          const q = new URLSearchParams(location.search);
          // Silence only the background track, not the template's sound effects.
          Sound.musicOff = true;
          if (Sound.music) Sound.music.pause();
          if (!q.has('scene') && !q.has('capture') && !q.has('debug') && !q.has('end')) {
            M.solo = true;
            this._standalonePresentation = true;
            // Try sound immediately without pausing the machine. If the browser
            // requires a gesture, enable sound and play an audible cue as soon as
            // the context is running; this never starts or restarts the animation.
            if (typeof getAudioContext === 'function') {
              const audio = getAudioContext();
              Sound.unlock();
              if (audio.state !== 'running' && typeof audio.resume === 'function') {
                let announced = false;
                const ready = () => {
                  if (announced || audio.state !== 'running') return;
                  announced = true;
                  if (typeof audio.removeEventListener === 'function') audio.removeEventListener('statechange', ready);
                  if (typeof window.removeEventListener === 'function') window.removeEventListener('click', resume, true);
                  if (M.scene === this) M.note(67,.35,'pluck');
                };
                const resume = () => {
                  if (audio.state === 'running') { ready(); return; }
                  audio.resume().then(ready, () => {});
                };
                if (typeof audio.addEventListener === 'function') audio.addEventListener('statechange', ready);
                if (typeof window.addEventListener === 'function') window.addEventListener('click', resume, true);
                resume();
              }
            }
          }
        }
      }
      this.tracks = L.tracks.map(r=>M.wall(...r,{label:'track'}));
      this.stops = L.stops.map(r=>M.wall(...r,{label:'stop',thickness:22}));
      this.phase=0; this.marks=[]; this.payoffFrame=-999;
      const p=L.lever;
      this.lever=M.add(Bodies.rectangle(p.x,p.y+p.length/2,13,p.length,{label:'lever',density:.00022,frictionAir:.012,collisionFilter:M.ballOnly}));
      M.pin(this.lever,p.x,p.y);
      const d=L.domino, filter={category:8,mask:8,group:0};
      
      this.tiles=Array.from({length:d.count},(_,i)=>M.add(Bodies.rectangle(d.x+i*d.gap,d.y-6-d.h/2,d.w,d.h,{collisionFilter:filter,density:.001,friction:.6,frictionAir:.002,label:'tile'})));
      this.tiles.forEach((t,i)=>M.pin(t,d.x+i*d.gap,d.y-6));
      this.tilePlayed=new Set();
      this.tileStop=M.wall(d.x+(d.count-1)*d.gap+55,77,d.x+(d.count-1)*d.gap+55,140,{collisionFilter:filter,thickness:12});
      const w=L.weight;
      this.weight=M.add(Bodies.rectangle(w.x,w.y,47,51,{collisionFilter:{category:16,mask:0,group:0},label:'weight'}));
      Body.setStatic(this.weight,true);
      const g=L.gate;
      this.gate=M.add(Bodies.rectangle(g.x,g.y,17,g.h,{isStatic:true,label:'gate',collisionFilter:M.ballOnly}));
      const a=L.wheel;
      this.wheel=Body.create({parts:[Bodies.rectangle(a.x,a.y,14,a.r*2),Bodies.rectangle(a.x,a.y,a.r*2,14)], density:.00028,frictionAir:.012,collisionFilter:M.ballOnly,label:'wheel'});
      M.add(this.wheel); M.pin(this.wheel,a.x,a.y);
      this.wheelStart=0; this.wheelTouched=false; this.cheeseReleased=false; this.cheeseY=L.cheese.startY; this.cheeseV=0; this.doorAngle=0;
      this.weightDropped=false; this.gateOpen=false; this.payoff=false;
      if (this._standalonePresentation && Sound.on) M.note(67,.35,'pluck');
    },
    hit(M,h) {
      if(h.label==='lever' && this.phase===0) {this.phase=1; M.note(48,.55,'thunk');}
      if(h.label==='wheel' && this.gateOpen && !this.wheelTouched) {
        this.wheelStart=this.wheel.angle; this.wheelTouched=true; M.note(72,.5,'pluck');
      }
      const power=Math.min(1,Math.max(.12,h.speed/12));
      this.marks.push({x:h.x,y:h.y,frame:M.frame,power});
      if(['track','stop','gate'].includes(h.label)) M.note(h.label==='track'?43:50,.12+.26*power,'thunk');
    },
    update(M) {
      if(this.phase===1 && this.lever.angle<-.65) {
        this.phase=2;
        // The rotating lever releases the cocked spring, transferring stored energy to tile 1.
        Body.setAngularVelocity(this.tiles[0],.045);
        M.note(55,.5,'pluck');
      }
      if(this.phase>=2) for(let i=0;i<this.tiles.length;i++) {
        if(this.tiles[i].angle>.25 && !this.tilePlayed.has(i)) { this.tilePlayed.add(i); M.note(60+i*2,.27,'thunk'); }
      }
      if(this.phase===2 && this.tiles.at(-1).angle>.45) {
        this.phase=3; Body.setStatic(this.weight,false); M.note(48,.55,'whoosh');
      }
      if(this.phase>=3 && !this.weightDropped) {
        // Model the taut pulley cord: gate rises exactly as far as its counterweight drops.
        const travel=Math.min(L.weight.travel,this.weight.position.y-L.weight.y);
        Body.setPosition(this.gate,{x:L.gate.x,y:L.gate.y-travel});
        if(travel>=L.weight.travel) {
          Body.setPosition(this.weight,{x:L.weight.x,y:L.weight.y+L.weight.travel});
          Body.setStatic(this.weight,true); this.weightDropped=true; this.gateOpen=true; M.note(67,.45,'bell');
        }
      }
      // The wheel's displacement pulls a latch. The hinged shelf opens before the cheese falls.
      if(this.wheelTouched && !this.cheeseReleased && Math.abs(this.wheel.angle-this.wheelStart)>.6) {
        this.cheeseReleased=true; M.note(76,.38,'pluck');
      }
      if(this.cheeseReleased) {
        this.doorAngle=Math.min(1.38,this.doorAngle+.16);
        if(this.doorAngle>.8 && !this.payoff) {
          this.cheeseV+=.85; this.cheeseY+=this.cheeseV;
          if(this.cheeseY>=L.cheese.plateY) {
            this.cheeseY=L.cheese.plateY; this.payoff=true; this.payoffFrame=M.frame; M.note(84,.55,'bell');
          }
        }
      }
      this.marks=this.marks.filter(m=>M.frame-m.frame<18);
    },
    draw(M) {
      this.update(M);
      // Bold molded plastic, printed play spaces and a miniature tabletop game board.
      const C={cream:'#c5e887',ink:'#16385d',red:'#f1323c',teal:'#1b9c55',yellow:'#ffd32f',blue:'#1689dd',wood:'#187aca',paper:'#fff9c5'};
      const d=L.domino, g=L.gate, w=L.weight, a=L.wheel, p=L.lever, ch=L.cheese;
      const tileColors=[C.red,C.yellow,C.teal,C.blue,C.red];
      const bolt=(x,y,r=5)=>{
        noStroke();fill('#16385d');circle(x+1,y+2,r*2+2);
        fill('#f6e8bd');circle(x,y,r*2);fill('#ffffff');circle(x-r*.23,y-r*.27,r);
        stroke('#667b91');strokeWeight(1.5);line(x-r*.4,y,x+r*.4,y);
      };
      // Thick highlights and offset shadows make the mechanisms read as molded toy parts.
      const beam=(x1,y1,x2,y2,col,th=12)=>{
        strokeCap(ROUND);stroke(31,70,55,42);strokeWeight(th+7);line(x1+5,y1+7,x2+5,y2+7);
        stroke(C.ink);strokeWeight(th+5);line(x1,y1,x2,y2);
        stroke(col);strokeWeight(th);line(x1,y1,x2,y2);
        stroke(255,255,255,155);strokeWeight(Math.max(2,th*.22));line(x1-1,y1-th*.23,x2-1,y2-th*.23);
        stroke(0,30,65,55);strokeWeight(Math.max(2,th*.15));line(x1+1,y1+th*.27,x2+1,y2+th*.27);
      };
      const plastic=(x,y,width,height,col,r=7)=>{
        noStroke();fill(25,56,55,50);rect(x+4,y+5,width,height,r);
        stroke(C.ink);strokeWeight(2.5);fill(col);rect(x,y,width,height,r);
        noStroke();fill(255,255,255,135);rect(x+3,y+3,Math.max(2,width-6),Math.min(6,height*.15),3);
        fill(0,35,78,45);rect(x+3,y+height-7,Math.max(2,width-6),4,2);
      };
      const cord=(pts)=>{
        noFill();stroke('#384764');strokeWeight(5);strokeJoin(ROUND);beginShape();
        for(const q of pts) vertex(q[0],q[1]);endShape();
        stroke('#f9e1a3');strokeWeight(2);beginShape();
        for(const q of pts) vertex(q[0],q[1]);endShape();
      };
      const pulley=(x,y,r=15)=>{
        noStroke();fill(20,55,40,45);circle(x+4,y+4,r*2+4);
        fill(C.red);stroke(C.ink);strokeWeight(3);circle(x,y,r*2);
        fill('#f98542');stroke('#b4253a');strokeWeight(2);circle(x,y,r*1.4);
        noStroke();fill(255,255,255,170);ellipse(x-r*.25,y-r*.35,r*.65,r*.3);bolt(x,y,4);
      };
      const tag=(n,x,y,active)=>{
        noStroke();fill(21,53,47,50);circle(x+3,y+4,28);
        fill(active?C.yellow:'#fff9db');stroke(C.ink);strokeWeight(2);circle(x,y,28);
        noStroke();fill(C.ink);textFont('Arial');textStyle(BOLD);textSize(16);textAlign(CENTER,CENTER);text(n,x,y+1);
      };
      // Raised board edge, bright grass field and a winding route of printed game spaces.
      background('#78b94c');
      noStroke();fill('#487e35');rect(8,11,1264,704,24);
      fill('#bbdf78');stroke('#347a47');strokeWeight(4);rect(7,6,1267,699,24);
      noStroke();fill('#d4ed98');rect(17,15,1245,678,20);
      // Subtle oversized printed circles and tiny grass accents keep the board lively.
      for(let y=39;y<688;y+=35) for(let x=23;x<1250;x+=35){
        noStroke();fill(93,160,69,35);circle(x+(y%2)*5,y,3);
      }
      noFill();stroke('#a4cb65');strokeWeight(2);rect(24,23,1230,664,18);
      // Distinct, original decorative board-game spaces on the base (not collision objects).
      const spaces=[[55,635],[99,635],[143,635],[187,635],[231,635],[275,635],[319,635],[363,635],[407,635],[451,635],[495,635],[539,635],[583,658],[627,676],[671,676],[715,676],[759,676],[803,676],[847,676],[891,676],[935,676],[979,676],[1023,676],[1067,676],[1111,676],[1155,676],[1163,630],[1163,586],[1163,542],[1163,498],[1163,454],[1143,410],[1105,378],[1067,346],[1029,314],[991,282],[953,250],[915,218]];
      push(); noFill();stroke('#98ba60');strokeWeight(36);strokeCap(ROUND);beginShape();for(const q of spaces) vertex(q[0],q[1]);endShape();
      for(let i=0;i<spaces.length;i++){
        const [x,y]=spaces[i];stroke('#ffffff');strokeWeight(2);fill([C.yellow,C.red,C.blue,C.teal][i%4]);circle(x,y,30);
        noStroke();fill(255,255,255,130);ellipse(x-4,y-5,11,5);
      }pop();
      // A compact, original game logo with chunky, brightly colored lettering.
      push();translate(869,38);
      noStroke();fill(25,65,60,50);rect(5,7,294,103,20);
      stroke('#174a92');strokeWeight(4);fill('#248de1');rect(0,0,294,103,20);
      fill('#fff9c5');stroke('#174a92');strokeWeight(2);rect(10,9,274,85,14);
      noStroke();textFont('Arial');textStyle(BOLD);textAlign(CENTER,CENTER);
      fill('#174a92');textSize(29);text('CHEESE',147,32);
      fill('#ef343d');textSize(29);text('WORKS!',147,60);
      fill('#36608b');textStyle(NORMAL);textSize(9);text('CAMERON ALLISON',147,82);pop();
      // The end space has its own molded cheese symbol instead of words.
      push();translate(915,218);stroke('#fff7c4');strokeWeight(3);fill('#fbb927');circle(0,0,48);
      stroke('#a46d27');strokeWeight(2);fill('#ffe456');triangle(-15,10,16,10,-3,-17);
      noStroke();fill('#ce9129');circle(0,1,6);circle(8,5,5);circle(-4,-8,5);pop();
      // Chunky blue plastic towers and snap-in bases behind the mechanisms.
      for(const [x,y,h] of [[160,179,107],[615,235,77],[230,435,57],[330,564,82],[760,613,52],[1095,657,21]]) {
        noStroke();fill(25,61,55,45);ellipse(x+5,y+h+8,65,18);
        plastic(x-25,y+h-4,50,13,C.blue,6);
        beam(x,y,x,y+h,C.wood,18);
        for(let yy=y+22;yy<y+h-13;yy+=20){noStroke();fill('#0c579b');ellipse(x,yy,9,5);}
        bolt(x,y+10,4);
      }
      // The release linkage from the last domino to the hanging weight.
      const last=this.tiles.at(-1), lastTip=[last.position.x+Math.sin(last.angle)*d.h/2,last.position.y-Math.cos(last.angle)*d.h/2];
      cord([lastTip,[d.x+(d.count-1)*d.gap+55,82],[w.x,82]]);
      // Gate rope: both ends move opposite distances as the counterweight drops.
      cord([[g.x,this.gate.position.y-g.h/2],[g.x,164],[w.x-44,164],[w.x-44,82],[w.x,82],[w.x,this.weight.position.y-26]]);
      pulley(g.x,164,14);pulley(w.x-44,164,12);pulley(w.x-44,82,12);pulley(w.x,82,13);
      // Domino shelf, spring latch and physical tiles.
      beam(d.x-23,d.y,d.x+(d.count-1)*d.gap+62,d.y,C.wood,12);
      const stopX=d.x+(d.count-1)*d.gap+55;
      beam(stopX,77,stopX,140,C.wood,9);
      push();noFill();stroke(C.ink);strokeWeight(3);beginShape();
      for(let i=0;i<11;i++) vertex(288+i*3,117+(i%2?9:-9));endShape();pop();
      for(let i=0;i<this.tiles.length;i++){
        const b=this.tiles[i];push();translate(b.position.x,b.position.y);rotate(b.angle);rectMode(CENTER);
        rectMode('corner');plastic(-d.w/2,-d.h/2,d.w,d.h,tileColors[i],4);stroke(C.paper);strokeWeight(1.5);line(-5,0,5,0);noStroke();fill(C.paper);
        circle(0,-17,5);circle(0,13,5);circle(0,22,5);pop();
      }
      // Tracks and bumpers, drawn to match collision geometry.
      for(let i=0;i<this.tracks.length;i++){const b=this.tracks[i].seg;beam(b.x1,b.y1,b.x2,b.y2,i===1?C.yellow:'#ff8b26',12);}
      for(const b of this.stops){const q=b.seg;beam(q.x1,q.y1,q.x2,q.y2,C.red,22);for(let y=q.y1+18;y<q.y2;y+=29)bolt(q.x1,y,4);}
      // Lever pivot and arm (the physical body rotates freely).
      beam(p.x,61,p.x,p.y,C.wood,13);bolt(p.x,66);
      const crankAngle=this.lever.angle;
      cord([[p.x+Math.cos(crankAngle)*21,p.y+Math.sin(crankAngle)*21],[275,117],[288,117]]);
      push();translate(this.lever.position.x,this.lever.position.y);rotate(this.lever.angle);rectMode(CENTER);
      rectMode('corner');plastic(-6.5,-p.length/2,13,p.length,C.red,6);rectMode(CENTER);
      fill(C.yellow);rect(0,p.length/2-14,13,25,5);pop();bolt(p.x,p.y,11);
      // Counterweight and gate rail.
      noFill();stroke('#2682c1');strokeWeight(7);rect(w.x-36,w.y-34,72,w.travel+68,14);
      const wp=this.weight.position;
      push();translate(wp.x,wp.y);rectMode('corner');plastic(-23.5,-25.5,47,51,C.blue,7);
      noStroke();fill('#9ed8ff');circle(0,0,17);fill('#174a92');triangle(-7,-3,7,-3,0,7);pop();
      noFill();stroke('#2376bd');strokeWeight(5);rect(g.x-16,147,32,253,9);
      push();translate(this.gate.position.x,this.gate.position.y);rectMode(CENTER);fill(this.gateOpen?C.teal:C.red);stroke(C.ink);strokeWeight(3);rect(0,0,17,g.h,5);
      for(let y=-40;y<45;y+=18){stroke(C.paper);strokeWeight(2);line(-5,y+7,5,y-4);}pop();
      // The ball-driven four-spoke turnstile. Its axle winds a separate release cord.
      beam(a.x,a.y-85,a.x,a.y,C.wood,12);
      const wheelAngle=this.wheel.angle;
      const pull=this.wheelTouched?Math.min(24,Math.abs(wheelAngle-this.wheelStart)*30):0;
      cord([[a.x,a.y-10],[a.x+90,397],[ch.x-31-pull,397],[ch.x-31,443]]);
      pulley(a.x+90,397,13);
      push();translate(a.x,a.y);rotate(wheelAngle);
      for(let i=0;i<4;i++){push();rotate(i*Math.PI/2);beam(0,0,0,-a.r+3,i%2?C.yellow:C.red,14);pop();}
      fill(C.teal);stroke(C.ink);strokeWeight(3);circle(0,0,42);fill('#8de449');circle(0,0,29);bolt(0,0,9);pop();
      // Snack station: a hinged trapdoor drops cheese onto a little serving dish.
      beam(ch.x-45,353,ch.x-45,445,C.wood,12);beam(ch.x+45,353,ch.x+45,445,C.wood,12);
      beam(ch.x-45,353,ch.x+45,353,C.teal,12);bolt(ch.x-45,353);bolt(ch.x+45,353);
      push();translate(ch.x-34,445);rotate(this.doorAngle);
      beam(0,0,68,0,C.red,12);bolt(0,0,5);pop();
      // Cheese wedge with holes; no borrowed game artwork.
      push();translate(ch.x,this.cheeseY);stroke(C.ink);strokeWeight(2.5);
      fill('#ffe642');triangle(-23,13,24,13,-8,-24);
      fill('#f9a621');quad(-23,13,24,13,24,23,-23,23);
      fill('#d98d23');noStroke();circle(-8,3,9);circle(9,6,7);circle(-7,-10,7);
      fill('#fff5a4');ellipse(-15,8,5,3);ellipse(-10,-14,4,3);pop();
      // Plinth, plate and a mouse awaiting its snack.
      noStroke();fill(38,55,69,30);ellipse(930,578,264,20);
      plastic(808,572,246,15,C.blue,7);
      fill('#f02f49');stroke(C.ink);strokeWeight(2);ellipse(ch.x,570,76,15);fill('#ffb8bb');ellipse(ch.x,567,60,9);
      const bob=this.payoff && M.state!=='done'?Math.sin((M.frame-this.payoffFrame)*.24)*2.5:0;
      push();translate(955,538+bob);
      noFill();stroke('#7b3597');strokeWeight(8);bezier(27,17,65,28,82,-11,66,-21);
      stroke(C.ink);strokeWeight(2.5);fill('#9952dc');ellipse(13,10,71,51);
      fill('#b474ef');ellipse(-26,-3,58,49);
      fill('#a864e5');circle(-11,-24,29);fill('#f6ace5');circle(-11,-24,18);
      fill('#a864e5');circle(-42,-26,27);fill('#f6ace5');circle(-42,-26,17);
      fill('#d6a5ff');ellipse(-38,7,31,22);fill(C.ink);circle(-41,-7,5);circle(-53,4,7);
      strokeWeight(1.5);line(-47,6,-65,1);line(-47,8,-66,12);
      fill('#cc8bed');ellipse(2,31,21,8);ellipse(30,30,21,8);
      noStroke();fill(255,255,255,150);ellipse(3,-3,22,8);ellipse(-31,-14,14,5);pop();
      // The little cheese flag is the final reward, shown without a text label.
      const flagY=this.payoff?Math.max(475,540-(M.frame-this.payoffFrame)*5):540;
      beam(1042,568,1042,flagY,C.blue,7);
      if(this.payoff){stroke(C.ink);strokeWeight(2);fill(C.yellow);quad(1042,flagY,1124,flagY+4,1110,flagY+29,1042,flagY+26);
        fill('#ff9d27');strokeWeight(1.5);triangle(1060,flagY+19,1091,flagY+19,1073,flagY+5);
        noStroke();fill('#c97923');circle(1074,flagY+14,5);circle(1084,flagY+16,4);}
      // Small numbered game tokens, rather than explanatory captions.
      tag('1',190,67,this.phase>=1);
      tag('2',310,46,this.phase>=2);
      tag('3',817,294,this.phase>=3);
      tag('4',463,419,this.wheelTouched);
      tag('5',852,318,this.payoff);
      // Contact rings make the speed of physical impacts readable.
      for(const m of this.marks){const t=(M.frame-m.frame)/18;noFill();stroke(255,255,255,180*(1-t));strokeWeight(3);circle(m.x,m.y,8+(18+32*m.power)*t);}
      if(this.payoff){
        const elapsed=M.frame-this.payoffFrame;
        if(elapsed<36) for(let i=0;i<12;i++){const ang=i*Math.PI/6,r=20+elapsed*2.7;
          stroke(tileColors[i%tileColors.length]);strokeWeight(3);line(ch.x+Math.cos(ang)*r,550+Math.sin(ang)*r,ch.x+Math.cos(ang)*(r+11),550+Math.sin(ang)*(r+11));}
      }
    }
  });
}
