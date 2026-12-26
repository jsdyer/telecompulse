import {
  $,
  el,
  put,
  fmt,
  action,
  modes,
  param,
  save,
  open,
  historyBars,
  play,
} from "./ui.mjs";
import { density, shuffle, wall } from "./model.mjs";
import { town } from "./town.mjs";
open((data) => {
  const { rows } = data;
  const years = rows.map((r) => r[0]),
    first = years[0],
    last = years.at(-1);
  let mode = param("mode", ["count", "revenue", "homes"], "homes"),
    year = param("year", years, mode==="homes"?last:first);
  const city = town(data,choose,render);
  city.setFrom(param("from",years,first));
  const mark = param("quiz",data.thresholds,null);
  const file=$("sources").querySelectorAll("a")[1].href;
  $("quick").onclick=()=>$("challenge").click();
  const phones = Array.from({ length: 100 }, () => {
    const img = el("img", null, $("wall"));
    img.src = "./icon.svg";
    img.alt = "";
    return img;
  });
  const slider = $("year");
  slider.min = first;
  slider.max = last;
  function choose(y) {
    year = y;
    render();
  }
  function change(m) {
    if (m===mode && !city.active()) return;
    city.leave();
    mode = m;
    put("answer", "");
    if (mode!=="homes") question();
    render();
  }
  const stop = play($("play"), first, last, () => year, choose, 710);
  slider.oninput = () => {
    stop();
    choose(+slider.value);
  };
  function question() {
    $("guessbox").hidden = false;
    const count = mode === "count";
    put(
      "question",
      count
        ? "For every 100 phones in " +
            first +
            ", how many were reported in " +
            last +
            "?"
        : "For every $100 earned per phone in " +
            first +
            ", how much was earned in " +
            last +
            "?",
    );
    const correct = wall(rows, last, mode).lit;
    $("guesses").replaceChildren();
    for (const n of shuffle([correct - 9, correct, correct + 18, correct + 40])) {
      action($("guesses"), (count ? "" : "$") + n, () => {
        stop();
        $("guessbox").hidden = true;
        put(
          "answer",
          (n === correct ? "Right! " : "Your guess was " + n + ". ") +
            (count
              ? correct + " phones per 100."
              : "About $" + correct + " per $100.") +
            " See the " +
            last +
            " figures below.",
        );
        el("a"," CRTC · "+(count?"LLD7":"LLD6")+".csv · row 5 ↗",$("answer")).href=file;
        choose(last);
      });
    }
  }
  $("reset").onclick = () => {
    stop();
    year = first;
    change(mode === "count" ? "revenue" : "count");
  };
  function render() {
    const homes = mode==="homes";
    $("town").hidden=!homes;
    $("original").hidden=homes;
    $("copied").replaceChildren();
    $("quick").hidden=!homes || city.active();
    $("history").parentElement.hidden=city.active();
    $("details").parentElement.hidden=city.pending();
    if (homes) city.draw(year);
    const row = rows.find(r=>r[0]===year);
    const count = mode === "count";
    const format = n=>homes || count?fmt(n):"$"+fmt(n,2);
    if(!homes) renderWall(format);
    modes(mode, (m) => {
      stop();
      city.stop();
      change(m);
    });
    // Mobile subscriptions use a different population and may end earlier.
    const mobile = $("mobile-year");
    const available = mobile.dataset.mobileYears.split(",").filter(Boolean);
    const shared = available.filter(y => Number(y) <= year).at(-1);
    mobile.hidden = !shared;
    if (shared) {
      mobile.href = "../#world?indicator=mobile&a=CAN&b=USA&year=" + shared;
      mobile.textContent = "Compare mobile subscriptions per 100 people in Canada and the US · " + shared + " →";
    }
    const list = $("details");
    put("snapshot","Large Canadian phone companies · "+year);
    list.replaceChildren();
    for (const [label, n] of [
      ["payphones",fmt(row[1])],
      ["annual revenue per phone","$"+fmt(row[5],2)],
      ["per 1,000 households", fmt(row[2], 1)],
      ["coin-operated", fmt(row[3], 1) + "%"],
      ["TTY equipped", fmt(row[4], 1) + "%"],
      ["total revenue", "$" + fmt(row[6], 1) + "M"],
    ]) {
      const p = el("p", null, list);
      el("strong", n, p);
      p.append(label);
    }
    put(
      "trend",
      (homes ? "Payphones per 10,000 households" : count ? "Phones" : "Revenue per phone") + " · " + first + "–" + last,
    );
    historyBars(
      years,
      rows.map(r=>homes?density(r):r[count?1:5]),
      year,
      (y) => {
        stop();
        city.stop();
        choose(y);
      },
      homes ? "phones per 10,000 households" : count ? "phones" : "per phone",
      format,
    );
    save({year,mode,...(homes?city.selection():{})});
  }
  function renderWall(format) {
    const count=mode==="count", {value,lit,key}=wall(rows,year,mode);
    phones.forEach((im, i) => im.classList.toggle("off", i >= lit));
    put("wallTitle", count ? lit + " of 100 phones" : "$" + lit + " of $100");
    put(
      "caption",
      count
        ? "Each lit icon is about 1% of the " + first + " total."
        : "The icons now show revenue per phone as a share of " +
            first +
            " revenue per phone.",
    );
    put("total", format(value));
    put("era", year);
    put(
      "label",
      (count ? "Reported phones" : "Annual revenue per phone") + " in " + year,
    );
    slider.value = year;
    put("wallProof",year+" · "+format(value)+" ÷ "+format(rows[0][key])+" × 100 ≈ "+lit+". ");
    el("a","CRTC · "+(count?"LLD7":"LLD6")+".csv · row 5 in ZIP ↗",$("wallProof")).href=file;
  }
  if(mode!=="homes") question();
  if(mode==="homes" && mark!==null) city.start(mark);
  else render();
});
