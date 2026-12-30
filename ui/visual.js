// Local, perceptual image comparison. No uploads, model, or semantic labels.
const Visual = (() => {
  const N = 64, grid = 8, cell = N / grid;
  const clamp = x => Math.min(1, Math.max(0, x));
  const rgb = Array.from({length:256}, (_, n) => {
    const x = n / 255;
    return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
  });
  function describe(image) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = N;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, N, N);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, N, N);
    const data = ctx.getImageData(0, 0, N, N).data;
    const light = new Float32Array(N*N), hist = new Float32Array(6*5*5);
    const layout = new Float32Array(64*4), edges = new Float32Array(16*8);
    let mean = 0, sq = 0;
    for (let y=0, i=0; y<N; y++) for (let x=0; x<N; x++, i++) {
      const r=rgb[data[4*i]], g=rgb[data[4*i+1]], b=rgb[data[4*i+2]];
      const l=Math.cbrt(.412221*r+.536333*g+.051446*b);
      const m=Math.cbrt(.211903*r+.6807*g+.107397*b);
      const s=Math.cbrt(.088303*r+.281719*g+.629978*b);
      const L=.210454*l+.793618*m-.004072*s, A=1.977998*l-2.428592*m+.450594*s, B=.025904*l+.782772*m-.808676*s;
      light[i]=L; mean+=L; sq+=L*L;
      const idx=((y>>3)*grid+(x>>3))*4;
      layout[idx]+=L/64; layout[idx+1]+=A/64; layout[idx+2]+=B/64;
      // Trilinear interpolation in OKLab avoids abrupt changes at bin boundaries.
      const u=clamp(L)*4.9999, v=clamp(.5+A*2.3)*3.9999, w=clamp(.5+B*2.3)*3.9999;
      const h=(u|0)*25+(v|0)*5+(w|0), f=u%1, j=v%1, k=w%1;
      for (let a=0;a<2;a++) for (let b=0;b<2;b++) {
        const t=(a?f:1-f)*(b?j:1-j)/(N*N);
        hist[h+a*25+b*5]+=t*(1-k);
        hist[h+a*25+b*5+1]+=t*k;
      }
    }
    mean/=N*N;
    const spread=Math.sqrt(Math.max(0,sq/(N*N)-mean*mean));
    let energy=0;
    for (let y=1;y<N-1;y++) for (let x=1;x<N-1;x++) {
      const i=y*N+x, dx=light[i+1]-light[i-1], dy=light[i+N]-light[i-N];
      const mag=Math.max(0,Math.hypot(dx,dy)-.012);
      const angle=(Math.atan2(dy,dx)*8/Math.PI+8)%8, t=angle%1;
      const group=((y>>4)*4+(x>>4))*8;
      edges[group+(angle|0)]+=mag*(1-t);
      edges[group+((angle+1)&7)]+=mag*t;
      layout[((y>>3)*grid+(x>>3))*4+3]+=mag/64;
      energy+=mag;
    }
    if (energy) for(let i=0;i<edges.length;i++) edges[i]/=energy;
    return {hist,layout,edges,mean,spread,energy:energy/(N*N),
      ratio:(image.naturalWidth||image.width)/(image.naturalHeight||image.height)};
  }
  function affinity(a,b) {
    let sum=0;
    for(let i=0;i<a.length;i++) sum+=Math.sqrt(a[i]*b[i]);
    return clamp(sum);
  }
  function compare(a,b) {
    const color=affinity(a.hist,b.hist)**2;
    const strength=Math.exp(-Math.abs(Math.log((a.energy+.009)/(b.energy+.009))));
    const texture=strength*(a.energy+b.energy ? affinity(a.edges,b.edges)**4 : 1);
    const ratio=Math.exp(-Math.abs(Math.log(a.ratio/b.ratio)));
    let layout=0;
    // A one-cell translation accommodates near crops and shifted subjects.
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
      let cost=0, weight=0;
      for(let y=Math.max(0,-dy);y<grid-Math.max(0,dy);y++)
        for(let x=Math.max(0,-dx);x<grid-Math.max(0,dx);x++) {
          const i=(y*grid+x)*4, j=i+(dy*grid+dx)*4;
          const p=a.layout, q=b.layout;
          const d=(p[i]-a.mean)/(.06+a.spread)-(q[j]-b.mean)/(.06+b.spread);
          const w=1+.4*Math.min(1,(p[i+3]+q[j+3])*5);
          cost+=w*(.92*Math.abs(d)+1.8*Math.abs(p[i]-q[j])+
            2.5*(Math.abs(p[i+1]-q[j+1])+Math.abs(p[i+2]-q[j+2]))+
            .5*Math.abs(Math.log((.025+p[i+3])/(.025+q[j+3]))));
          weight+=w;
        }
      layout=Math.max(layout,Math.exp(-cost/weight-.07*(Math.abs(dx)+Math.abs(dy))));
    }
    const score=clamp(.30*color+.45*layout+.19*texture+.06*ratio);
    return {score,color,layout,texture};
  }
  return Object.freeze({describe,compare});
})();
