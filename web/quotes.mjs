// Amounts stay in integer cents until display or the explicit Plan Cost export.
const cents = (raw, label, required = false) => {
  const text = raw.trim();
  if (!text && !required) return 0;
  if (!/^(?:\d+|\d*\.\d{1,2})$/.test(text) || Number(text) > 100000)
    throw Error('Enter '+label+' from $0 to $100,000 with up to two decimal places.');
  return Math.round(Number(text) * 100);
};

export function readQuote(fields) {
  if (Object.values(fields).every(v=>!v.trim())) return null;
  const regular=cents(fields.regular,'the monthly price',true);
  const promo=cents(fields.promo,'the promo price');
  const fee=cents(fields.fee,'the monthly fee');
  const setup=cents(fields.setup,'the one-time cost');
  const credit=cents(fields.credit ?? '','the credit');
  const duration=Number(fields.duration);
  if (fields.promo.trim() || fields.duration.trim()) {
    if (!fields.promo.trim() || !/^\d+$/.test(fields.duration.trim()) || duration<1 || duration>120)
      throw Error('For a promotion, enter its price and 1 to 120 whole months.');
  }
  if (Math.max(regular,promo)+fee>10000000) throw Error('Keep each rate including monthly fees at or below $100,000.');
  return {regular,promo,duration,fee,setup,credit};
}

export function cost(offer,months) {
  const {regular,promo,duration,fee,setup,credit}=offer;
  const intro=Math.min(months,duration);
  const service=promo*intro + regular*(months-intro);
  const total=service+fee*months+setup-credit;
  return {total,average:Math.sign(total)*Math.round(Math.abs(total)/months),service:Math.round(service/months)};
}

export function planFile(offers,months) {
  // Plan Cost v1 accepts a recurring equipment line with a fixed stop date.
  // Add ongoing mandatory fees to both rates instead, so extending the term works.
  return {version:1, months, offers:offers.map(({regular,promo,duration,fee,setup,credit},i)=>({
    name:'Offer '+(i?'B':'A'), monthly:(regular+fee)/100, promo:duration?(promo+fee)/100:0,
    promoMonths:duration, setup:setup/100, credit:credit/100, creditMonth:1
  }))};
}

export function complaintLink(province,service) {
  const query=new URLSearchParams({place:province,line:service==='Mobile'?'Wireless':'Internet'});
  return '/ccts-ledger/?'+query+'#issues';
}
