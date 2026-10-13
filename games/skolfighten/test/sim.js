/* ══════════════════════════════════════════════════════════════════════
   Headless-test av Skolfighten.
   Stridsmotorn (fighters.js) rör aldrig DOM, så den kan köras rakt i
   Node. Här sätts en bot att spela igenom alla fyra nivåerna, och
   testet kontrollerar att fiender kan dö, att vågorna går vidare och
   att spelet faktiskt går att vinna.

       node test/sim.js
   ══════════════════════════════════════════════════════════════════════ */

var fs = require("fs"), path = require("path"), vm = require("vm");

var sandbox = { Math:Math, console:console, JSON:JSON };
sandbox.global = sandbox;
var ctxVm = vm.createContext(sandbox);

["sprites.js","fighters.js","levels.js"].forEach(function(f){
  var src = fs.readFileSync(path.join(__dirname,"..","js",f),"utf8");
  vm.runInContext(src, ctxVm, {filename:f});
});

var World = sandbox.World, LEVELS = sandbox.LEVELS, GROUND = sandbox.GROUND;

/* ── Boten ───────────────────────────────────────────────────────────
   Går mot närmaste fiende, slår när den är inom räckvidd och gardar
   när något är på väg mot den. Medvetet inte perfekt — den ska visa
   att spelet går att klara, inte att det är trivialt.
   `skill` 0..1 anger hur ofta boten faktiskt hinner garda — 1.0 är en
   spelare som blockar varje gång, 0.3 är en som mest matar slag.       */
function bot(w, tick, skill){
  var p = w.player, i, best = null, bd = 1e9;
  for(i = 0; i < w.enemies.length; i++){
    var e = w.enemies[i];
    if(e.dead) continue;
    var d = Math.abs(e.x - p.x);
    if(d < bd){ bd = d; best = e; }
  }
  var inp = {left:false,right:false,jump:false,punch:false,kick:false,block:false};
  if(!best) return inp;

  var dir = best.x > p.x ? 1 : -1;

  /* garda när fienden laddar en attack eller en projektil är nära */
  var danger = (best.atk && best.st < best.atk.startup + best.atk.active && bd < 70);
  for(i = 0; i < w.projs.length; i++){
    var pr = w.projs[i];
    if(Math.abs(pr.x - p.x) < 44 && (pr.x - p.x) * pr.dir < 0) danger = true;
  }
  if(danger && Math.random() < skill){ inp.block = true; return inp; }

  if(bd > 36){ if(dir > 0) inp.right = true; else inp.left = true; return inp; }

  /* i närstrid: varva slag och spark */
  if(tick % 26 === 0) inp.kick  = true;
  else if(tick % 9 === 0) inp.punch = true;
  else if(bd > 30){ if(dir > 0) inp.right = true; else inp.left = true; }
  return inp;
}

/* ── En hel genomspelning ───────────────────────────────────────────── */
var look = { skin:"#f4cba2", hair:"#3a2a1c", hairStyle:"short",
             shirt:"#2f7de0", pants:"#2f3a4a", shoes:"#e8eaf2", build:0, tall:0 };

var dt = 1/60, MAX = 60 * 60 * 14;               // 14 minuter speltid som tak

function playthrough(skill, keepLog){
  var w = new World(look, "TESTELEV");
  var tick = 0, deaths = 0, log = [], seen = {}, lvlReached = 0, bail = null;
  var deathsPerLevel = [0,0,0,0];

  while(tick < MAX){
    tick++;
    w.events.length = 0;
    seen[w.state] = (seen[w.state] || 0) + 1;

    if(w.state === "intro"){
      if(keepLog) log.push("NIVA " + w.level().n + " - " + w.level().name);
      lvlReached = Math.max(lvlReached, w.lvl + 1);
      w.nextWave();
      continue;
    }
    if(w.state === "dialogue"){
      if(keepLog) log.push("  dialog: " + w.dialogue.lines.length + " repliker ("
                           + w.dialogue.lines[0].who + ")");
      w.endDialogue();
      continue;
    }
    if(w.state === "levelclear"){
      if(keepLog) log.push("  LEVEL CLEAR  (ko=" + w.kills + " lvl=" + w.plevel
               + " hp=" + Math.round(w.player.hp) + "/" + w.player.maxHp + ")");
      w.player.maxHp += 15;
      w.beginLevel(w.lvl + 1);
      continue;
    }
    if(w.state === "defeat"){
      deaths++; deathsPerLevel[w.lvl]++;
      if(keepLog) log.push("  KNOCKOUT pa niva " + w.level().n
                           + " (forsok " + deaths + ")");
      if(deaths > 25){ bail = "dog " + deaths + " ganger"; break; }
      w.player.hp = w.player.maxHp;
      w.beginLevel(w.lvl);
      continue;
    }
    if(w.state === "victory"){ if(keepLog) log.push("  SEGER!"); break; }

    w.update(dt, bot(w, tick, skill));
  }
  return { w:w, tick:tick, deaths:deaths, log:log, seen:seen,
           lvlReached:lvlReached, bail:bail, deathsPerLevel:deathsPerLevel };
}

/* Huvudkörningen: en skicklig spelare, med full logg. */
var run = playthrough(0.85, true);
var w = run.w, tick = run.tick, deaths = run.deaths,
    log = run.log, seenStates = run.seen, lvlReached = run.lvlReached, fail = run.bail;

/* ── Kontroller ─────────────────────────────────────────────────────── */
var checks = [];
function check(name, ok, extra){ checks.push({name:name, ok:!!ok, extra:extra||""}); }

check("spelet natt alla " + LEVELS.length + " nivaer", lvlReached === LEVELS.length,
      "kom till niva " + lvlReached);
check("spelet gar att vinna", w.state === "victory", "slutlage: " + w.state);
check("fiender kan dodas helt", w.kills >= 9, "ko: " + w.kills);
check("spelaren gar upp i niva", w.plevel >= 3, "niva: " + w.plevel);
check("kombon raknas", w.bestCombo >= 3, "basta: " + w.bestCombo);
check("spelaren tar skada", w.hitsTaken > 0, "traffar tagna: " + w.hitsTaken);
check("bossdialoger visades", (seenStates.dialogue || 0) >= 2,
      "dialoglagen: " + (seenStates.dialogue || 0));
check("spelaren star kvar pa golvet", Math.abs(w.player.y - GROUND) < 1,
      "y=" + w.player.y.toFixed(1));
check("inga figurer utanfor arenan",
      w.enemies.every(function(e){ return e.x > -50 && e.x < sandbox.VW + 80; }), "");
check("slingan tog inte for lang tid", tick < MAX, "tickar: " + tick);
check("inga NaN i spelarens varden",
      isFinite(w.player.hp) && isFinite(w.player.x) && isFinite(w.player.y), "");

/* ── Svårighetsmätning över flera genomspelningar ───────────────────── */
var SKILLS = [0.95, 0.70, 0.45, 0.20], REPS = 6, grid = [];
SKILLS.forEach(function(sk){
  var tot = 0, won = 0, secs = 0, perLvl = [0,0,0,0];
  for(var r = 0; r < REPS; r++){
    var res = playthrough(sk, false);
    tot += res.deaths;
    secs += res.tick / 60;
    if(res.w.state === "victory") won++;
    for(var i = 0; i < 4; i++) perLvl[i] += res.deathsPerLevel[i];
  }
  grid.push({ skill:sk, avgDeaths:tot / REPS, won:won,
              avgSecs:secs / REPS, perLvl:perLvl });
});

console.log("\n─ SPELLOGG (skicklig spelare) ──────────────────────");
log.forEach(function(l){ console.log("  " + l); });
console.log("\n  speltid: " + (tick / 60).toFixed(1) + " s"
          + "   knockouts: " + deaths
          + "   slutniva: " + w.plevel);

console.log("\n─ SVARIGHET (" + REPS + " genomspelningar per niva) ──────");
console.log("  blockskicklighet   vinster   knockouts    tid   per niva (1/2/3/4)");
grid.forEach(function(g){
  console.log("        " + (g.skill * 100).toFixed(0).padStart(3) + " %"
    + "            " + g.won + "/" + REPS
    + "        " + g.avgDeaths.toFixed(1).padStart(4)
    + "   " + g.avgSecs.toFixed(0).padStart(4) + "s"
    + "   " + g.perLvl.join(" / "));
});

/* En nybörjare ska kunna vinna, men inte utan att dö på vagen. */
var sloppy = grid[grid.length - 1], sharp = grid[0];
check("skicklig spelare vinner alltid", sharp.won === REPS, sharp.won + "/" + REPS);
check("nyborjare vinner ocksa till slut", sloppy.won >= REPS - 1,
      sloppy.won + "/" + REPS);
check("spelet ar inte helt utan motstand", sloppy.avgDeaths >= 0.5,
      "knockouts i snitt: " + sloppy.avgDeaths.toFixed(1));
check("bossarna ar svarast", sloppy.perLvl[2] + sloppy.perLvl[3] >=
      sloppy.perLvl[0] + sloppy.perLvl[1],
      "niva 1+2: " + (sloppy.perLvl[0] + sloppy.perLvl[1])
      + "  niva 3+4: " + (sloppy.perLvl[2] + sloppy.perLvl[3]));

console.log("\n─ KONTROLLER ──────────────────────────────────────");
var bad = 0;
checks.forEach(function(c){
  if(!c.ok) bad++;
  console.log("  " + (c.ok ? "OK  " : "FEL ") + c.name + (c.extra ? "   [" + c.extra + "]" : ""));
});
if(fail) console.log("\n  " + fail);

console.log("\n" + (bad ? bad + " kontroll(er) misslyckades" : "Allt gick igenom") + "\n");
process.exit(bad ? 1 : 0);
