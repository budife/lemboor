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
  function draw(time) {
    scale = canvas.width/120;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const phase = (time%4)/4;
    const stretch = Math.sin(Math.PI*phase);
    const roll = stretch*stretch;
    const bounce = phase % .5;
    const hop = bounce < .36 ? Math.abs(Math.sin(bounce*Math.PI*2/.36)) * 2.5 * (1-bounce/.36) : 0;
    const bx = 49.6+20.8*roll;
    const dark = document.documentElement.dataset.theme === 'dark';
    const shade = dark ? '#0005' : '#70412426';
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
  let visible = false, frame = 0, last = 0, seconds = 0;
  function tick(now) {
    seconds += last ? Math.min(now-last,50)/1000 : 0;
    last = now;
    draw(seconds);
    frame = requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    last = 0;
    if (!visible || document.hidden) return;
    const ratio = Math.min(devicePixelRatio,3);
    canvas.width = Math.round(300*ratio);
    canvas.height = Math.round(108*ratio);
    draw(reduced.matches ? .28 : seconds);
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(canvas);
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
})();
