// Draw each sprite on a coarse grid, but move it at display resolution.
(() => {
  const canvas = document.getElementById('playCat');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = {
    k:'#50342f', o:'#ef9747', a:'#ffbc62', b:'#bf6032', w:'#fff4dc',
    p:'#f59386', r:'#b23e56', c:'#ef6674', h:'#ffac99', s:'#ffd587'
  };
  const head = [
    '..kk..........kk..',
    '..kak........kak..',
    '..kpakkkkkkkkapk..',
    '..kppabaaabaaopk..',
    '..koaaabaabaabok..',
    '.koaaaabaaaabaaaak',
    '.kboaaaaaaaaaaaaak',
    'kooaaoaaaaawaaaaak',
    'kboaaaaaaawwwaaaak',
    'koaaaaaaawwwwwaaak',
    'kowwppaawwwwwaappk',
    '.kwwwwwwwwwwwwwwk.',
    '..kkwwwwwwwwwwkk..',
    '....kkkkkkkkkk....'
  ];
  const body = [
    '....kkkkkkkkkk......',
    '..kkaaabaaabaakk....',
    '.kaoaaabaaabaaaakk..',
    'kaoaaaabaaaaaaaaaak.',
    'kboaaaaaaaaaaaaawwk.',
    'koaaaakkoaaaaaawwwk.',
    'koaaakaaaaooaawwwwk.',
    'kboookoaaaoooowwwwk.',
    '.kooookoowwwkkkkwwk.',
    '..kkkoookwwwk..kwwk.',
    '.....kkkkkkkk..kkkk.'
  ];
  const ball = [
    '...rrrr...', '..rchhcr..', '.rchccrcr.', 'rchccrcccr', 'rhccrcchcr',
    'rccrccchcr', 'rcrccchrcr', '.rccchrcr.', '..rcccrr..', '...rrrr...'
  ];
  const paw = ['.kkkkkk.', 'koaaawwk', 'kooowwwk', '.kkkkkk.'];
  let scale, colors = palette;
  const pixel = (color,x,y,w=1,h=1) => {
    ctx.fillStyle = colors[color] || color;
    const left = Math.round(x*scale), top = Math.round(y*scale);
    ctx.fillRect(left,top,Math.round((x+w)*scale)-left,Math.round((y+h)*scale)-top);
  };
  function sprite(rows,x,y) {
    rows.forEach((row,j) => {
      for (let i=0;i<row.length;i++) if (row[i]!=='.') pixel(row[i],x+i,y+j);
    });
  }
  function star(x,y,size) {
    pixel('s',x-size,y,1+2*size,1);
    pixel('s',x,y-size,1,1+2*size);
    pixel('w',x,y);
  }
  const silver = {...palette, k:'#343344', a:'#bdc9d5', o:'#899bad', b:'#637088', w:'#fffaf1'};
  function drawCat(time,phase,roll,shade,right) {
    const offset = right ? 1.35 : 0;
    colors = right ? silver : palette;
    ctx.save();
    ctx.translate((right ? 128 : -8)*scale, 3.5*scale);
    ctx.scale(right ? -.9 : .9,.9);
    const pulse = Math.pow(Math.cos(Math.PI*phase),36);
    const breath = Math.sin(time*3.14)*.42;
    pixel(shade,23,35,37,1);
    pixel(shade,29,36,25,1);
    // A curved, striped tail with a white tip.
    const tail = Array.from({length:17},(_,i)=>{
      const u = i/16;
      return [31-14*u+3*Math.sin((time+offset)*2.5+u)*u,29+2*Math.sin(Math.PI*u)-u*u*(12+4*Math.cos((time+offset)*2.5))];
    });
    tail.forEach(([x,y])=>pixel('k',x-2,y-2,5,5));
    tail.forEach(([x,y],i)=>pixel(i>13?'w':i%5<2?'b':'o',x-1,y-1,3,3));
    sprite(body,28,24);
    pixel('o',45,29,7,3);
    sprite(paw,45,31);
    sprite(paw,47+pulse*6,29-2*Math.sin(phase*Math.PI*2)*pulse);
    const hx = 39+pulse*1.5+roll, hy = 14+breath+2*pulse;
    sprite(head,hx,hy);
    const blink = (time+offset)%3.3>3.13;
    for (const x of [7,14]) {
      pixel('k',hx+x,hy+8,2,blink?1:2);
      if (!blink) pixel('w',hx+x+1,hy+8);
    }
    pixel('k',hx+10,hy+10,2);
    pixel('p',hx+10,hy+10);
    pixel('k',hx+11,hy+11);
    pixel('k',hx-1,hy+10,4);
    pixel('k',hx,hy+12,3);
    pixel('k',hx+17,hy+10,3);
    pixel('k',hx+17,hy+12,2);
    ctx.restore();
    colors = palette;
  }
  function play(time,shade) {
    const phase = (time%4)/4;
    const stretch = Math.sin(Math.PI*phase);
    const roll = stretch*stretch;
    const bounce = phase % .5;
    const hop = bounce < .36 ? Math.abs(Math.sin(bounce*Math.PI*2/.36)) * 2.5 * (1-bounce/.36) : 0;
    const bx = 49.6+20.8*roll;
    pixel(shade,bx-5,35,10,1);
    for (const x of [7,11,17,78,105,110]) pixel(shade,x,35,x%3+1,1);
    drawCat(time,phase,roll,shade,false);
    drawCat(time,(phase+.5)%1,1-roll,shade,true);
    // Loose yarn and a rolling ball that unwinds then springs back.
    for (let x=46;x<bx;x++) pixel('c',x,34+Math.round(Math.sin((x-46)*.54)*roll));
    // Rotate the yarn pattern within the outline so adjacent pixels share edges.
    const cos = Math.cos(roll*5.8), sin = Math.sin(roll*5.8);
    ball.forEach((row,j) => {
      for (let i=0;i<row.length;i++) {
        if (row[i] === '.') continue;
        const x = i-4.5, y = j-4.5;
        const col = Math.floor(5+x*cos+y*sin), line = Math.floor(5+y*cos-x*sin);
        const color = ball[line]?.[col];
        pixel(!color || color === '.' || x*x+y*y>19 ? 'r' : color,bx+i-5,25-hop+j);
      }
    });
    if (phase<.21) star(50+phase*16,22-phase*22,phase<.13?1.5:.6);
    if (roll>.78) star(bx-2,22+Math.sin(time*5),1);
  }
  const tuxedo = {...palette,k:'#282333',a:'#545166',o:'#413e50',b:'#292739',w:'#ffefcf'};
  const cream = {...palette,k:'#594032',a:'#fff1cc',o:'#e6bc86',b:'#a76845',w:'#fffaf0'};
  const profile = [
    '...kk.....kk..',
    '...kak...kak..',
    '...kpkkkkapk..',
    '..koaaaoaaak..',
    '.koaaaaaaaook.',
    '.kbaaaaaakwwk.',
    '.koaaaaaakwwpk',
    '..koaaaawwwwwk',
    '...kkwwwwwwkk.',
    '.....kkkkkk...'
  ];
  const back = [
    '...kkkkkkkkkkk...',
    '..koaaaaaaaaoakk.',
    '.koaaaaaaaaaaaawk',
    'koaaaaaaaaaaaaawk',
    'koaaaaaaooaaaawwk',
    '.kooooookkoowwwk.',
    '..kkkkkk..kkkkk..'
  ];
  // Each kitten turns on its own cue. The trailing kitten gets a head start on the return.
  function chase(time,width,shade,second) {
    colors = second ? cream : tuxedo;
    const pace = Math.max(1, Math.min(2, 340/width));
    const t = (time*pace + (second ? .12 : 0)) % 16;
    const half = t % 8;
    const u = Math.min(1,half/6.7);
    const along = .5 - .5*Math.cos(Math.PI*u);
    const travel = t<8 ? along : 1-along;
    const direction = (t<8 ? 1 : -1)*(half<7.32 ? 1 : -1);
    const gap = Math.min(56,width*.26);
    const x = 23+(second ? gap : 0)+(width-46-gap)*travel;
    const speed = Math.sin(u*Math.PI);
    const gait = (along*width/25 + (second ? .4 : 0))*Math.PI*2;
    const stride = Math.sin(gait)*Math.min(1,speed*3);
    const jump = Math.max(0,1-((half-(second?2.9:3.7))/.45)**2);
    const rise = 2*stride*stride + 9*jump;
    const crouch = half>6.7 ? Math.sin((half-6.7)*Math.PI/1.3)**2 : 0;
    ctx.save();
    ctx.translate(Math.round(x*scale),Math.round(32*scale));
    ctx.scale(direction,1);
    pixel(shade,-12,0,23,1);
    ctx.translate(0,-Math.round(rise*scale));
    // Paired legs extend and tuck through the gallop.
    for (const side of [-1,1]) {
      const base = side*6;
      const reach = side*(stride*4+jump*3);
      for (let j=0;j<5;j++) {
        const dx = base + reach*j/4;
        pixel('k',dx-2,-7+j,5,3);
        pixel('o',dx-1,-7+j,3,2);
      }
      pixel('w',base+reach,-2,3,1);
    }
    for (let i=0;i<12;i++) {
      const y = -7 - Math.round(i*.53 + 2*Math.sin(time*4+i*.3)*i/11);
      pixel('k',-8-i,y-2,3,4);
      pixel(i>8?'w':i%4<2?'o':'b',-7-i,y-1,2,2);
    }
    sprite(back,-9,-10+crouch);
    pixel(second?'#458979':'#db6266',5,-11+crouch,4,3);
    sprite(profile,2,-18+2*crouch);
    pixel('k',11,-13+2*crouch,1,2);
    if (!second) pixel('s',11,-13+2*crouch);
    if (jump>.35) star(-13,-18,1);
    ctx.restore();
    colors = palette;
  }
  function draw(time) {
    const width = canvas.width / scale;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const dark = document.documentElement.dataset.theme === 'dark';
    const shade = dark ? '#ffffff26' : '#70412430';
    for (let x=4;x<width-3;x+=7) pixel(shade,x,33,4,1);
    for (const fraction of [.06,.27,.74,.94]) {
      const x = Math.round(width*fraction);
      pixel('#80955d',x,30,1,3);
      pixel('#80955d',x-2,31,2);
      pixel('#80955d',x+1,30,2);
      pixel(fraction<.5?'#e88873':'#dda54c',x-1,28,3,2);
      pixel('w',x,28);
    }
    chase(time,width,shade,false);
    chase(time,width,shade,true);
    ctx.save();
    ctx.translate(Math.round((width/2-60)*scale),Math.round(29*scale));
    play(time,shade);
    ctx.restore();
  }
  const interval = 1000/30;
  let visible = false, frame = 0, last = 0, seconds = 0;
  function tick(now) {
    if (!last) last = now;
    const elapsed = now-last;
    if (elapsed >= interval) {
      const step = elapsed - elapsed%interval;
      last += step;
      seconds += Math.min(step,100)/1000;
      draw(seconds);
    }
    frame = requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    last = 0;
    const ratio = Math.min(devicePixelRatio,3);
    canvas.width = Math.round(canvas.clientWidth*ratio);
    canvas.height = Math.round(canvas.clientHeight*ratio);
    scale = canvas.height/70;
    draw(reduced.matches ? 1.6 : seconds);
    if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
  }
  new ResizeObserver(refresh).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(canvas);
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
})();
