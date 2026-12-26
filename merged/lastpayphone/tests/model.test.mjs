import test from "node:test";
import assert from "node:assert/strict";
import { wall } from "../web/model.mjs";
test("The wall switches measure, not the denominator year", () => {
  const data = [
    [2013, 84870, 0, 0, 0, 559.15],
    [2025, 13429, 0, 0, 0, 96.91],
  ];
  assert.equal(wall(data, 2025, "count").lit, 16);
  assert.equal(wall(data, 2025, "revenue").lit, 17);
  assert.equal(wall(data, 2013, "count").lit, 100);
});

import { readFileSync } from "node:fs";
import { comparison, density, crossing, rounds } from "../web/model.mjs";
const {rows,thresholds}=JSON.parse(readFileSync(new URL("../web/series.json",import.meta.url)));
test("Rescale the reported rate and keep the comparison denominator",()=>{
  assert.deepEqual(rows.map(density),[61,56,48,39,31,25,20,18,16,12,11,9,8]);
  const move=comparison(rows[0],rows.at(-1));
  assert.equal(move.delta,-53);
  assert.equal(move.percent.toFixed(1),"86.9");
  assert.equal(move.spacing,1250);
  assert.equal(comparison(rows.at(-1),rows[0]).percent,662.5);
  assert.equal(comparison(rows[0],rows[0]).delta,0);
});
test("Crossing is strictly below the mark, never the starting observation",()=>{
  assert.equal(crossing(rows,10).year,2024);
  assert.equal(crossing(rows,20).year,2020);
  assert.equal(crossing(rows,62),null);
  assert.equal(crossing(rows,8),null);
});
test("A shared mark starts a new deck, which consumes each mark once",()=>{
  const extra=[...thresholds,12];
  const cards=rounds(rows,extra,12,()=>.7);
  assert.equal(cards[0].year,2023);
  assert.equal(cards.length,extra.length);
  assert.deepEqual(new Set(cards.map(c=>c.mark)),new Set(extra));
  for(const {year,options} of cards){
    assert.ok(options.includes(year));
    assert.equal(new Set(options).size,4);
  }
});
