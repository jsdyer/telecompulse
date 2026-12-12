export const areaID=p=>p[1]+'-'+p[2].split(' ')[0].toLowerCase()+(p[3]?'-reserve':'');
// Both subdivisions have the same CRTC name. Keep the original code in links and CSV.
export const locality=p=>({'5915001':'Langley Township','5915002':'Langley City'}[p[1]] || p[0]);
export const nameOf=p=>locality(p)+' · '+p[2]+(p[3]?' · reserve area':'')+' · '+p[1];
export const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,'').trim();
export function coverageFor(p,columns) {
  if(!p)return [];
  const [n,d]=columns;
  return p[4].map(row=>({year:row[0],base:row[d],covered:row[n],rate:row[d]>0&&row[n]!=null?row[n]/row[d]:null}));
}
export function pair(a,b,field) {
  const years=new Set([...a,...b].map(r=>r.year));
  if(!years.size)return [];
  const result=[];
  for(let year=Math.min(...years);year<=Math.max(...years);year++) {
    result.push({year,a:a.find(r=>r.year===year)?.[field]??null,b:b.find(r=>r.year===year)?.[field]??null});
  }
  return result;
}
export function markets(prices,service,market,plan,tier,year) {
  return prices.filter(r=>r[0]===service&&r[2]===market&&r[3]===plan&&r[4]===tier&&r[5]===year)
    .map(r=>[r[1],r[6]]).sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]));
}

export const defaultMarket=p=>p?.[2]==='Rural'?'Rural':'Urban';
export const marketLabel=m=>m==='National'?'All survey areas':m;

// Each regional basket is identified by both geography and market. Two local
// coverage areas can share a basket. In that case draw its history just once.
export function priceHistory(prices,service,plan,tier,first,second) {
  const regions=[first];
  if(second && (second.code!==first.code || second.market!==first.market))regions.push(second);
  const series=[...regions,{code:'Canada',market:first.market}];
  const years=new Map();
  for(const [kind,code,market,basket,speed,year,price] of prices) {
    if(kind!==service || basket!==plan || speed!==tier)continue;
    const idx=series.findIndex(r=>r.code===code && r.market===market);
    if(idx<0)continue;
    if(!years.has(year))years.set(year,{year,a:null,b:null,c:null});
    years.get(year)[['a','b','c'][idx]]=price;
  }
  const dates=[...years.keys()],rows=[];
  for(let year=Math.min(...dates);year<=Math.max(...dates);year++)
    rows.push(years.get(year) ?? {year,a:null,b:null,c:null});
  return {regions,series,rows,common:rows.findLast(r=>r.a!=null && r.b!=null)};
}

export function offersFor(reports,market,plan,tier,year) {
  return reports.filter(r=>r[0]===year && (market==='National'||market===r[1]) && r[2]===plan && r[3]===tier);
}

function svg(tag,attrs,text) {
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);
  if(text!=null)n.textContent=text;
  return n;
}
// Missing annual observations break a line. The adjacent table carries exact values.
export function chart(container,rows,labels,price=false,zoom=false,units=null) {
  container.replaceChildren();
  const keys=["a","b","c"].slice(0,labels.length);
  const values=rows.flatMap(r=>keys.map(k=>r[k])).filter(Number.isFinite);
  if(!values.length){container.textContent='No usable observations for this selection.';return;}
  const lo=Math.min(...values),hi=Math.max(...values);
  const pad=Math.max(.0002,(hi-lo)*.12);
  const bottom=zoom?Math.max(0,Math.floor((lo-pad)*10000)/10000):0;
  const top=units ? Math.max(1, Math.ceil(hi / 10) * 10) : zoom?Math.min(Math.max(1,hi),Math.ceil((hi+pad)*10000)/10000):price?Math.max(10,Math.ceil(Math.max(...values)/20)*20):Math.max(1,...values);
  const g=svg('svg',{viewBox:'0 0 470 215',role:'img','aria-label':labels.join(' compared with ')+'. Annual values are in the table below.'});
  const x=i=>rows.length===1?251:60+i*386/(rows.length-1),y=v=>177-155*(v-bottom)/(top-bottom);
  const format=v=>units?units(v):price?'$'+v.toFixed(2):(v*100).toFixed(2)+'%';
  for(const v of [bottom,(bottom+top)/2,top]) {
    g.append(svg('line',{x1:60,y1:y(v),x2:446,y2:y(v),stroke:'#cbd8e3'}),
      svg('text',{x:54,y:y(v)+5,'text-anchor':'end','font-size':zoom?13:15},units?units(v):price?'$'+Math.round(v):(v*100).toFixed(zoom?2:0)+'%'));
  }
  rows.forEach((r,i)=>{if(i===0||i===rows.length-1||(i%Math.ceil(rows.length/5)===0&&i<=rows.length-1-Math.max(1,Math.ceil(rows.length/10))))g.append(svg('text',{x:x(i),y:203,'text-anchor':'middle'},r.year));});
  for(const [idx,key] of keys.entries()) {
    const colour=['var(--first)','var(--second)','var(--national)'][idx];
    const legend=document.createElement('span');legend.className='series s'+idx;legend.textContent=labels[idx];container.append(legend);
    rows.forEach((r,i)=>{
      const v=r[key];if(!Number.isFinite(v))return;
      const prev=rows[i-1]?.[key];
      if(Number.isFinite(prev))g.append(svg('line',{x1:x(i-1),x2:x(i),y1:y(prev),y2:y(v),stroke:colour,'stroke-width':idx?2.5:4,'stroke-dasharray':['none','7 4','2 4'][idx]}));
      const dot=idx===2?svg('path',{d:'M'+x(i)+' '+(y(v)-4)+'l4 4 -4 4 -4 -4Z',fill:colour}):idx?svg('rect',{x:x(i)-3,y:y(v)-3,width:6,height:6,fill:colour}):svg('circle',{cx:x(i),cy:y(v),r:5,fill:colour});
      if (units && r.a != null && r.b != null) dot.setAttribute('data-year',r.year);
      dot.append(svg('title',{},labels[idx]+' · '+r.year+' · '+format(v)));g.append(dot);
    });
  }
  container.append(g);
}
