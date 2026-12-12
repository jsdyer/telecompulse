import {pair} from './compare.mjs';
export const sources = ['internet','broadband','mobile'];
export const valid = (id, value, period) => /^[A-Z0-9]{3}$/.test(id) && period.endsWith('-01');

export function comparison(data, a, b) {
  const annual = code => Object.entries(data.rows).filter(([,row]) => Object.hasOwn(row,code))
    .map(([date,row]) => ({year:Number(date.slice(0,4)), value:row[code]}));
  const rows = pair(annual(a),annual(b),'value');
  const common = rows.filter(r => r.a != null && r.b != null);
  return {rows, common};
}
