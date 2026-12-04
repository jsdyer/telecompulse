export const areaID=p=>p[1]+'-'+p[2].split(' ')[0].toLowerCase()+(p[3]?'-reserve':'');
export const nameOf=p=>p[0]+' · '+p[2]+(p[3]?' · reserve area':'')+' · '+p[1];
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

function svg(tag,attrs,text) {
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);
  if(text!=null)n.textContent=text;
  return n;
}
// Missing annual observations break a line. The adjacent table carries exact values.
export function chart(container,rows,labels,price=false) {
  container.replaceChildren();
  const values=rows.flatMap(r=>[r.a,r.b]).filter(Number.isFinite);
  if(!values.length){container.textContent='No usable observations for this selection.';return;}
  const top=price?Math.max(10,Math.ceil(Math.max(...values)/20)*20):Math.max(1,...values);
  const g=svg('svg',{viewBox:'0 0 470 215',role:'img','aria-label':labels.join(' compared with ')+'. Annual values are in the table below.'});
  const x=i=>rows.length===1?251:60+i*386/(rows.length-1),y=v=>177-155*v/top;
  const format=v=>price?'$'+v.toFixed(2):(v*100).toFixed(2)+'%';
  for(const v of [0,top/2,top]) {
    g.append(svg('line',{x1:60,y1:y(v),x2:446,y2:y(v),stroke:'#c2ccc6'}),
      svg('text',{x:52,y:y(v)+5,'text-anchor':'end'},price?'$'+Math.round(v):Math.round(v*100)+'%'));
  }
  rows.forEach((r,i)=>{if(i===0||i===rows.length-1||(i%Math.ceil(rows.length/5)===0&&i<rows.length-1))g.append(svg('text',{x:x(i),y:203,'text-anchor':'middle'},r.year));});
  for(const [idx,key] of ['a','b'].entries()) {
    const colour=idx?'#ae5023':'#176749';
    const legend=document.createElement('span');legend.className='series s'+idx;legend.textContent=labels[idx];container.append(legend);
    rows.forEach((r,i)=>{
      const v=r[key];if(!Number.isFinite(v))return;
      const prev=rows[i-1]?.[key];
      if(Number.isFinite(prev))g.append(svg('line',{x1:x(i-1),x2:x(i),y1:y(prev),y2:y(v),stroke:colour,'stroke-width':idx?2.5:4,'stroke-dasharray':idx?'6 4':'none'}));
      const dot=idx?svg('rect',{x:x(i)-3,y:y(v)-3,width:6,height:6,fill:colour}):svg('circle',{cx:x(i),cy:y(v),r:5,fill:colour});
      dot.append(svg('title',{},labels[idx]+' · '+r.year+' · '+format(v)));g.append(dot);
    });
  }
  container.append(g);
}
