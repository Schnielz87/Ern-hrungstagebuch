// Three original ink landscapes. All geometry is local and deterministic.
function landscape(theme) {
  const [ink,mid,far,sun,paper,lake]=[
    ['#133f38','#427669','#92ad91','#ef804c','#f4f3e3','#c1dacc'],
    ['#4e2733','#a35240','#d69161','#e7653c','#ffead2','#ffd19f'],
    ['#242c51','#494d82','#9695c2','#fff7cc','#ebe8f9','#c9cce9']
  ][theme];
  let seed=8129+theme*177;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const fixed=x=>Math.round(x*10)/10;
  const repeat=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('');
  const dot=(x,y,r,color,o=1)=>`<circle cx="${fixed(x)}" cy="${fixed(y)}" r="${fixed(r)}" fill="${color}" opacity="${fixed(o)}"/>`;
  const path=(d,c,o=1)=>`<path d="${d}" fill="${c}" opacity="${o}"/>`;
  const line=(d,c,w=1,o=1)=>`<path d="${d}" stroke="${c}" fill="none" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
  function ridge(points,base,color,o) {
    // Recursively break up each contour into rocky edges.
    function jagged(x,y,a,b,h) {
      if(a-x<3) return 'L'+fixed(a)+' '+fixed(b);
      const m=(x+a)/2, n=(y+b)/2+(rand()-.5)*h;
      return jagged(x,y,m,n,h*.59)+jagged(m,n,a,b,h*.59);
    }
    let d='M0 '+points[0];
    const step=420/(points.length-1);
    points.slice(1).forEach((v,i)=>{d+=jagged(i*step,points[i],(i+1)*step,v,Math.min(24,step*.42));});
    return path(d+'V'+base+'H0Z',color,o);
  }
  function pine(x,y,size,color) {
    let branches=path('M-3 0L-1-52 2-103 2-49 4 0Z',color);
    for(let i=0;i<15;i++) {
      const t=99-i*5.5;
      const w=fixed((7+i)*(rand()*.5+.8))*(i%2===0?1:-1);
      const q=rand()*6;
      branches+=path(`M0 -${t+5}Q${w*.35} -${t-6} ${w} -${t-5+q}l${-w*.28} 3 ${w*.21} 1 ${-w*.34} 1 ${w*.12} 1L0 -${t-5}Z`,color);
    }
    return `<g transform="translate(${fixed(x)},${fixed(y)}) scale(${fixed(size)/100})">${branches}</g>`;
  }
  function grove(start,end,base,peak,n,col) {
    return repeat(n,i=>{
      const x=start+(end-start)*(i+rand())/n;
      const f=1-i/n;
      return pine(x,base-peak*.34*f,4+peak*f*(.12+rand()*.68),col);
    });
  }
  function boat(x,y,scale) {
    return `<g transform="translate(${x},${y}) scale(${scale})" fill="${ink}">
      <path d="M-25 -5Q-16 0 24-4L16 1H-17Z"/>
      <path d="M-6-4L-4-13Q0-17 2-11L7-4M-8-15L-1-20L5-15Z"/>
      <circle cx="-1" cy="-14" r="2.1"/>
      ${line('M1 -7L22 4',ink,1.3)}
      ${line('M-19 4h26m-12 3h16m6-4h13',mid,1,.6)}
    </g>`;
  }
  function tower(x,y) {
    return `<g transform="translate(${x},${y})" fill="${ink}">
      <path d="M-1 -39V-61H1V-39M-12 1V-12H12V1"/>
      ${repeat(3,i=>`<g transform="translate(0 ${-10-14*i}) scale(${1-i*.17})">
      <path d="M-25 -9Q-18 -5 0 -18Q18 -5 25 -9Q20 -4 12 -3L10 3H-10L-12 -3Q-20 -4 -25 -9Z"/>
      <path fill="${sun}" d="M-7 -3h3v5h-3zM-1 -3h3v5h-3zM5 -3h3v5h-3z"/></g>`)}
    </g>`;
  }
  const facing=theme===1;
  const sx=theme===0?280:theme===1?138:255,sy=theme===2?54:79;
  const disk=theme===2?dot(sx,sy,33,sun)+dot(sx+12,sy-7,29,paper):dot(sx,sy,44,sun);
  const stars=theme===2?repeat(36,()=>dot(rand()*420,rand()*94+8,.45+rand(),mid,.35)):'';
  const birds=repeat(5,i=>`<g transform="translate(${(facing?266:128)+i*15} ${fixed([49,42,55,33,40][i]+theme*9)}) scale(${[.65,.95,.46,.74,.5][i]})">
    ${path('M-11-3Q-4-3 0 1Q3-5 12-6Q4-3 0 4Q-4 0-11-3Z',ink,.87)}</g>`);
  const hills=`<g transform="${facing?'translate(420 0) scale(-1 1)':'translate(0 0)'}">
    ${ridge([83,53,75,60,101,93,123,93,98,68,82,44,72],166,far,.44)}
    ${ridge([90,68,108,90,121,133,111,125,94,100,61],166,far,.69)}
    ${ridge([122,89,109,91,117,131,129,148,133,113,119,89,80],166,mid,.58)}
    ${path('M0 148Q164 153 212 144T420 152V171H0Z',paper,.46)}
    ${ridge([102,122,134,142,151,154,158,143,139,112,97],167,mid,.84)}
    ${path('M0 170H420V260H0Z','url(#water)')}
    ${path('M0 155Q81 150 139 162L218 167H0ZM420 135Q374 149 342 145L302 159 226 165H420Z',mid,.8)}
    ${path('M0 145Q42 159 82 159L141 171H0ZM420 123L394 133 385 131Q360 156 279 167H420Z',ink,.82)}
  </g>`;
  const ripples=repeat(63,()=>{
    const x=rand()*420,y=166+rand()*84;
    return line(`M${fixed(x)} ${fixed(y)}h${fixed(rand()*48+6)}`,rand()<.52?paper:mid,.4+rand()*.9,.4);
  })+repeat(18,i=>line(`M${fixed(sx-26+rand()*25)} ${fixed(170+i*3.2)}h${fixed(11+rand()*32)}`,sun,1.5,.65));
  const shore=`<g transform="${facing?'translate(420 0) scale(-1 1)':'translate(0 0)'}">
    ${path('M0 137L23 142 44 131 68 139 76 161 107 172 145 185 198 191H0Z',ink)}
    ${grove(-4,138,183,74,21,ink)}
    ${facing?tower(55,139):pine(42,153,112,ink)+pine(70,167,73,ink)}
    ${path('M420 145Q375 162 356 181L319 195 280 201 239 204H420Z',ink,.94)}
    ${grove(425,310,196,54,24,ink)}
    ${pine(392,183,85,ink)}
    ${path('M0 202L28 209 44 218 59 217 98 229 138 232 155 244 187 248H0ZM420 214L391 212 382 223 335 237 297 241 274 248H420Z',ink)}
    ${grove(-4,112,234,64,13,ink)}
    ${grove(424,349,234,39,12,ink)}
  </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 248" preserveAspectRatio="none" focusable="false">
    <defs><linearGradient id="water" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${paper}"/><stop offset="1" stop-color="${lake}"/></linearGradient></defs>
    ${stars}${disk}${birds}${hills}${ripples}${shore}${boat(facing?238:190,216,.83)}
  </svg>`;
}
