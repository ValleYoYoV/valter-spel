/* ══════════════════════════════════════════════════════════════════════
   Rökprov för main.js.
   sim.js testar stridsmotorn och shot.js grafiken, men main.js — HUD:en,
   skärmarna, dialogrutan, tangenterna och karaktärsskaparen — körs bara i
   webbläsaren. Här sätts en tillräckligt stor DOM-attrapp upp för att
   main.js ska kunna starta, en hel genomspelning simuleras via riktiga
   knapptryck, och varje bildruta ritas. Allt som kastar ett fel syns.

       node test/boot.js
   ══════════════════════════════════════════════════════════════════════ */

var fs = require("fs"), path = require("path"), vm = require("vm");
var Raster = require("./raster.js").Raster;

var JS = path.join(__dirname, "..", "js");
var errors = [], warn = [];

/* ── DOM-attrapp ────────────────────────────────────────────────────── */
function El(id){
  this.id = id;
  this.children = [];
  this.style = {};
  this.dataset = {};
  this.value = "";
  this.textContent = "";
  this._cls = {};
  var self = this;
  this.classList = {
    add:    function(c){ self._cls[c] = true; },
    remove: function(c){ delete self._cls[c]; },
    contains: function(c){ return !!self._cls[c]; }
  };
  this._listeners = {};
}
El.prototype.appendChild = function(c){ this.children.push(c); return c; };
El.prototype.addEventListener = function(t, f){ (this._listeners[t] = this._listeners[t] || []).push(f); };
El.prototype.setAttribute = function(){};
El.prototype.getContext = function(){ return this._ctx || (this._ctx = new Raster(this.width || 480, this.height || 270)); };
El.prototype.focus = function(){};

var els = {};
function el(id){ return els[id] || (els[id] = new El(id)); }
el("game").width = 480;  el("game").height = 270;
el("prev").width = 180;  el("prev").height = 220;

/* knapparna för kille/tjej, som main.js hittar via querySelectorAll */
var genderBtns = [new El("g-kille"), new El("g-tjej")];
genderBtns[0].dataset.g = "kille";
genderBtns[1].dataset.g = "tjej";

var winListeners = {};
var rafQueue = [];

var sandbox = {
  Math: Math, JSON: JSON, console: console, Date: Date,
  setTimeout: function(){ return 0; }, clearTimeout: function(){},
  setInterval: function(){ return 0; }, clearInterval: function(){},
  isFinite: isFinite, parseInt: parseInt, parseFloat: parseFloat,
  performance: { now: function(){ return Date.now(); } },
  requestAnimationFrame: function(f){ rafQueue.push(f); return rafQueue.length; },
  /* Segerskärmen laddar om sidan — här är det signalen att spelet
     spelades igenom hela vägen, och att vi kan sluta. */
  location: { reload: function(){ sandbox.__reloaded = true; } }
};
sandbox.window = sandbox;
sandbox.global = sandbox;
sandbox.window.addEventListener = function(t, f){ (winListeners[t] = winListeners[t] || []).push(f); };
sandbox.addEventListener = sandbox.window.addEventListener;
sandbox.innerWidth = 1920; sandbox.innerHeight = 1080;
sandbox.AudioContext = null;                       // inget ljud i Node
sandbox.document = {
  getElementById: el,
  createElement: function(){ return new El("ny"); },
  querySelectorAll: function(sel){
    if(sel.indexOf("genderRow") >= 0) return genderBtns;
    return [];
  },
  fonts: { ready: { then: function(){} } }
};

/* ── Kör spelets script-taggar i samma ordning som index.html ───────── */
var vctx = vm.createContext(sandbox);
["sprites.js","backgrounds.js","sound.js","fighters.js","levels.js","main.js"]
.forEach(function(f){
  try {
    vm.runInContext(fs.readFileSync(path.join(JS, f), "utf8"), vctx, {filename:f});
  } catch(e){ errors.push("kunde inte ladda " + f + ": " + e.message); }
});

function fireKey(code){
  (winListeners.keydown || []).forEach(function(f){
    try { f({code:code, repeat:false, preventDefault:function(){}}); }
    catch(e){ errors.push("keydown " + code + ": " + e.message + "\n" + e.stack.split("\n")[1]); }
  });
}
function releaseKey(code){
  (winListeners.keyup || []).forEach(function(f){
    try { f({code:code}); } catch(e){ errors.push("keyup " + code + ": " + e.message); }
  });
}
var t = 0;
function tickFrames(n){
  for(var i = 0; i < n; i++){
    t += 1000 / 60;
    var q = rafQueue; rafQueue = [];
    for(var j = 0; j < q.length; j++){
      try { q[j](t); }
      catch(e){ errors.push("bildruta: " + e.message + "\n   " + e.stack.split("\n")[1]); return; }
    }
  }
}

/* ── 1. Karaktärsskaparen ───────────────────────────────────────────── */
tickFrames(3);                                     // förhandsvisningen ritas
var step1 = errors.length;

/* välj tjej, byt färger, skriv namn */
try {
  genderBtns[1].onclick();
  el("shirtRow").children[4].onclick();
  el("hairRow").children[2].onclick();
  el("skinRow").children[2].onclick();
  el("nameIn").value = "valter";
  (el("nameIn")._listeners.input || []).forEach(function(f){ f(); });
} catch(e){ errors.push("karaktarsskaparen: " + e.message); }
var createdName = el("pname").textContent;

/* ── 2. Starta spelet ───────────────────────────────────────────────── */
try { el("startBtn").onclick(); } catch(e){ errors.push("startknappen: " + e.message); }
tickFrames(5);

/* ── 3. Spela igenom med riktiga tangenttryck ───────────────────────── */
var w = null;
/* världen bor inne i main.js IIFE — nås via en ruta av spelet istället:
   vi styr blint med tangenter och kontrollerar att inget kastar fel. */
var FRAMES = 60 * 60 * 8, f = 0, held = null;

function pressOnce(code){ fireKey(code); releaseKey(code); }

while(f < FRAMES){
  f++;
  /* enter varannan sekund tar oss genom intro, dialoger och clear-skärmar */
  if(f % 30 === 0) pressOnce("Enter");
  /* gå höger mot fienderna */
  if(f % 120 === 1){ fireKey("ArrowRight"); held = "ArrowRight"; }
  if(f % 120 === 60 && held){ releaseKey(held); held = null; }
  /* slå och sparka */
  if(f % 11 === 0) pressOnce("KeyJ");
  if(f % 37 === 0) pressOnce("KeyK");
  if(f % 53 === 0) pressOnce("KeyW");
  /* blocka ibland */
  if(f % 97 === 0) fireKey("KeyL");
  if(f % 97 === 20) releaseKey("KeyL");
  tickFrames(1);
  if(errors.length > step1) break;
  if(sandbox.__reloaded) break;                    // segerskärmen nådd
}

/* ── 4. Paus och ljud ───────────────────────────────────────────────── */
pressOnce("KeyP"); tickFrames(3);
pressOnce("KeyP"); tickFrames(3);
pressOnce("KeyM"); tickFrames(3);
pressOnce("KeyM"); tickFrames(3);

/* ── 5. Att något faktiskt ritades ──────────────────────────────────── */
var buf = el("game").getContext().buf;
var uniq = {}, i;
for(i = 0; i < buf.length; i += 3)
  uniq[buf[i] + "," + buf[i+1] + "," + buf[i+2]] = 1;
var colors = Object.keys(uniq).length;

/* ── Resultat ───────────────────────────────────────────────────────── */
console.log("\n─ ROKPROV AV main.js ───────────────────────────────");
console.log("  bildrutor korda:        " + f);
console.log("  namnet i forhandsvisn.: " + createdName);
console.log("  canvas-storlek satt:    " + el("game").style.width + " x " + el("game").style.height);
console.log("  skaparen dold:          " + el("creator").classList.contains("gone"));
console.log("  hjalptexten visas:      " + el("hint").classList.contains("show"));
console.log("  unika farger pa skarm:  " + colors);
if(warn.length) console.log("  noteringar:             " + warn.join("; "));

var checks = [];
function check(n, ok, x){ checks.push([n, ok, x || ""]); }
check("main.js laddar utan fel", errors.length === 0);
check("namnet plockas upp fran rutan", createdName === "VALTER", createdName);
check("canvasen far en storlek", !!el("game").style.width, el("game").style.width);
check("karaktarsskaparen stangs", el("creator").classList.contains("gone"));
check("hjalptexten tands", el("hint").classList.contains("show"));
check("nagot ritas faktiskt upp", colors > 40, colors + " farger");
check("alla skarmar overlevde ritningen", errors.length === 0);
/* Att segerskärmen nåddes betyder att intro, dialogruta, LEVEL CLEAR
   och segerskärmen alla har ritats minst en gang utan att kasta fel. */
check("spelat igenom hela vagen till seger", !!sandbox.__reloaded,
      "bildrutor: " + f);

console.log("\n─ KONTROLLER ──────────────────────────────────────");
var bad = 0;
checks.forEach(function(c){
  if(!c[1]) bad++;
  console.log("  " + (c[1] ? "OK  " : "FEL ") + c[0] + (c[2] ? "   [" + c[2] + "]" : ""));
});
if(errors.length){
  console.log("\n─ FEL ─────────────────────────────────────────────");
  errors.slice(0, 8).forEach(function(e){ console.log("  " + e); });
  if(errors.length > 8) console.log("  ... och " + (errors.length - 8) + " till");
}
console.log("\n" + (bad ? bad + " kontroll(er) misslyckades" : "Allt gick igenom") + "\n");
process.exit(bad ? 1 : 0);
