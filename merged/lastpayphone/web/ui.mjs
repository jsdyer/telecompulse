export const $ = (id) => document.getElementById(id);
export const fmt = (value, digits = 0) =>
  value == null
    ? "—"
    : value.toLocaleString("en-CA", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
export const put = (id, value) => ($(id).textContent = value);
export function el(tag, text, container, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  if (container) container.append(node);
  return node;
}
export function action(parent, label, fn, selected) {
  const b = el("button", label, parent);
  b.onclick = fn;
  if (selected !== undefined) b.setAttribute("aria-pressed", String(selected));
  return b;
}
export function select(id, values, value, fn) {
  const node = $(id);
  node.replaceChildren(
    ...values.map((x) => new Option(...(Array.isArray(x) ? x : [x, x]))),
  );
  node.value = String(value);
  node.onchange = () => fn(node.value);
}
export const params = new URLSearchParams(location.hash.slice(1));
export const param = (key, values, fallback) =>
  values.find((v) => String(v) === params.get(key)) ?? fallback;
export const save = (values) =>
  history.replaceState(null, "", "#" + new URLSearchParams(values));
export function modes(mode, fn) {
  document.querySelectorAll("[data-mode]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
    b.onclick = () => fn(b.dataset.mode);
  });
}
export function historyBars(
  years,
  values,
  current,
  fn,
  unit,
  format = (x) => fmt(x),
) {
  const chart = $("history"),
    max = Math.max(...values, 1);
  const focus = chart.contains(document.activeElement);
  chart.replaceChildren();
  years.forEach((y, i) => {
    const v = values[i];
    const b = action(chart, null, () => fn(y), current === y);
    b.title =
      String(y) +
      " · " +
      (v == null ? "No observation" : format(v) + " " + unit);
    b.setAttribute("aria-label", b.title);
    const bar = el("i", null, b);
    bar.style.height = (v == null ? 0 : Math.max(1, (v / max) * 88)) + "px";
    b.append(String(y).slice(2, 4));
    el("span", format(v), b, "reading");
    if (focus && current === y) b.focus({ preventScroll: true });
  });
}
export function play(button, first, last, index, go, interval) {
  let timer;
  function stop() {
    clearInterval(timer);
    timer = null;
    button.textContent = "▶ Play";
    document.body.classList.remove("playing");
  }
  button.onclick = () => {
    if (timer) return stop();
    if (index() === last) go(first);
    button.textContent = "Ⅱ Pause";
    document.body.classList.add("playing");
    timer = setInterval(() => {
      go(index() + 1);
      if (index() >= last) stop();
    }, interval);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  return stop;
}
export async function open(start) {
  try {
    const response = await fetch("./series.json");
    if (!response.ok) throw Error("Missing edition");
    const data = await response.json();
    const picker = $("examples");
    select(
      "examples",
      [
        ["Load an example…", "choose"],
        ...data.presets.map(([label, link]) => [label, link]),
      ],
      "choose",
      (v) => {
        if (v !== "choose") {
          history.replaceState(
            null,
            "",
            location.pathname + location.search + (v ? "#" + v : ""),
          );
          location.reload();
        }
      },
    );
    picker.firstChild.disabled = true;
    picker.hidden = data.presets.length < 2;
    $("copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        put("copied", "Link copied");
      } catch {
        const input = el("input", null, $("copied"));
        input.value = location.href;
        input.setAttribute("aria-label", "Link to selection");
        input.select();
      }
    };
    document.querySelector(".skip").onclick = (e) => {
      e.preventDefault();
      $("main").tabIndex = -1;
      $("main").focus();
    };
    $("source-link").onclick = (e) => {
      e.preventDefault();
      $("sources").open = true;
      $("sources").scrollIntoView();
      $("sources").querySelector("summary").focus({ preventScroll: true });
    };
    // A copied comparison can be opened from another example in the same tab.
    // In-page controls use replaceState and never trigger this listener.
    window.addEventListener("hashchange", () => {
      if (!location.hash || location.hash.includes("=")) location.reload();
    });
    $("workspace").hidden = false;
    start(data);
    $("status").hidden = true;
  } catch (e) {
    put(
      "status",
      "Unable to open this edition. Try reloading or use the CSV and source links below.",
    );
    $("workspace").hidden = true;
    console.error(e);
  }
}
