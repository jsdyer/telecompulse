import { $, action, el, put, fmt, select, play } from "./ui.mjs";
import { comparison, density, rounds, shuffle } from "./model.mjs";

export function town(data, choose, redraw) {
  const { rows, thresholds } = data;
  const years = rows.map(r=>r[0]), first=years[0], last=years.at(-1);
  const row = y=>rows.find(r=>r[0]===y);
  const max = Math.max(...rows.map(density));
  const lamps = Array.from({length:max},()=>el("i",null,$("lamps")));
  let year=first, from=first;
  let deck=[], at=0, score=0, answered=false;
  const current = ()=>deck[at];
  const active = ()=>Boolean(current());
  const pending = ()=>active() && !answered;
  const stop = play($("run"), first, last, ()=>year, y=>choose(y), data.interval_ms);
  $("file").href=$("sources").querySelectorAll("a")[1].href;
  const slider=$("scrub");
  slider.min=first;
  slider.max=last;
  function change(y,f=from) {
    stop();
    from=f;
    choose(y);
  }
  slider.oninput=()=>change(+slider.value);
  $("back").onclick=()=>change(year-1);
  $("ahead").onclick=()=>change(year+1);
  select("from",years,first,v=>change(year,+v));
  select("to",years,last,v=>change(+v));
  $("swap").onclick=()=>change(from,year);
  function explain(a,b) {
    const math=r=>r[0]+" · "+fmt(r[2],1)+" × 10 = "+density(r);
    put("proof","Payphones per 1,000 households × 10. "+math(a)+(a===b?"":" / "+math(b))+".");
  }
  function pairs(a,b) {
    const {start,end,delta,percent,spacing}=comparison(a,b);
    $("from").value=from;
    $("to").value=year;
    put("difference",a===b?"Choose two different years to see the change.":
      !delta?"The rate stayed the same.":Math.abs(delta)+(delta<0?" fewer":" more")+
      " per 10,000"+(percent===null?"":" · "+(delta<0?"down ":"up ")+fmt(percent,1)+"%"));
    $("bars").replaceChildren();
    for(const [label,n] of [[from,start],[year,end]]){
      const line=el("div",null,$("bars"),"rate");
      el("b",label,line);
      el("i",null,el("div",null,line,"line")).style.width=(100*n/max)+"%";
      el("strong",n,line);
    }
    put("reach",spacing ? "In "+year+", that works out to about one payphone per "+fmt(spacing)+" households." :
      "The published rate rounds to zero.");
    explain(a,b);
  }
  async function copy(url) {
    try {
      await navigator.clipboard.writeText(url);
      put("copiedTop","Link copied");
    } catch { put("copiedTop",url); }
  }
  $("sharePair").onclick=()=>copy(location.href);
  $("send").onclick=()=>copy(location.href.split("#")[0]+"#year="+first+"&mode=homes&from="+first+"&quiz="+current().mark);

  function ask() {
    answered=false;
    const {mark,options}=current();
    put("round","Round "+(at+1)+" of "+deck.length);
    put("score",score+" correct");
    put("prompt","When did the rate first fall below "+mark+" payphones per 10,000 households?");
    $("options").replaceChildren();
    options.forEach(y=>action($("options"),y,()=>answer(y)));
    $("next").hidden=true;
    put("feedback","Pick a year from the "+first+"–"+last+" series.");
    change(first);
  }
  function answer(y) {
    if (!pending()) return;
    answered=true;
    const item=current(), right=y===item.year;
    if(right) score++;
    const done=at===deck.length-1;
    for(const button of $("options").children) {
      const n=+button.textContent;
      if(n===item.year) button.classList.add("right");
      else if(n===y) button.classList.add("wrong");
      button.disabled=true;
    }
    put("score",score+" / "+(at+1)+" correct");
    put("feedback",(right ? "Right! " : "You picked "+y+". ")+
      "The rate went from "+density(item.before)+" in "+item.before[0]+" to "+
      density(item.after)+" in "+item.year+" per 10,000 households."+
      (done?" Final score · "+score+" out of "+deck.length+".":""));
    put("next",done?"Play again":"Next year →");
    $("next").hidden=false;
    change(item.year);
    $("next").focus({preventScroll:true});
  }
  function start(mark) {
    deck=rounds(rows,thresholds,mark);
    score=at=0;
    ask();
  }
  function leave() { deck=[]; at=0; answered=false; stop(); }
  $("next").onclick=()=>{
    if(at===deck.length-1) start(shuffle(thresholds)[0]);
    else { at++; ask(); }
    $("prompt").focus({preventScroll:true});
    $("prompt").scrollIntoView({block:"nearest"});
  };
  $("challenge").onclick=()=>{
    if(active()) { leave(); redraw(); $("town").scrollIntoView({block:"nearest"}); }
    else {
      start(thresholds[0]);
      $("prompt").focus({preventScroll:true});
      $("thenTitle").parentElement.parentElement.scrollIntoView({block:"nearest"});
    }
  };
  function draw(y) {
    year=y;
    const b=row(year), lit=density(b);
    put("copiedTop","");
    put("sign","Canada · "+year);
    put("lit",lit);
    put("litLabel",lit===1?"payphone":"payphones");
    lamps.forEach((l,i)=>l.classList.toggle("on",i<lit));
    slider.value=year;
    slider.setAttribute("aria-valuetext",year+" · "+lit+" payphones per 10,000 households");
    $("back").disabled=year===first;
    $("ahead").disabled=year===last;
    $("run").parentElement.hidden=active();
    put("key",lit+" lit of "+max+" · Highest rate in the series is "+max+" per 10,000.");
    $("pair").hidden=active();
    $("game").hidden=!active();
    put("challenge",active()?"Exit quiz":"Guess the year");
    put("thenTitle",active()?"Guess the year":"Then and now");
    if(!active()) pairs(row(from),b);
    else if (pending()) put("proof","After your guess, check the two years in the original table.");
    else explain(current().before,current().after);
  }
  return {
    draw, stop, leave, start, active, pending,
    setFrom:y=>{from=y;},
    selection:()=>({from,...(active()?{quiz:current().mark}:{})}),
  };
}
