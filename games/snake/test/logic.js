/* Headless-test av Snake: kör spelets script i en vm med stubbad DOM. */
const fs = require("fs");
const vm = require("vm");

const html = fs.readFileSync(
  require("path").join(__dirname, "..", "index.html"),
  "utf8"
);
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) throw new Error("hittade inget script");
const code = m[1];

/* ── Stubbad canvas-kontext: allt är no-op men vi räknar anropen ── */
const calls = {};
const ctxStub = new Proxy({}, {
  get(t, k) {
    if (k === "fillStyle" || k === "strokeStyle" || k === "lineWidth" ||
        k === "lineCap" || k === "font" || k === "textAlign") return t[k];
    return (...a) => { calls[k] = (calls[k] || 0) + 1; };
  },
  set(t, k, v) { t[k] = v; return true; }
});

function fakeEl(id) {
  const el = {
    id, innerHTML: "", textContent: "", children: [],
    classList: { add() {}, remove() {}, contains() { return false; } },
    style: { setProperty() {} },
    addEventListener() {}, removeEventListener() {},
    getContext: () => ctxStub,
    getAttribute: () => null,
    closest: () => null,
    width: 640, height: 480
  };
  return el;
}

const els = {};
const store = {};
let rafCount = 0;

const sandbox = {
  console,
  document: {
    getElementById(id) { return (els[id] = els[id] || fakeEl(id)); },
    createElement: (t) => fakeEl(t)
  },
  window: { addEventListener() {}, AudioContext: null },
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  },
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => { rafCount++; },   /* ingen riktig loop */
  Math, Date, JSON, parseInt, String, Number, setTimeout: () => {},
};
sandbox.window.localStorage = sandbox.localStorage;
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: "snake.js" });

const S = sandbox;
let fails = 0, passed = 0;
function ok(name, cond, extra) {
  if (cond) { passed++; console.log("  PASS  " + name); }
  else { fails++; console.log("  FAIL  " + name + (extra ? "  → " + extra : "")); }
}

console.log("\n== Start & grundtillstånd ==");
ok("menyläge vid laddning", S.state === "menu", "state=" + S.state);
ok("masken är 3 lång", S.snake.length === 3);
ok("render körde utan krasch", (calls.fillRect || 0) > 0);
S.start();
ok("start() sätter play", S.state === "play");
ok("poäng nollad", S.score === 0);

console.log("\n== Rörelse ==");
let hx = S.snake[0].x;
S.step();
ok("huvudet flyttade sig ett steg höger", S.snake[0].x === hx + 1, "x=" + S.snake[0].x);
ok("längden oförändrad utan mat", S.snake.length === 3, "len=" + S.snake.length);

console.log("\n== Äta äpple ==");
/* lägg äpplet direkt framför huvudet */
S.food = { x: S.snake[0].x + 1, y: S.snake[0].y };
S.step();
ok("poäng +10", S.score === 10, "score=" + S.score);
ok("masken växte till 4", S.snake.length === 4, "len=" + S.snake.length);
ok("nytt äpple finns", !!S.food && S.food.x >= 0 && S.food.x < 20);
ok("nytt äpple ligger inte i masken",
   !S.snake.some(s => s.x === S.food.x && s.y === S.food.y));

console.log("\n== Vänd 180° ska ignoreras ==");
const before = S.dir.x;
S.turn("left");
S.step();
ok("fortsätter höger trots vänstertryck", S.dir.x === before, "dir=" + JSON.stringify(S.dir));

console.log("\n== Svansrutan är laglig ==");
/* kör en lång mask i en ring: svansen flyttar sig samma steg som huvudet */
S.start();
S.snake = [{x:5,y:5},{x:4,y:5},{x:4,y:6},{x:5,y:6}];
S.dir = {x:1,y:0}; S.queued = []; S.food = {x:19,y:14}; S.bonus = null;
S.turn("down"); S.step();          /* ner på 5,6 — gamla svansen */
ok("krockar inte med rutan svansen lämnar", S.state === "play", "state=" + S.state);

console.log("\n== Vägg ==");
S.start();
S.snake = [{x:19,y:7},{x:18,y:7},{x:17,y:7}];
S.dir = {x:1,y:0}; S.queued = []; S.food = {x:1,y:1}; S.bonus = null;
S.step();
ok("död vid staketet", S.state === "dead", "state=" + S.state);

console.log("\n== Bita sig själv ==");
S.start();
S.snake = [{x:5,y:5},{x:6,y:5},{x:6,y:6},{x:5,y:6},{x:4,y:6},{x:4,y:5}];
S.dir = {x:0,y:1}; S.queued = []; S.food = {x:19,y:14}; S.bonus = null;
S.step();   /* 5,5 → 5,6 som är kropp (index 3, inte svansen) */
ok("död vid självbett", S.state === "dead", "state=" + S.state);

console.log("\n== Rekord sparas ==");
S.start();
S.setScore(130);
S.snake = [{x:19,y:3},{x:18,y:3},{x:17,y:3}];
S.dir = {x:1,y:0}; S.queued = []; S.food = {x:1,y:1}; S.bonus = null;
S.step();                        /* dör mot väggen med 130 poäng */
ok("rekordet skrevs till localStorage", store.snake_best === "130", JSON.stringify(store));
ok("best-variabeln uppdaterad", S.best === 130, "best=" + S.best);
S.start(); S.setScore(5);
S.snake = [{x:19,y:3},{x:18,y:3},{x:17,y:3}];
S.dir = {x:1,y:0}; S.queued = []; S.food = {x:1,y:1}; S.bonus = null;
S.step();
ok("lägre poäng skriver inte över rekordet", store.snake_best === "130", store.snake_best);

console.log("\n== Guldäpple ==");
S.start();
S.score = 40; S.bonus = null;
S.food = { x: S.snake[0].x + 1, y: S.snake[0].y };
S.step();                       /* 40 → 50, ska trigga bonus */
ok("guldäpple dök upp vid 50 poäng", !!S.bonus, "bonus=" + JSON.stringify(S.bonus));
if (S.bonus) {
  const t = S.bonus.left;
  S.step();
  ok("nedräkningen tickar", S.bonus === null || S.bonus.left === t - 1);
}
S.start();
S.bonus = { x: S.snake[0].x + 1, y: S.snake[0].y, total: 42, left: 42 };
S.food = { x: 19, y: 14 };
S.step();
ok("guldäpple ger 50 poäng", S.score === 50, "score=" + S.score);
ok("guldäpplet försvann efter att det ätits", S.bonus === null);

console.log("\n== Långt parti utan krasch ==");
S.start();
let steps = 0, deaths = 0;
for (let i = 0; i < 4000 && steps < 4000; i++) {
  if (S.state !== "play") { deaths++; S.start(); }
  /* enkel bot: gå mot äpplet, men aldrig rakt bakåt */
  const h = S.snake[0], f = S.food || { x: 0, y: 0 };
  const want = [];
  if (f.x > h.x) want.push("right"); else if (f.x < h.x) want.push("left");
  if (f.y > h.y) want.push("down");  else if (f.y < h.y) want.push("up");
  want.push("right", "down", "left", "up");
  for (const w of want) {
    const d = { right:{x:1,y:0}, left:{x:-1,y:0}, up:{x:0,y:-1}, down:{x:0,y:1} }[w];
    if (d.x === -S.dir.x && d.y === -S.dir.y) continue;
    const nx = h.x + d.x, ny = h.y + d.y;
    if (nx < 0 || ny < 0 || nx >= 20 || ny >= 15) continue;
    if (S.snake.slice(0, -1).some(s => s.x === nx && s.y === ny)) continue;
    S.queued = [d];
    break;
  }
  S.step(); steps++;
  S.render();
}
ok("4000 steg + rendering utan undantag", steps === 4000, "steg=" + steps);
console.log("     (botten dog " + deaths + " gånger, längsta mask nu " + S.snake.length + ")");

console.log("\n== Paus ==");
S.start(); S.togglePause();
ok("paus stoppar play", S.state === "pause");
S.togglePause();
ok("fortsätt återgår till play", S.state === "play");

console.log("\n" + passed + " klarade, " + fails + " misslyckades");
process.exit(fails ? 1 : 0);
