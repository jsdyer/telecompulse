import {readQuote,cost,planFile,complaintLink} from './quotes.mjs';

const byId=id=>document.getElementById(id);
const sheet=byId('quotes');
const money=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
const dollars=cents=>money.format(cents/100);
const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const sides=['A','B'];
const labels={regular:'Regular price / month',promo:'Promo price / month',duration:'Promo months',fee:'Extra fees / month',setup:'One-time fees',credit:'One-time credit'};
const field=(key,s)=>byId('quote-'+key+'-'+s);
let survey,transfer;

for (const [key,label] of Object.entries(labels)) {
  const row=element('div','');
  row.className='quote-row';
  row.append(element('span',label));
  for (const s of sides) {
    const input=element('input','');
    input.id='quote-'+key+'-'+s;
    input.type='text';
    input.autocomplete='off';
    input.dataset.side=s;
    input.inputMode=key==='duration'?'numeric':'decimal';
    input.placeholder=key==='regular'?'Required':'—';
    input.setAttribute('aria-label','Offer '+s+' · '+label);
    row.append(input);
  }
  byId('quote-fields').append(row);
}

function result(side,months) {
  const out=byId('bill-'+side);
  out.replaceChildren(element('b','Offer '+side));
  try {
    const offer=readQuote(Object.fromEntries(Object.keys(labels).map(k=>[k,field(k,side).value])));
    if (!offer) {
      out.append(element('p','Enter a regular monthly price to start.'));
      return null;
    }
    const {total,average,service}=cost(offer,months);
    out.append(element('strong',dollars(average)+'/mo'),element('p',dollars(total)+' over '+months+' months'));
    const schedule=offer.duration
      ? dollars(offer.promo+offer.fee)+'/mo for '+offer.duration+(offer.duration===1?' month.':' months.')+
        ' From month '+(offer.duration+1)+', '+dollars(offer.regular+offer.fee)+'/mo.'
      : dollars(offer.regular+offer.fee)+'/mo throughout.';
    out.append(element('small',schedule+(offer.setup?' Plus '+dollars(offer.setup)+' once.':'')+
      (offer.credit?' Less '+dollars(offer.credit)+' credit.':'')));
    if(total<0)out.append(element('p','The credit exceeds the charges. Check eligibility and refund limits.'));
    if (byId('match-'+side).checked && !byId('match-'+side).disabled && survey.amount!=null) {
      const delta=service-Math.round(survey.amount*100);
      const comparison=delta===0?'equal to':dollars(Math.abs(delta))+'/mo '+(delta<0?'below':'above');
      out.append(element('p','Service alone · '+dollars(service)+'/mo, '+comparison+' the survey average.'));
    }
    return offer;
  } catch (error) {
    out.append(element('p',error.message));
    return null;
  }
}

function verdict(pair,term) {
  const difference=cost(pair[0],term).total-cost(pair[1],term).total;
  return difference===0?'Both cost the same over '+term+(term===1?' month.':' months.'):
    'Offer '+(difference<0?'A':'B')+' saves '+dollars(Math.abs(difference))+' over '+term+(term===1?' month.':' months.');
}

// Recalculate from the original terms and integer cents for every horizon.
// Never extrapolate a rounded monthly average past the end of a promotion.
function schedule(pair) {
  const slider = byId('month');
  const complete = pair.every(Boolean);
  byId('schedule').hidden = !complete;
  slider.oninput = null;
  if (!complete) return;
  const inspect = () => {
    const months = Number(slider.value);
    const totals = pair.map(offer => cost(offer, months).total);
    const scale = Math.max(...totals, 1);
    byId('month-number').textContent = months;
    for (const [i, side] of ['a', 'b'].entries()) {
      const bar = byId('cost-' + side);
      // A credit can exceed the bill. Keep exact amounts, omit both bars.
      bar.hidden = totals.some(value => value < 0);
      bar.max = scale;
      bar.value = Math.max(0, totals[i]);
      bar.setAttribute('aria-valuetext', dollars(totals[i]));
      byId('total-' + side).textContent = dollars(totals[i]);
    }
    byId('month-gap').textContent = verdict(pair, months);
  };
  slider.oninput = inspect;
  inspect();
}

function update() {
  const term=Number(byId('quote-term').value);
  const pair=sides.map(s=>result(s,term));
  const complete=pair.every(Boolean);
  schedule(pair);
  const filled = !!sheet.querySelector('input[type="text"]:not(:placeholder-shown)');
  for (const example of document.querySelectorAll('.examples a, a[data-story]')) example.target = filled ? '_blank' : '_self';
  byId('quote-winner').hidden=!complete;
  byId('quote-winner').textContent=complete?verdict(pair,term)+' '+verdict(pair,term===12?24:12):'';
  transfer=complete?planFile(pair,term):null;
  byId('quote-export').disabled=!transfer;
  byId('quote-transfer').hidden=!complete;
}

export function setSurvey({service,plan,speed,year,regions}) {
  const saved=byId('quote-region').value;
  const tier=[service,plan,speed].filter(Boolean).join(' · ');
  if (tier!==survey?.tier) for(const s of sides) byId('match-'+s).checked=false;
  byId('quote-region').replaceChildren(...regions.map(r=>new Option(r.label,r.label)));
  if (regions.some(r=>r.label===saved)) byId('quote-region').value=saved;
  function refresh() {
    survey={...regions[byId('quote-region').selectedIndex],tier};
    const amount=survey.amount;
    const possible=amount!=null && !!plan && speed!=='Lowest price' && (service!=='Mobile'||!!speed);
    const towns=survey.towns || 'No detailed town list for this selection.';
    byId('quote-reference').textContent=year+' · '+tier+' · '+(amount==null?'No published average':money.format(amount)+'/mo')+' · '+towns;
    byId('quote-match').hidden=!possible;
    byId('quote-offers').hidden=!amount && amount!==0;
    byId('match-title').textContent='Which offers match '+tier+'?';
    for (const s of sides) {
      byId('match-'+s).disabled=!possible;
      if (!possible) byId('match-'+s).checked=false;
    }
    byId('quote-limit').textContent=possible?
      'Tick only matching plans. The comparison uses service alone before your extra fees. Survey prices may exclude some discounts and do not establish availability at your address.':
      'The survey comparison needs a published average and a specific speed tier. You can still compare your two offers.';
    const link=byId('quote-issues');
    link.href=complaintLink(survey.province,service);
    link.textContent='CCTS Ledger · '+(service==='Mobile'?'Wireless':'Internet')+' complaints in '+survey.province;
    update();
  }
  byId('quote-region').onchange=refresh;
  refresh();
}

const sampleMatches=new Set();
function fill(sample) {
  sampleMatches.clear();
  byId('quote-example').disabled=false;
  byId('quote-label').textContent=sample?'Example prices · edit any amount or clear both to start fresh.':'';
  for (const s of sides) {
    for (const k of Object.keys(labels)) field(k,s).value=sample?.[s]?.[k] ?? '';
    byId('match-'+s).checked=!!sample && !byId('match-'+s).disabled;
    if (byId('match-'+s).checked) sampleMatches.add(s);
  }
  byId('quote-term').value=byId('month').value='12';
  update();
}
sheet.addEventListener('input',event=>{
  if (event.target.id === 'month') return;
  if (event.target.id === 'quote-term') byId('month').value = event.target.value;
  const side=event.target.dataset.side;
  if (side) {
    // The demo assumes a matching tier. Real prices need an explicit match.
    if (sampleMatches.delete(side)) byId('match-'+side).checked=false;
    byId('quote-label').textContent='';
    byId('quote-example').disabled=!!sheet.querySelector('input[type="text"]:not(:placeholder-shown)');
  }
  if(event.target.id.startsWith('match-')) sampleMatches.delete(event.target.id.slice(-1));
  if(event.target.id!=='quote-region')update();
});
byId('quote-offers').onclick=()=>{ byId('report-details').open=true; };
byId('quote-example').onclick=()=>fill({A:{regular:70,promo:50,duration:6,setup:60},B:{regular:66}});
byId('quote-clear').onclick=()=>fill(null);
byId('quote-export').onclick=()=>{
  if (!transfer) return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(transfer)],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;
  a.download='telecom-offers.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
