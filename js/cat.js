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
  function drawCat(time,angle,shade,gray) {
    const offset = gray ? 1.35 : 0;
    const direction = Math.cos(angle) >= 0 ? 1 : -1;
    const x = (gray ? 79 : 41) + 20*Math.sin(angle);
    const stride = Math.sin(time*17 + offset);
    const leap = Math.pow(Math.abs(Math.sin(angle)),18);
    const lift = 1.8*stride*stride + 7*leap;
    colors = gray ? silver : palette;
    ctx.save();
    ctx.translate(x*scale,35*scale);
    ctx.scale(direction*.77,.77);
    ctx.translate(-37*scale,-37*scale);
    pixel(shade,23,37,34,1);
    pixel(shade,29,38,22,1);
    ctx.translate(0,-lift*scale);
    if (leap > .6) star(47,9,1.3);
    // A curved, striped tail with a white tip.
    const tail = Array.from({length:17},(_,i)=>{
      const u = i/16;
      return [31-14*u+3*Math.sin((time+offset)*2.5+u)*u,29+2*Math.sin(Math.PI*u)-u*u*(12+4*Math.cos((time+offset)*2.5))];
    });
    tail.forEach(([x,y])=>pixel('k',x-2,y-2,5,5));
    tail.forEach(([x,y],i)=>pixel(i>13?'w':i%5<2?'b':'o',x-1,y-1,3,3));
    pixel('o',42,31,11,3);
    pixel('o',28,31,7,3);
    sprite(paw,31+5*stride,33);
    sprite(paw,43-5*stride,33);
    sprite(body,28,24);
    pixel('o',45,29,7,4);
    sprite(paw,30-6*stride,33-Math.max(0,stride)*2);
    sprite(paw,45+6*stride,33-Math.max(0,-stride)*2);
    const hx = 39+stride, hy = 14+Math.cos(time*17+offset)*.7;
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
    const shade = document.documentElement.dataset.theme === 'dark' ? '#0005' : '#70412426';
    for (const x of [7,11,17,78,105,110]) pixel(shade,x,35,x%3+1,1);
    // The cats turn at opposite ends of each dash, swapping who leads.
    const angle = time*Math.PI/2.35;
    drawCat(time,angle+.12,shade,false);
    drawCat(time,angle-.12,shade,true);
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
    canvas.width = Math.round(300*ratio);
    canvas.height = Math.round(108*ratio);
    draw(reduced.matches ? .28 : seconds);
    if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(canvas);
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
})();
