'use strict';
const NS = 'http://www.w3.org/2000/svg';

// ── STATE ──────────────────────────────────
const S = {
  cities:[], algo:'nn', steps:[], cur:-1,
  playing:false, interval:null, speed:5,
  cityN:6, bound:1000, ops:0,
  finalCost:null, isExact:false
};

// ── MATH ──────────────────────────────────
const d = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
function tourCost(t,cities){
  let c=0;
  for(let i=0;i<t.length-1;i++) c+=d(cities[t[i]],cities[t[i+1]]);
  return c;
}
function tourCostClosed(t,cities){ return tourCost(t,cities)+d(cities[t[t.length-1]],cities[t[0]]); }
function fact(n){let r=1;for(let i=2;i<=n;i++)r*=i;return r;}

function* heapPerms(a){
  const n=a.length,c=new Array(n).fill(0);
  yield[...a];let i=0;
  while(i<n){
    if(c[i]<i){
      if(i%2===0)[a[0],a[i]]=[a[i],a[0]];else[a[c[i]],a[i]]=[a[i],a[c[i]]];
      yield[...a];c[i]++;i=0;
    }else{c[i]=0;i++;}
  }
}

// ── CITY MANAGEMENT ──────────────────────
function genRandom(){
  const n=S.cityN,pad=65;
  S.cities=Array.from({length:n},(_,i)=>({x:pad+Math.random()*(800-2*pad),y:pad+Math.random()*(500-2*pad),id:i}));
  resetVis();drawInitial();
}
// genN — alternating inner/outer ring layout.
// GUARANTEES NN creates crossing edges (zigzag between rings)
// so 2-opt always finds real improvements → clearly different costs.
function altRing(n, cx, cy, rx, ry){
  return Array.from({length:n},(_,i)=>{
    const angle=2*Math.PI*i/n - Math.PI/2;
    const rFrac = i%2===0 ? 1.0 : 0.38; // outer / inner
    return {x:cx+rx*rFrac*Math.cos(angle), y:cy+ry*rFrac*Math.sin(angle), id:i};
  });
}
function genN(n){
  S.cityN=n;
  document.getElementById('citySlider').value=n;
  document.getElementById('cityDisp').textContent=n;
  // Use alternating ring so 2-opt always has crossing edges to fix
  S.cities=altRing(n,400,250,310,195);
  resetVis();drawInitial();
}
function clearCities(){S.cities=[];resetVis();drawInitial();}

function loadPreset(name){
  const cx=400,cy=250;
  const P={
    tri:[{x:400,y:70},{x:190,y:425},{x:610,y:425}],
    sq:[{x:195,y:90},{x:605,y:90},{x:605,y:410},{x:195,y:410}],
    pent:Array.from({length:5},(_,i)=>({x:cx+175*Math.cos(2*Math.PI*i/5-Math.PI/2),y:cy+175*Math.sin(2*Math.PI*i/5-Math.PI/2)})),
    // Bad NN: 10-city alternating ring — NN zigzags inward creating crossings
    // 2-opt saves ~30% by reversing the inner zigzag into a smooth circuit
    badnn: altRing(10,400,250,300,185),
    cluster:[{x:155,y:135},{x:215,y:195},{x:150,y:220},{x:565,y:285},{x:625,y:235},{x:595,y:360},{x:385,y:105}],
    line:Array.from({length:6},(_,i)=>({x:115+i*115,y:250+(i%2===0?-45:45)}))
  };
  S.cities=(P[name]||P.pent).map((p,i)=>({...p,id:i}));
  S.cityN=S.cities.length;
  document.getElementById('citySlider').value=S.cityN;
  document.getElementById('cityDisp').textContent=S.cityN;
  resetVis();drawInitial();
}

document.getElementById('tsp-canvas').addEventListener('click',e=>{
  if(S.steps.length>0)return;
  const rect=e.currentTarget.getBoundingClientRect();
  const x=(e.clientX-rect.left)/rect.width*800;
  const y=(e.clientY-rect.top)/rect.height*500;
  S.cities.push({x,y,id:S.cities.length});
  drawInitial();
});

// ── COLLAPSIBLE ───────────────────────────
function toggleColl(hdr){
  hdr.classList.toggle('open');
  const body=hdr.nextElementSibling;
  body.classList.toggle('open');
}

// ── PSEUDOCODE DATA ───────────────────────
const PC={
  nn:[
    '<span class="pk">FUNCTION</span> <span class="pf">NearestNeighbor</span>(cities):',
    '  n ← |cities|',
    '  tour ← [<span class="pn">0</span>];  visited ← {<span class="pn">0</span>}',
    '  <span class="pk">WHILE</span> |visited| < n <span class="pk">DO</span>',
    '    cur ← tour[last]',
    '    best_dist ← ∞',
    '    <span class="pk">FOR EACH</span> city c ∉ visited <span class="pk">DO</span>',
    '      <span class="pk">IF</span> dist(cur, c) < best_dist <span class="pk">THEN</span>',
    '        best_dist ← dist(cur, c)',
    '        nearest ← c',
    '    tour.append(nearest);  visited.add(nearest)',
    '  tour.append(<span class="pn">0</span>)  <span class="pc">⊳ return to start</span>',
    '  <span class="pk">RETURN</span> tour'
  ],
  twoopt:[
    '<span class="pk">FUNCTION</span> <span class="pf">TwoOpt</span>(tour, cities):',
    '  improved ← <span class="pk">true</span>',
    '  <span class="pk">WHILE</span> improved <span class="pk">DO</span>',
    '    improved ← <span class="pk">false</span>',
    '    <span class="pk">FOR</span> i ← 0 to n−2 <span class="pk">DO</span>',
    '      <span class="pk">FOR</span> j ← i+2 to n−1 <span class="pk">DO</span>',
    '        old ← d(i,i+<span class="pn">1</span>) + d(j,j+<span class="pn">1</span>)',
    '        <span class="pk">IF</span> d(i,j) + d(i+<span class="pn">1</span>,j+<span class="pn">1</span>) < old <span class="pk">THEN</span>',
    '          Reverse tour[i+<span class="pn">1</span>..j]',
    '          improved ← <span class="pk">true</span>',
    '  <span class="pk">RETURN</span> tour'
  ],
  brute:[
    '<span class="pk">FUNCTION</span> <span class="pf">BruteForce</span>(cities):',
    '  n ← |cities|;  best ← ∞;  bestTour ← nil',
    '  Fix city <span class="pn">0</span>; permute remaining [<span class="pn">1</span>..n−<span class="pn">1</span>]',
    '  <span class="pk">FOR EACH</span> permutation P <span class="pk">DO</span>',
    '    tour ← [<span class="pn">0</span>] + P + [<span class="pn">0</span>]',
    '    cost ← TourCost(tour)',
    '    <span class="pk">IF</span> cost < best <span class="pk">THEN</span>',
    '      best ← cost;  bestTour ← tour',
    '  <span class="pk">RETURN</span> bestTour  <span class="pc">⊳ exact optimal</span>'
  ]
};

// ── STEP GENERATORS ───────────────────────
function buildNN(cities){
  const n=cities.length,steps=[],tour=[0],vis=new Set([0]);
  let ops=0;
  steps.push({pl:[0,1,2],expl:`Initialize. Start at city 0. n=${n} cities. tour=[0].`,tour:[...tour],vis:new Set(vis),cur:0,chk:-1,ops:++ops});
  while(vis.size<n){
    const cur=tour[tour.length-1];
    let bd=Infinity,near=-1;
    steps.push({pl:[3,4,5],expl:`At city ${cur}. Searching for nearest unvisited city... (${n-vis.size} remaining)`,tour:[...tour],vis:new Set(vis),cur,chk:-1,ops:++ops});
    for(let c=0;c<n;c++){
      if(!vis.has(c)){
        const dd=d(cities[cur],cities[c]);ops++;
        const nb=dd<bd;
        if(nb){bd=dd;near=c;}
        steps.push({pl:nb?[6,7,8,9]:[6,7],expl:`Check city ${c}: dist=${dd.toFixed(1)}${nb?' ← NEW BEST':''}. Current best: city ${near>=0?near:'?'} (${bd.toFixed(1)})`,tour:[...tour],vis:new Set(vis),cur,chk:c,ops});
      }
    }
    tour.push(near);vis.add(near);
    steps.push({pl:[10],expl:`→ Nearest is city ${near} (dist=${bd.toFixed(1)}). Added to tour. Tour=[${tour.join('→')}]`,tour:[...tour],vis:new Set(vis),cur:near,chk:-1,ops:++ops});
  }
  tour.push(0);const cost=tourCost(tour,cities);
  steps.push({pl:[11,12],expl:`All ${n} cities visited! Return to 0. Tour cost=${cost.toFixed(1)}`,tour:[...tour],vis:new Set(vis),cur:0,chk:-1,done:true,cost,ops:++ops});
  return steps;
}

function build2Opt(cities,initTour){
  const n=cities.length,steps=[];
  let tour=[...initTour],ops=0;
  const gc=t=>tourCostClosed(t,cities);
  steps.push({pl:[0,1],expl:`2-Opt start. Initial NN tour cost=${gc(tour).toFixed(1)}. Will try all (i,j) edge swaps.`,tour:[...tour,tour[0]],chk:-1,phase:'2opt',ops:++ops});
  let improved=true,pass=0;
  while(improved){
    improved=false;pass++;
    for(let i=0;i<n-1;i++){
      for(let j=i+2;j<n;j++){
        if(i===0&&j===n-1)continue;
        ops++;
        const a=tour[i],b=tour[i+1],c=tour[j],dd2=tour[(j+1)%n];
        const oc=d(cities[a],cities[b])+d(cities[c],cities[dd2]);
        const nc=d(cities[a],cities[c])+d(cities[b],cities[dd2]);
        if(nc<oc-0.001){
          const nt=[...tour];let l=i+1,r=j;
          while(l<r){[nt[l],nt[r]]=[nt[r],nt[l]];l++;r--;}
          tour=nt;improved=true;ops++;
          steps.push({pl:[6,7,8,9],expl:`Pass ${pass}: Swap (${a}↔${b}) & (${c}↔${dd2}). Save=${(oc-nc).toFixed(1)}. New cost=${gc(tour).toFixed(1)}`,tour:[...tour,tour[0]],chk:-1,phase:'2opt',swapped:true,ops});
        }
      }
    }
    if(!improved){
      const finalCost=gc(tour);
      steps.push({pl:[9,10],expl:`Pass ${pass}: No more improvements. 2-Opt converged! Final cost=${finalCost.toFixed(1)}`,tour:[...tour,tour[0]],chk:-1,phase:'2opt',done:true,cost:finalCost,ops:++ops});
    }
  }
  return steps;
}

function buildNN2Opt(cities){
  const nnS=buildNN(cities);
  const nnTour=nnS[nnS.length-1].tour.slice(0,-1);
  const optS=build2Opt(cities,nnTour);
  nnS.forEach(s=>s.phase='nn');
  return[...nnS,...optS];
}

function buildBrute(cities){
  const n=cities.length,steps=[];
  let bestCost=Infinity,bestTour=null,cnt=0,ops=0;
  const total=fact(n-1);
  steps.push({pl:[0,1,2],expl:`Brute Force: fixing city 0, checking all ${total} permutations of ${n-1} cities. Total=${total}.`,tour:[],best:[],bestCost:Infinity,cnt:0,ops:++ops});
  const others=Array.from({length:n-1},(_,i)=>i+1);
  for(const perm of heapPerms(others)){
    const t=[0,...perm,0],c=tourCost(t,cities);cnt++;ops+=n;
    if(c<bestCost){
      bestCost=c;bestTour=[...t];
      steps.push({pl:[3,4,5,6,7],expl:`Perm #${cnt}: [${t.slice(0,-1).join('→')}] cost=${c.toFixed(1)} ← NEW BEST!`,tour:[...t],best:[...t],bestCost:c,cnt,newBest:true,ops});
    }else if(cnt<=6||cnt%(Math.max(1,Math.floor(total/12)))===0){
      steps.push({pl:[3,4,5],expl:`Perm #${cnt}/${total}: cost=${c.toFixed(1)}. Best so far=${bestCost.toFixed(1)} (perms left: ${total-cnt})`,tour:[...t],best:bestTour?[...bestTour]:[],bestCost,cnt,ops});
    }
  }
  steps.push({pl:[8],expl:`Done! Checked all ${cnt} permutations. Optimal tour: [${(bestTour||[]).slice(0,-1).join('→')}] cost=${bestCost.toFixed(1)}`,tour:[...bestTour],best:[...bestTour],bestCost,cnt,done:true,cost:bestCost,ops:++ops});
  return steps;
}

// ── SVG HELPERS ──────────────────────────
function svgEl(tag,attrs){
  const e=document.createElementNS(NS,tag);
  for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);
  return e;
}
function svgTxt(str,attrs){const e=svgEl('text',attrs);e.innerHTML=str;return e;}

// ── DRAW INITIAL ──────────────────────────
function drawInitial(){
  const svg=document.getElementById('tsp-canvas');
  svg.innerHTML='';
  const cities=S.cities,n=cities.length;
  document.getElementById('stCities').textContent=n;
  if(n===0){
    svg.appendChild(svgTxt('Click canvas to add cities, or use Random / Preset buttons',{x:400,y:260,'text-anchor':'middle',fill:'#475569','font-size':'14','font-family':"'Segoe UI',sans-serif"}));
    return;
  }
  // grid dots
  for(let gx=80;gx<800;gx+=80)for(let gy=60;gy<500;gy+=80)
    svg.appendChild(svgEl('circle',{cx:gx,cy:gy,r:'1',fill:'#111d30',opacity:'.6'}));
  // all-edges faint
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)
    svg.appendChild(svgEl('line',{x1:cities[i].x,y1:cities[i].y,x2:cities[j].x,y2:cities[j].y,stroke:'#111d30','stroke-width':'.6',opacity:'.5'}));
  // city dots
  cities.forEach((c,i)=>{
    const g=svgEl('g',{transform:`translate(${c.x.toFixed(1)},${c.y.toFixed(1)})`});
    g.appendChild(svgEl('circle',{r:'13',fill:'rgba(34,211,238,.05)'}));
    g.appendChild(svgEl('circle',{r:'8',fill:'#050c18',stroke:i===0?'#4ade80':'#1e3a5f','stroke-width':'2'}));
    const t=document.createElementNS(NS,'text');
    t.setAttribute('x','0');t.setAttribute('y','4');t.setAttribute('text-anchor','middle');
    t.setAttribute('fill',i===0?'#4ade80':'#2d5a80');t.setAttribute('font-size','9');
    t.setAttribute('font-family','monospace');t.setAttribute('font-weight','700');t.textContent=i;
    g.appendChild(t);svg.appendChild(g);
  });
}

// ── DRAW STEP ────────────────────────────
function drawStep(step){
  const svg=document.getElementById('tsp-canvas');
  svg.innerHTML='';
  const cities=S.cities,n=cities.length;
  if(!step||n===0){drawInitial();return;}
  const tour=step.tour||[],vis=step.vis||new Set(),cur=step.cur!=null?step.cur:-1,chk=step.chk!=null?step.chk:-1,best=step.best||[];
  // grid
  for(let gx=80;gx<800;gx+=80)for(let gy=60;gy<500;gy+=80)
    svg.appendChild(svgEl('circle',{cx:gx,cy:gy,r:'1',fill:'#111d30',opacity:'.5'}));
  // best (brute) pale green
  if(best.length>1)for(let i=0;i<best.length-1;i++){
    if(best[i]>=n||best[i+1]>=n)continue;
    const a=cities[best[i]],b=cities[best[i+1]];
    svg.appendChild(svgEl('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:step.done?'#4ade80':'#1e4a30','stroke-width':step.done?'2.5':'1.5'}));
  }
  // current tour
  if(tour.length>1)for(let i=0;i<tour.length-1;i++){
    if(tour[i]>=n||tour[i+1]>=n)continue;
    const a=cities[tour[i]],b=cities[tour[i+1]];
    const col=step.done?'#4ade80':step.phase==='2opt'&&step.swapped?'#a78bfa':'#22d3ee';
    svg.appendChild(svgEl('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:col,'stroke-width':step.done?'2.5':'2',opacity:best.length>1?'.4':'1'}));
  }
  // checking dashed
  if(chk>=0&&chk<n&&cur>=0&&cur<n){
    const a=cities[cur],b=cities[chk];
    svg.appendChild(svgEl('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:'#fb923c','stroke-width':'1.5','stroke-dasharray':'6,4',opacity:'.8'}));
  }
  // city nodes
  cities.forEach((c,i)=>{
    const inTour=tour.includes(i),isVis=vis.has?vis.has(i):false;
    const isCur=i===cur,isChk=i===chk,isStart=i===0&&!step.done;
    let stroke='#1e3a5f';
    if(step.done&&inTour)stroke='#4ade80';
    else if(isCur)stroke='#fb923c';
    else if(isChk)stroke='#fbbf24';
    else if(isStart)stroke='#4ade80';
    else if(isVis)stroke='#22d3ee';
    const g=svgEl('g',{transform:`translate(${c.x.toFixed(1)},${c.y.toFixed(1)})`});
    const glow=svgEl('circle',{r:'14',fill:isCur?'rgba(251,146,60,.12)':isChk?'rgba(251,191,36,.1)':isVis||step.done?'rgba(34,211,238,.06)':'transparent'});
    const dot=svgEl('circle',{r:'9',fill:'#050c18','stroke-width':'2'});dot.setAttribute('stroke',stroke);
    const lbl=document.createElementNS(NS,'text');
    lbl.setAttribute('x','0');lbl.setAttribute('y','4');lbl.setAttribute('text-anchor','middle');
    lbl.setAttribute('fill',isCur?'#fb923c':isChk?'#fbbf24':step.done&&inTour?'#4ade80':isVis?'#22d3ee':'#2d5a80');
    lbl.setAttribute('font-size','9');lbl.setAttribute('font-family','monospace');lbl.setAttribute('font-weight','700');lbl.textContent=i;
    g.appendChild(glow);g.appendChild(dot);g.appendChild(lbl);svg.appendChild(g);
  });
  // completion banner
  if(step.done){
    const cost=step.cost||step.bestCost||0;
    svg.appendChild(svgEl('rect',{x:'260',y:'13',width:'280',height:'25',rx:'5',fill:'rgba(74,222,128,.13)',stroke:'#4ade80','stroke-width':'1'}));
    const bt=svgTxt(`✓ Complete — Tour Cost: ${cost.toFixed(1)}`,{x:'400',y:'30','text-anchor':'middle',fill:'#4ade80','font-size':'12','font-family':"'Segoe UI',sans-serif",'font-weight':'700'});
    svg.appendChild(bt);
  }
  // phase label
  if(step.phase){
    const col=step.phase==='2opt'?'#a78bfa':'#22d3ee';
    const pl=svgTxt(step.phase==='2opt'?'2-Opt phase':'NN phase - Hit Play for 2-opt',{x:'790',y:'488','text-anchor':'end',fill:col,'font-size':'10','font-family':"'Segoe UI',sans-serif",'font-weight':'700',opacity:'.65'});
    svg.appendChild(pl);
  }
}

function drawPseudo(step){
  const d2=document.getElementById('pseudoDisplay');
  let lines,label;
  const algo=S.algo;
  if(algo==='nn'||(algo==='nn2opt'&&(!step||step.phase!=='2opt'))){lines=PC.nn;label='Nearest Neighbor';}
  else if(algo==='nn2opt'&&step&&step.phase==='2opt'){lines=PC.twoopt;label='2-Opt Improvement';}
  else{lines=PC.brute;label='Brute Force';}
  document.getElementById('pcLabel').textContent=label;
  const hl=step?step.pl||[]:[];
  d2.innerHTML=lines.map((l,i)=>`<div class="pline${hl.includes(i)?' hl':''}">${l}</div>`).join('');
}

// ── DECISION RESULT ──────────────────────
function updateDecision(){
  const badge=document.getElementById('decisionBadge');
  const note=document.getElementById('decisionNote');
  if(S.finalCost===null){
    badge.className='decision-badge idle';badge.textContent='PENDING';
    note.textContent='Run algorithm to get decision answer.';return;
  }
  const B=S.bound,cost=S.finalCost;
  if(cost<=B){
    badge.className='decision-badge yes';badge.textContent='YES ✓';
    note.textContent=`Tour cost ${cost.toFixed(1)} ≤ B=${B}. A valid tour exists!`;
  }else if(S.isExact){
    badge.className='decision-badge no-exact';badge.textContent='NO (Proven)';
    note.textContent=`Optimal cost ${cost.toFixed(1)} > B=${B}. Proven: no tour ≤ B exists.`;
  }else{
    badge.className='decision-badge no-heuristic';badge.textContent='NOT FOUND';
    note.textContent=`Heuristic cost ${cost.toFixed(1)} > B=${B}. Heuristic did not find a tour ≤ B — a shorter tour may still exist!`;
  }
}

// ── CONTROLS ─────────────────────────────
function selAlgo(algo,btn){
  S.algo=algo;
  document.querySelectorAll('.algo-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  resetVis();drawPseudo(null);
}

function showBruteForceLimitError(){
  const msg = 'Too many cities for brute force. Limit is 9.';
  setExpl(msg);
  setStatus('idle', msg);
  document.getElementById('btnStep').disabled = true;
  document.getElementById('btnPlay').disabled = true;
  document.getElementById('btnPause').disabled = true;
}
function buildSteps(){
  const n = S.cities.length;

  if(n < 3){
    setExpl('Need at least 3 cities. Add cities or use a Preset.');
    return;
  }

  if(S.algo === 'brute' && n > 9){
    showBruteForceLimitError();
    return;
  }

  S.ops = 0;
  S.finalCost = null;
  S.isExact = false;

  if(S.algo === 'nn') S.steps = buildNN(S.cities);
  else if(S.algo === 'nn2opt') S.steps = buildNN2Opt(S.cities);
  else S.steps = buildBrute(S.cities);

  S.cur = 0;
  document.getElementById('btnStep').disabled = false;
  document.getElementById('btnPlay').disabled = false;
  document.getElementById('btnPause').disabled = true;
  renderCur();
  setStatus('active', `Step 1 of ${S.steps.length}`);
}

function renderCur(){
  const step=S.steps[S.cur];if(!step)return;
  drawStep(step);drawPseudo(step);
  setExpl(step.expl||'');
  document.getElementById('stepCtr').textContent=`${S.cur+1}/${S.steps.length}`;
  document.getElementById('stStep').textContent=S.cur+1;
  document.getElementById('stCities').textContent=S.cities.length;
  document.getElementById('stOps').textContent=step.ops||0;
  if(step.cost!=null||step.bestCost!=null){
    const c=step.cost!=null?step.cost:step.bestCost;
    document.getElementById('stCost').textContent=typeof c==='number'?c.toFixed(1):'—';
  }
  if(step.done){
    const cost=step.cost||step.bestCost||0;
    S.finalCost=cost;S.isExact=(S.algo==='brute');
    updateDecision();setStatus('done','Complete!');stopPlay();
  }
}

function doStep(){if(S.cur<S.steps.length-1){S.cur++;renderCur();}}
function pausePlay(){
  stopPlay();
  setStatus('idle','Paused');
}
function startPlay(){
  if(!S.steps.length)return;

  S.playing=true;

  document.getElementById('btnPlay').disabled=true;
  document.getElementById('btnPause').disabled=false;

  setStatus('active','Playing...');

  const ms=Math.max(35,1100-S.speed*100);

  S.interval=setInterval(()=>{
    if(S.cur<S.steps.length-1){
      S.cur++;
      renderCur();
    }else{
      stopPlay();
      setStatus('done','Complete!');
    }
  },ms);
}
function stopPlay(){
  S.playing=false;

  if(S.interval){
    clearInterval(S.interval);
    S.interval=null;
  }

  document.getElementById('btnPlay').disabled=false;
  document.getElementById('btnPause').disabled=true;
}
function resetVis(){
  stopPlay();S.steps=[];S.cur=-1;S.finalCost=null;S.isExact=false;
  document.getElementById('btnStep').disabled=true;
  document.getElementById('btnPlay').disabled=true;
  document.getElementById('btnPause').disabled=true;
  document.getElementById('stepCtr').textContent='—';
  document.getElementById('stStep').textContent='0';
  document.getElementById('stOps').textContent='0';
  document.getElementById('stCost').textContent='—';
  setExpl('Select algorithm, generate cities, then click "Build Steps" to begin.');
  setStatus('idle','Ready');drawPseudo(null);updateDecision();
}
function setExpl(txt){document.getElementById('explBox').textContent=txt;}
function setStatus(type,msg){
  const dot=document.getElementById('sdot'),t=document.getElementById('statusTxt');
  dot.className='sdot'+(type==='active'?' active':type==='done'?' done':'');
  t.textContent=msg;
}

// ── COMPARISON MODE ───────────────────────
// Left  = Brute Force (exact optimal)
// Right = NN + 2-Opt (practical approach)

let cmpCities = [];

function makeCmpCities(n){
  const cx = 200, cy = 150, rx = 148, ry = 105;
  const cities = [];

  for(let i = 0; i < n - 1; i++){
    const a = 2 * Math.PI * i / (n - 1) - Math.PI / 2;
    cities.push({
      x: cx + rx * Math.cos(a),
      y: cy + ry * Math.sin(a),
      id: i
    });
  }

  cities.push({
    x: cx + rx * 0.42 * Math.cos(-Math.PI / 2 + 0.55),
    y: cy + ry * 0.42 * Math.sin(-Math.PI / 2 + 0.55),
    id: n - 1
  });

  return cities;
}

function countCrossings(tour, cities){
  const n = tour.length - 1;
  let crosses = 0;

  for(let i = 0; i < n; i++){
    for(let j = i + 2; j < n; j++){
      if(i === 0 && j === n - 1) continue;

      const a = cities[tour[i]];
      const b = cities[tour[i + 1]];
      const c = cities[tour[j]];
      const d = cities[tour[(j + 1) % n]];

      if(segsCross(a, b, c, d)) crosses++;
    }
  }

  return crosses;
}

function segsCross(p1, p2, p3, p4){
  const d1 = dir(p3, p4, p1);
  const d2 = dir(p3, p4, p2);
  const d3 = dir(p1, p2, p3);
  const d4 = dir(p1, p2, p4);

  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
         ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function dir(pi, pj, pk){
  return (pk.x - pi.x) * (pj.y - pi.y) - (pj.x - pi.x) * (pk.y - pi.y);
}

function drawCmpEmpty(){
  drawCmpSvg('cmpSvgBF', null, cmpCities, '#fb923c');
  drawCmpSvg('cmpSvgNN', null, cmpCities, '#22d3ee');

  document.getElementById('cmpBFval').textContent = '—';
  document.getElementById('cmpBFperms').textContent = '—';
  document.getElementById('cmpBFdec').textContent = '—';
  document.getElementById('cmpNNval').textContent = '—';
  document.getElementById('cmpRatio').textContent = '—';
  document.getElementById('cmpNNdec').textContent = '—';
  document.getElementById('cmpBFcost').textContent = 'Exact Optimal: —';
  document.getElementById('cmpNNcost').textContent = 'Practical: —';
  document.getElementById('cmpExtra').textContent =
    'Operations approximate computation effort. Brute force grows much faster than NN + 2-Opt.';
}

function clearCmpCities(){
  cmpCities = [];
  drawCmpEmpty();
}

function makeCmpRandom(){
  const n = +document.getElementById('cmpSlider').value;
  const pad = 35;

  cmpCities = Array.from({length:n}, (_, i) => ({
    x: pad + Math.random() * (500 - 2 * pad),
    y: pad + Math.random() * (320 - 2 * pad),
    id: i
  }));

  drawCmpEmpty();
}

function loadCmpBadCase(){
  cmpCities = makeCmpBadCities(Math.max(6, +document.getElementById('cmpSlider').value))
    .slice(0, 9)
    .map((p, i) => ({ x:p.x, y:p.y, id:i }));
  document.getElementById('cmpDisp').textContent = cmpCities.length;
  document.getElementById('cmpSlider').value = cmpCities.length;
  drawCmpEmpty();
}

function cmpCanvasClick(evt){
  const svg = evt.currentTarget;
  const pt = svg.createSVGPoint();
  pt.x = evt.clientX;
  pt.y = evt.clientY;
  const loc = pt.matrixTransform(svg.getScreenCTM().inverse());

  if(cmpCities.length >= 9){
    alert('Maximum is 9 cities in comparison mode.');
    return;
  }

  cmpCities.push({
    x: Math.max(20, Math.min(480, loc.x)),
    y: Math.max(20, Math.min(300, loc.y)),
    id: cmpCities.length
  });

  document.getElementById('cmpSlider').value = cmpCities.length;
  document.getElementById('cmpDisp').textContent = cmpCities.length;
  drawCmpEmpty();
}

function makeCmpBadCities(n){
  n = Math.max(6, Math.min(9, n));

  const cx = 250, cy = 160;
  const outerRx = 185, outerRy = 120;
  const innerRx = 78, innerRy = 52;
  const cities = [];

  for(let i = 0; i < n; i++){
    const angle = 2 * Math.PI * i / n - Math.PI / 2;
    const useOuter = i % 2 === 0;
    const rx = useOuter ? outerRx : innerRx;
    const ry = useOuter ? outerRy : innerRy;

    cities.push({
      x: cx + rx * Math.cos(angle),
      y: cy + ry * Math.sin(angle),
      id: i
    });
  }

  cities[0] = { x: cx, y: cy - outerRy, id: 0 };

  return cities;
}

function runCmp(){
  let n = cmpCities.length;

  if(n < 3){
    n = +document.getElementById('cmpSlider').value;
    cmpCities = makeCmpCities(n);
  }

  if(cmpCities.length > 9){
    alert('Comparison mode is limited to 9 cities because brute force is slow and expensive.');
    return;
  }

  cmpCities = cmpCities.map((p, i) => ({ x:p.x, y:p.y, id:i }));
  const nNow = cmpCities.length;
  const B = 1000;

  const bfSteps = buildBrute(cmpCities);
  const bfFin = bfSteps[bfSteps.length - 1];
  const bfTour = bfFin.best || bfFin.tour;
  const bfCost = bfFin.bestCost != null ? bfFin.bestCost : (bfFin.cost || 0);

  const prSteps = buildNN2Opt(cmpCities);
  const prFin = prSteps[prSteps.length - 1];
  const prTour = prFin.tour;
  const prCost = prFin.cost || 0;
  const prOps = prFin.ops || 0;

  drawCmpSvg('cmpSvgBF', bfTour, cmpCities, '#fb923c');
  drawCmpSvg('cmpSvgNN', prTour, cmpCities, '#22d3ee');

  const ratio = bfCost > 0 ? prCost / bfCost : 1;
  const bfDecision = bfCost <= B ? 'YES' : 'NO';

  document.getElementById('cmpBFval').textContent = bfCost.toFixed(1);
  document.getElementById('cmpBFperms').textContent = fact(nNow - 1).toLocaleString();

  const bfEl = document.getElementById('cmpBFdec');
  bfEl.textContent = bfDecision;
  bfEl.style.color = bfCost <= B ? 'var(--green)' : 'var(--red)';

  document.getElementById('cmpNNval').textContent = prCost.toFixed(1);

  const rEl = document.getElementById('cmpRatio');
  rEl.textContent = ratio.toFixed(3) + 'x';
  rEl.style.color = ratio < 1.02 ? 'var(--green)' : ratio < 1.15 ? 'var(--yellow)' : 'var(--orange)';

  const prEl = document.getElementById('cmpNNdec');
  prEl.textContent = prOps.toLocaleString();
  prEl.style.color = 'var(--cyan)';

  document.getElementById('cmpBFcost').textContent = 'Exact Optimal: ' + bfCost.toFixed(1);

  const pct = ((ratio - 1) * 100).toFixed(1);
  document.getElementById('cmpNNcost').textContent =
    'Practical (NN + 2-Opt): ' + prCost.toFixed(1) +
    (ratio > 1.005 ? ' (+' + pct + '% above optimal)' : ' (matches optimal)');

  const cmpExtra = document.getElementById('cmpExtra');
  cmpExtra.textContent =
    'Operations approximate computation effort. Brute force grows much faster than NN + 2-Opt. ' +
    'Current gap = ' + (prCost - bfCost).toFixed(1) + '.';
}

function drawCmpSvg(id, tour, cities, col){
  const svg = document.getElementById(id);
  svg.innerHTML = '';

  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('x', 0);
  bg.setAttribute('y', 0);
  bg.setAttribute('width', 500);
  bg.setAttribute('height', 320);
  bg.setAttribute('fill', 'transparent');
  svg.appendChild(bg);

  if(tour && tour.length){
    for(let i = 0; i < tour.length - 1; i++){
      if(tour[i] >= cities.length || tour[i + 1] >= cities.length) continue;
      const a = cities[tour[i]];
      const b = cities[tour[i + 1]];

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', a.x);
      line.setAttribute('y1', a.y);
      line.setAttribute('x2', b.x);
      line.setAttribute('y2', b.y);
      line.setAttribute('stroke', col);
      line.setAttribute('stroke-width', 3);
      line.setAttribute('stroke-linecap', 'round');
      svg.appendChild(line);
    }
  }

  cities.forEach((c, i) => {
    const circ = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circ.setAttribute('cx', c.x);
    circ.setAttribute('cy', c.y);
    circ.setAttribute('r', 7);
    circ.setAttribute('fill', i === 0 ? '#4ade80' : '#e2e8f0');
    circ.setAttribute('stroke', '#030810');
    circ.setAttribute('stroke-width', 2);
    svg.appendChild(circ);

    const txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    txt.setAttribute('x', c.x);
    txt.setAttribute('y', c.y - 12);
    txt.setAttribute('text-anchor', 'middle');
    txt.setAttribute('fill', '#94a3b8');
    txt.setAttribute('font-size', '10');
    txt.setAttribute('font-family', 'Consolas, monospace');
    txt.textContent = i;
    svg.appendChild(txt);
  });
}

function resetCmp(){
  cmpCities = [];
  document.getElementById('cmpSlider').value = 6;
  document.getElementById('cmpDisp').textContent = 6;
  drawCmpEmpty();
}

// ── GROWTH CHART (fixed — no more appendChild('') crash) ────
function logFact(n){
  let s = 0;
  for(let i = 2; i <= n; i++){
    s += Math.log10(i);
  }
  return s;
}
function drawGrowth(){
  const svg = document.getElementById('growthChart');
  if(!svg) return;
  svg.innerHTML = '';

  const W = 700, H = 340;
  const ml = 70, mr = 30, mt = 52, mb = 52;
  const pw = W - ml - mr, ph = H - mt - mb;

  const ns = Array.from({length:13}, (_,i) => i + 2);
  const bf = ns.map(n => logFact(n - 1));
  const nn = ns.map(n => Math.log10(n * n + 1));
  const nn2 = ns.map(n => Math.log10(n * n * 4 + 1));
  const maxY = Math.max(...bf);

  const xs = n => ml + ((n - 2) / 12) * pw;
  const ys = v => mt + ph - (v / maxY) * ph;

  // horizontal grid lines
  for(let i = 0; i <= 5; i++){
    const y = mt + (ph / 5) * i;
    svg.appendChild(svgEl('line',{
      x1: ml, y1: y, x2: ml + pw, y2: y,
      stroke: '#111d30', 'stroke-width': '1'
    }));
    const exp = Math.round(maxY - (maxY / 5) * i);
    svg.appendChild(svgTxt('10^' + exp,{
      x: ml - 8, y: y + 4, 'text-anchor': 'end',
      fill: '#334155', 'font-size': '10', 'font-family': 'monospace'
    }));
  }

  // vertical grid lines + x labels
  ns.forEach(n => {
    const x = xs(n);
    svg.appendChild(svgEl('line',{
      x1: x, y1: mt, x2: x, y2: mt + ph,
      stroke: '#0c1420', 'stroke-width': '1'
    }));
    svg.appendChild(svgTxt(String(n),{
      x: x, y: mt + ph + 15, 'text-anchor': 'middle',
      fill: '#334155', 'font-size': '11', 'font-family': 'monospace'
    }));
  });

  // axes
  svg.appendChild(svgEl('line',{
    x1: ml, y1: mt, x2: ml, y2: mt + ph,
    stroke: '#1a2e50', 'stroke-width': '1.5'
  }));
  svg.appendChild(svgEl('line',{
    x1: ml, y1: mt + ph, x2: ml + pw, y2: mt + ph,
    stroke: '#1a2e50', 'stroke-width': '1.5'
  }));

  // x-axis label
  svg.appendChild(svgTxt('Number of Cities (n)',{
    x: ml + pw / 2, y: H - 8, 'text-anchor': 'middle',
    fill: '#475569', 'font-size': '11', 'font-family': "'Segoe UI',sans-serif"
  }));

  // y-axis label
  const yLbl = svgTxt('Operations (log₁₀)',{
    fill: '#475569', 'font-size': '11',
    'font-family': "'Segoe UI',sans-serif", 'text-anchor': 'middle'
  });
  yLbl.setAttribute('transform', 'rotate(-90) translate(' + (-(mt + ph / 2)) + ',' + (ml - 54) + ')');
  svg.appendChild(yLbl);

  // curves
  const curves = [
    [bf,  '#fb923c', false, 'Brute Force (n-1)!'],
    [nn,  '#22d3ee', false, 'Nearest Neighbor O(n²)'],
    [nn2, '#4ade80', true,  'NN + 2-Opt O(n²·passes)']
  ];

  curves.forEach(([data, col, dashed, lbl], li) => {
    const pts = ns.map((n, i) => xs(n).toFixed(1) + ',' + ys(data[i]).toFixed(1)).join(' ');
    const poly = svgEl('polyline', {
      points: pts, fill: 'none', stroke: col, 'stroke-width': '2.5'
    });
    if(dashed) poly.setAttribute('stroke-dasharray', '7,4');
    svg.appendChild(poly);

    ns.forEach((n, i) => {
      svg.appendChild(svgEl('circle', {
        cx: xs(n), cy: ys(data[i]), r: '4', fill: col
      }));
    });

    // legend above plot area
    const lx = ml + 10 + li * 205;
    const ly = 24;

    const ll = svgEl('line', {
      x1: lx, y1: ly, x2: lx + 22, y2: ly,
      stroke: col, 'stroke-width': '2.5'
    });
    if(dashed) ll.setAttribute('stroke-dasharray', '5,3');
    svg.appendChild(ll);

    svg.appendChild(svgEl('circle', {
      cx: lx + 11, cy: ly, r: '4', fill: col
    }));

    svg.appendChild(svgTxt(lbl, {
      x: lx + 28, y: ly + 4,
      fill: '#64748b', 'font-size': '11',
      'font-family': "'Segoe UI',sans-serif"
    }));
  });
}

// ── TABS ─────────────────────────────────
function switchTab(id,btn){
  document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById('tab-'+id).classList.add('active');
  btn.classList.add('active');
  if(id==='edu')drawGrowth();
}

// ── INIT ─────────────────────────────────
window.addEventListener('load',()=>{
  genRandom();
  drawPseudo(null);
  drawCmpEmpty();
});
