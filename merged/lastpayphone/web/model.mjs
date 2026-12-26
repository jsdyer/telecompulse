export const ratio = (value, start) => Math.round((value * 100) / start);
export function wall(rows, year, mode) {
  const row = rows.find((r) => r[0] === year);
  const key = mode === "count" ? 1 : 5;
  return { row, value: row[key], lit: ratio(row[key], rows[0][key]), key };
}

// Source precision is 0.1 payphone per 1,000 households.
export const density = row => Math.round(row[2]*10);
export function comparison(a, b) {
  const start = density(a), end = density(b);
  return {
    start, end, delta:end-start,
    percent: start ? Math.abs(end-start)/start*100 : null,
    spacing: end ? Math.round(10000/end) : null,
  };
}
export function crossing(rows, threshold) {
  const index = rows.findIndex(row => density(row)<threshold);
  return index>0 ? {year:rows[index][0], before:rows[index-1], after:rows[index]} : null;
}
export function shuffle(list, random = Math.random) {
  const seq = [...list];
  for (let i=seq.length-1; i>0; i--) {
    const j=Math.floor(random()*(i+1));
    [seq[i],seq[j]]=[seq[j],seq[i]];
  }
  return seq;
}
export function rounds(rows, marks, first, random = Math.random) {
  const years = rows.map(row => row[0]);
  return [first,...shuffle(marks.filter(n=>n!==first),random)].map(mark=>{
    const entry = crossing(rows,mark);
    if (!entry) throw new RangeError("No observed crossing");
    const others = shuffle(years.filter(y=>y!==entry.year),random).slice(0,3);
    return {mark, ...entry, options:[...others,entry.year].sort((a,b)=>a-b)};
  });
}
