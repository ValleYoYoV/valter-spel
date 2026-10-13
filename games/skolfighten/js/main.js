/* ══════════════════════════════════════════════════════════════════════
   SKOLFIGHTEN — spelslingan
   Här sitter tangenterna, ritningen, HUD:en, dialogrutorna och
   karaktarsskaparen. All strid raknas ut i fighters.js.
   ══════════════════════════════════════════════════════════════════════ */

(function(){
"use strict";

var cv  = document.getElementById("game");
var ctx = cv.getContext("2d", {alpha:false});
ctx.imageSmoothingEnabled = false;

var world = null;
var ui = { fightT:0, flashT:0, flashTxt:"", paused:false, started:false };

/* ══ SKALNING ═════════════════════════════════════════════════════════
   Canvasen är alltid 480×270 inuti. Här räknas bara ut hur många
   skärmpixlar varje spelpixel ska bli, så bilden förblir knivskarp.    */
function fit(){
  var pad = 96;
  var s = Math.min((window.innerWidth - 24) / VW, (window.innerHeight - pad) / VH);
  s = s >= 1 ? Math.floor(s * 2) / 2 : Math.max(0.5, s);
  cv.style.width  = Math.round(VW * s) + "px";
  cv.style.height = Math.round(VH * s) + "px";
  var crt = document.getElementById("crt");
  crt.style.width  = cv.style.width;
  crt.style.height = cv.style.height;
}
window.addEventListener("resize", fit);

/* ══ TANGENTER ════════════════════════════════════════════════════════ */
var down = {}, pressed = {};
var MAP = {
  ArrowLeft:"left", ArrowRight:"right",
  ArrowUp:"jump", KeyW:"jump", Space:"jump",
  KeyA:"punch", KeyJ:"punch",
  KeyS:"kick",  KeyK:"kick",
  KeyD:"block", KeyL:"block",
  Enter:"ok", KeyZ:"ok",
  KeyP:"pause", Escape:"pause", KeyM:"mute"
};
window.addEventListener("keydown", function(e){
  var a = MAP[e.code];
  if(!a) return;
  if(a !== "mute" && a !== "pause") e.preventDefault();
  if(e.repeat) return;
  if(!down[a]) pressed[a] = true;
  down[a] = true;
  Snd.wake();
  handleKey(a);
});
window.addEventListener("keyup", function(e){
  var a = MAP[e.code];
  if(a) down[a] = false;
});
window.addEventListener("blur", function(){ down = {}; });

/* Knapptryck som styr menyer och skärmar (inte striden). */
function handleKey(a){
  if(!ui.started) return;
  if(a === "mute"){
    var on = Snd.toggle();
    if(on && world && world.state === "fight") Snd.music(world.level().music);
    flash(on ? "LJUD PA" : "LJUD AV");
    return;
  }
  if(a === "pause" && world && (world.state === "fight")){
    ui.paused = !ui.paused;
    if(ui.paused) Snd.stopMusic(); else Snd.music(world.level().music);
    return;
  }
  if(a !== "ok" || !world) return;

  if(world.state === "intro"){
    world.nextWave();
    if(world.state === "fight"){ ui.fightT = 0.9; Snd.menu(); }
    Snd.music(world.level().music);
    return;
  }
  if(world.state === "dialogue"){
    var d = world.dialogue;
    if(d.ch < d.lines[d.i].text.length){ d.ch = d.lines[d.i].text.length; return; }
    d.i++; d.ch = 0;
    if(d.i >= d.lines.length){
      world.endDialogue();
      ui.fightT = 0.9;
      Snd.boss();
    } else Snd.menu();
    return;
  }
  if(world.state === "levelclear"){
    world.player.maxHp += 15;
    world.beginLevel(world.lvl + 1);
    Snd.menu();
    return;
  }
  if(world.state === "defeat"){
    world.player.hp = world.player.maxHp;
    world.beginLevel(world.lvl);
    Snd.menu();
    return;
  }
  if(world.state === "victory"){ location.reload(); }
}

function flash(txt){ ui.flashTxt = txt; ui.flashT = 1.1; }

/* ══ TEXT ═════════════════════════════════════════════════════════════ */
function txt(s, x, y, size, col, align){
  ctx.font = size + "px 'Press Start 2P', monospace";
  ctx.fillStyle = col || "#fff";
  ctx.textAlign = align || "left";
  ctx.fillText(s, Math.round(x), Math.round(y));
  ctx.textAlign = "left";
}
function txtShadow(s, x, y, size, col, align){
  ctx.font = size + "px 'Press Start 2P', monospace";
  ctx.textAlign = align || "left";
  ctx.fillStyle = "#16111f";
  ctx.fillText(s, Math.round(x) + 1, Math.round(y) + 1);
  ctx.fillStyle = col || "#fff";
  ctx.fillText(s, Math.round(x), Math.round(y));
  ctx.textAlign = "left";
}

/* En retro-ruta med dubbel ram. */
function panel(x, y, w, h, fill, edge){
  rct(ctx, x, y, w, h, fill || "rgba(14,10,24,.90)");
  rct(ctx, x, y, w, 2, edge || "#ffd24a");
  rct(ctx, x, y + h - 2, w, 2, edge || "#ffd24a");
  rct(ctx, x, y, 2, h, edge || "#ffd24a");
  rct(ctx, x + w - 2, y, 2, h, edge || "#ffd24a");
}

/* HP/XP-stapel med segmentstreck, så den känns pixlig. */
function bar(x, y, w, h, frac, col, bg, seg){
  frac = clamp(frac, 0, 1);
  rct(ctx, x - 1, y - 1, w + 2, h + 2, "#16111f");
  rct(ctx, x, y, w, h, bg || "#3a2f4a");
  var fw = Math.round(w * frac);
  if(fw > 0){
    rct(ctx, x, y, fw, h, col);
    rct(ctx, x, y, fw, 1, shade(col, 0.35));
    rct(ctx, x, y + h - 1, fw, 1, shade(col, -0.3));
  }
  if(seg) for(var i = seg; i < w; i += seg) rct(ctx, x + i, y, 1, h, "rgba(0,0,0,.28)");
}

/* ══ PROJEKTILER ══════════════════════════════════════════════════════ */
function drawProjectile(p){
  var L = p.d.look;
  ctx.save();
  ctx.translate(Math.round(p.x), Math.round(p.y));
  if(p.d.spin) ctx.rotate(p.spin);
  if(L === "ball"){                                  // köttbulle
    rct(ctx,-4,-4,8,8,"#7a4a22"); rct(ctx,-3,-5,6,10,"#8a5a2a");
    rct(ctx,-5,-3,10,6,"#8a5a2a"); rct(ctx,-2,-3,3,3,"#b5802f");
  } else if(L === "ladle"){                           // soppslev
    rct(ctx,-7,-1,10,2,"#b9bdcc"); rct(ctx,3,-3,5,6,"#d6dae8");
    rct(ctx,4,-2,3,4,"#8e93a6");
  } else if(L === "scissors"){                        // sax
    rct(ctx,-2,-3,10,2,"#d6dae8"); rct(ctx,-2,1,10,2,"#9aa0b4");
    rct(ctx,-6,-3,4,2,"#e03a3e"); rct(ctx,-6,1,4,2,"#e03a3e");
  } else if(L === "spool"){                           // trådrulle
    rct(ctx,-4,-4,8,8,"#c8302e"); rct(ctx,-5,-4,10,2,"#8a5a2a");
    rct(ctx,-5,2,10,2,"#8a5a2a"); rct(ctx,-3,-2,2,4,"#f07ab4");
  } else if(L === "paper"){                           // skriftlig varning
    ctx.rotate(Math.sin(p.t * 9) * 0.22);
    rct(ctx,-5,-6,11,13,"#f2f4fb"); rct(ctx,-5,-6,11,2,"#c8302e");
    rct(ctx,-3,-1,7,1,"#9aa0b4"); rct(ctx,-3,2,7,1,"#9aa0b4");
    rct(ctx,-3,5,4,1,"#9aa0b4");
  } else if(L === "shock"){                           // markvåg
    var w = 1 + Math.sin(p.t * 30) * 0.5;
    for(var i = 0; i < 5; i++){
      var hh = 22 - i * 3;
      rct(ctx, -3 + i * (p.dir > 0 ? -2 : 2), -hh / 2, 3 + w, hh,
          i % 2 ? "rgba(255,210,74,.85)" : "rgba(255,255,255,.75)");
    }
  }
  ctx.restore();
}

/* ══ EFFEKTER ═════════════════════════════════════════════════════════ */
function drawFx(f){
  var k = f.t / f.life;
  if(f.kind === "num"){
    ctx.globalAlpha = 1 - k * k;
    txtShadow(f.txt, f.x, f.y, 7, f.col || "#ffe066", "center");
    ctx.globalAlpha = 1;
    return;
  }
  if(f.kind === "impact"){
    var r = 4 + k * 13, i;
    for(i = 0; i < 6; i++){
      var a = i * Math.PI / 3 + k * 1.2;
      rct(ctx, Math.round(f.x + Math.cos(a) * r) - 2, Math.round(f.y + Math.sin(a) * r) - 2,
          4, 4, i % 2 ? "#ffffff" : "#ffd24a");
    }
    rct(ctx, Math.round(f.x) - 3, Math.round(f.y) - 3, 6, 6, "#fff6c8");
  } else if(f.kind === "guard"){
    ctx.strokeStyle = "rgba(140,205,255," + (1 - k) + ")";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 8 + k * 10, -1.1, 1.1);
    ctx.stroke();
  } else {
    for(var j = 0; j < 4; j++){
      var ang = j * 1.6 + k * 2;
      rct(ctx, Math.round(f.x + Math.cos(ang) * (3 + k * 10)) - 1,
               Math.round(f.y + Math.sin(ang) * (3 + k * 10)) - 1, 3, 3,
               "rgba(255,255,255," + (1 - k) + ")");
    }
  }
}

/* ══ HUD ══════════════════════════════════════════════════════════════ */
function drawHud(){
  var p = world.player, L = world.level(), i;

  /* spelarens panel */
  panel(6, 6, 170, 40, "rgba(14,10,24,.86)", "#6fd3ff");
  txtShadow(world.pname, 12, 19, 7, "#eaf4ff");
  txtShadow("LVL " + world.plevel, 170, 19, 6, "#ffd24a", "right");
  bar(12, 24, 158, 8, p.hp / p.maxHp,
      p.hp / p.maxHp > 0.3 ? "#3fd96b" : "#e03a3e", "#3a2f4a", 16);
  txt(Math.max(0, Math.ceil(p.hp)) + "/" + p.maxHp, 14, 31, 5, "rgba(0,0,0,.55)");
  bar(12, 35, 158, 5, world.xp / world.xpNeed(), "#6fd3ff", "#2a2440", 0);

  /* fiendernas paneler */
  var live = world.liveEnemies(), boss = null, mobs = [];
  for(i = 0; i < live.length; i++){ if(live[i].boss) boss = live[i]; else mobs.push(live[i]); }

  for(i = 0; i < Math.min(2, mobs.length); i++){
    var e = mobs[i], y = 6 + i * 26;
    panel(304, y, 170, 24, "rgba(14,10,24,.82)", "#ff8a6b");
    txtShadow(e.name.substr(0, 16), 470, y + 12, 5, "#ffd9cf", "right");
    bar(310, y + 15, 158, 5, e.hp / e.maxHp, "#e03a3e", "#3a2f4a", 0);
  }

  if(boss){
    /* bossens stapel ligger under spelarpanelen så inget krockar */
    panel(86, 52, 308, 34, "rgba(14,10,24,.90)", "#ffd24a");
    txtShadow(boss.name, 240, 64, 8, "#ffd24a", "center");
    bar(94, 69, 292, 9, boss.hp / boss.maxHp, "#e03a3e", "#3a2f4a", 24);
    if(boss.title) txtShadow(boss.title, 240, 94, 5, "#b9a8d8", "center");
    if(boss.def.phases){
      for(i = 0; i < 3; i++)
        rct(ctx, 96 + i * 8, 90, 6, 4, i < (4 - boss.phase) ? "#ffd24a" : "#4a3f5a");
    }
  }

  /* nivå och våg nere till vänster */
  txtShadow("NIVA " + L.n + " - " + L.name, 8, 262, 6, "#cfc3ea");
  if(world.waveActive || world.state === "fight")
    txtShadow("VAG " + (world.wave + 1) + "/" + world.waveCount(), 472, 262, 6, "#cfc3ea", "right");

  /* kombo */
  if(world.combo > 1){
    var a = clamp(world.comboT / 1.35, 0, 1);
    ctx.globalAlpha = 0.5 + a * 0.5;
    txtShadow(world.combo + "x KOMBO", 240, boss ? 112 : 70, 9, "#ffd24a", "center");
    ctx.globalAlpha = 1;
  }

  /* FIGHT! */
  if(ui.fightT > 0){
    var k = 1 - ui.fightT / 0.9;
    ctx.globalAlpha = Math.min(1, ui.fightT * 2);
    txtShadow("FIGHT!", 240, 142 - k * 8, 22, "#ffd24a", "center");
    ctx.globalAlpha = 1;
  }

  /* kort meddelande (ljud av/på, nivå upp, bossfas) */
  if(ui.flashT > 0){
    ctx.globalAlpha = Math.min(1, ui.flashT);
    txtShadow(ui.flashTxt, 240, boss ? 128 : 94, 8, "#6fd3ff", "center");
    ctx.globalAlpha = 1;
  }
}

/* ══ SKÄRMAR ══════════════════════════════════════════════════════════ */
function screenIntro(){
  rct(ctx, 0, 0, VW, VH, "rgba(10,7,18,.78)");
  panel(52, 68, 376, 134);
  var L = world.level();
  txtShadow("NIVA " + L.n, 240, 98, 9, "#6fd3ff", "center");
  txtShadow(L.name, 240, 124, 15, "#ffd24a", "center");
  wrapText(L.tag, 240, 150, 300, 6, "#cfc3ea", 11);
  txtShadow("A/J SLAG  S/K SPARK  D/L BLOCK", 240, 176, 5, "#9b8fc0", "center");
  blink("TRYCK ENTER", 240, 192, 7, "#ffffff");
}

function screenDialogue(){
  var d = world.dialogue, line = d.lines[d.i];
  var foe = ENEMIES[line.key];
  /* porträtt */
  panel(14, 168, 62, 92, "rgba(10,7,18,.92)", "#ffd24a");
  ctx.save();
  ctx.beginPath(); ctx.rect(16, 170, 58, 88); ctx.clip();
  drawLook(ctx, foe.look, {kind:"idle", p:0, t:world.time},
           45, 256, 2, 1, false);
  ctx.restore();
  /* text */
  panel(82, 168, 384, 92);
  txtShadow(line.who, 94, 188, 7, "#ffd24a");
  rct(ctx, 94, 194, 342, 1, "#4a3f5a");
  wrapText(line.text.substr(0, Math.floor(d.ch)), 94, 212, 352, 6, "#eaf4ff", 13, "left");
  if(d.ch >= line.text.length) blink("ENTER", 452, 252, 6, "#ffffff", "right");
}

function screenLevelClear(){
  rct(ctx, 0, 0, VW, VH, "rgba(10,7,18,.80)");
  panel(40, 40, 400, 190);
  txtShadow("LEVEL CLEAR!", 240, 82, 18, "#ffd24a", "center");
  wrapText(CLEAR_TEXT[world.lvl] || "", 240, 106, 330, 6, "#cfc3ea", 11);
  txtShadow("KO:           " + world.kills, 126, 142, 6, "#eaf4ff");
  txtShadow("BASTA KOMBO:  " + world.bestCombo + "x", 126, 156, 6, "#eaf4ff");
  txtShadow("DIN NIVA:     " + world.plevel, 126, 170, 6, "#eaf4ff");
  txtShadow("BONUS:        +15 MAX HP", 126, 184, 6, "#3fd96b");
  var nxt = LEVELS[world.lvl + 1];
  if(nxt) txtShadow("NASTA: " + nxt.name, 240, 204, 6, "#6fd3ff", "center");
  blink("TRYCK ENTER", 240, 220, 7, "#ffffff", "center");
}

function screenDefeat(){
  rct(ctx, 0, 0, VW, VH, "rgba(26,6,10,.82)");
  panel(58, 76, 364, 118, "rgba(20,8,16,.94)", "#e03a3e");
  txtShadow("KNOCKOUT", 240, 112, 19, "#e03a3e", "center");
  wrapText("Du vaknar pa sjukstugan. Nivan borjar om — men du behaller din niva och dina poang.",
           240, 136, 320, 6, "#e8cfd4", 11);
  blink("TRYCK ENTER", 240, 180, 7, "#ffffff");
}

function screenVictory(){
  rct(ctx, 0, 0, VW, VH, "rgba(8,14,26,.84)");
  panel(36, 34, 408, 202, "rgba(10,14,30,.94)", "#ffd24a");
  txtShadow("SKOLAN AR DIN", 240, 72, 17, "#ffd24a", "center");
  wrapText("Rektorn sitter pa golvet bland fjorton sidor varning. Nagon ringer i klockan. "
         + "Det ar rast — och den har du fortjanat.", 240, 98, 340, 6, "#cfe4ff", 11);
  txtShadow(world.pname, 240, 146, 9, "#6fd3ff", "center");
  txtShadow("SLUTNIVA:    " + world.plevel, 128, 168, 6, "#eaf4ff");
  txtShadow("TOTALT KO:   " + world.kills, 128, 182, 6, "#eaf4ff");
  txtShadow("BASTA KOMBO: " + world.bestCombo + "x", 128, 196, 6, "#eaf4ff");
  txtShadow("TRAFFAR TAGNA: " + world.hitsTaken, 128, 210, 6, "#eaf4ff");
  blink("ENTER = SPELA IGEN", 240, 228, 6, "#ffffff");
}

function screenPause(){
  rct(ctx, 0, 0, VW, VH, "rgba(10,7,18,.70)");
  panel(140, 104, 200, 62);
  txtShadow("PAUS", 240, 134, 14, "#ffd24a", "center");
  txtShadow("P = FORTSATT   M = LJUD", 240, 154, 5, "#cfc3ea", "center");
}

function blink(s, x, y, size, col, align){
  if(Math.sin(performance.now() / 260) > -0.3)
    txtShadow(s, x, y, size, col, align || "center");
}

/* Radbryter text på hela ord. */
function wrapText(s, cx, y, maxW, size, col, lh, align){
  ctx.font = size + "px 'Press Start 2P', monospace";
  var words = String(s).split(" "), lines = [], cur = "";
  for(var i = 0; i < words.length; i++){
    var test = cur ? cur + " " + words[i] : words[i];
    if(ctx.measureText(test).width > maxW && cur){ lines.push(cur); cur = words[i]; }
    else cur = test;
  }
  if(cur) lines.push(cur);
  for(i = 0; i < lines.length; i++)
    txtShadow(lines[i], align === "left" ? cx : cx, y + i * lh, size, col,
              align === "left" ? "left" : "center");
  return lines.length;
}

/* ══ RITA ALLT ════════════════════════════════════════════════════════ */
function render(){
  var i, e;
  ctx.save();
  if(world && world.shake > 0.02){
    var m = world.shake * 4;
    ctx.translate(Math.round((Math.random() - 0.5) * m), Math.round((Math.random() - 0.5) * m));
  }

  var L = world.level();
  drawBG(ctx, L.bg, world.time, L.storm && world.liveEnemies().length > 0
                                && world.liveEnemies()[0].phase === 3);

  /* skuggor först, så alla står på golvet */
  drawShadow(ctx, world.player.x, GROUND, 11);
  for(i = 0; i < world.enemies.length; i++){
    e = world.enemies[i];
    if(!e.dead) drawShadow(ctx, e.x, GROUND, 9 + (e.look.build || 0) * 3);
  }

  /* döda kroppar underst, levande fiender sedan, spelaren sist */
  for(i = 0; i < world.enemies.length; i++){
    e = world.enemies[i];
    if(e.dead) drawEnemy(e);
  }
  for(i = 0; i < world.enemies.length; i++){
    e = world.enemies[i];
    if(!e.dead) drawEnemy(e);
  }

  var p = world.player;
  drawLook(ctx, p.look, p.pose(), p.x, p.y, S, p.facing, p.flash > 0.03);
  if(p.blocking) guardGlow(p);

  for(i = 0; i < world.projs.length; i++) drawProjectile(world.projs[i]);
  for(i = 0; i < world.fx.length; i++) drawFx(world.fx[i]);

  ctx.restore();

  drawHud();

  if(world.state === "intro")           screenIntro();
  else if(world.state === "dialogue")   screenDialogue();
  else if(world.state === "levelclear") screenLevelClear();
  else if(world.state === "defeat")     screenDefeat();
  else if(world.state === "victory")    screenVictory();
  else if(ui.paused)                    screenPause();
}

function drawEnemy(e){
  var sp = e.spawnT > 0 ? 1 : 0;
  drawLook(ctx, e.look, e.pose(), e.x, e.y, S, e.facing, e.flash > 0.03);
  if(e.blocking) guardGlow(e);
  /* liten varningsblink precis innan tunga attacker landar */
  if(e.atk && e.atk.dmg >= 18 && e.st < e.atk.startup){
    var k = e.st / e.atk.startup;
    ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(k * 14));
    rct(ctx, Math.round(e.x) - 5, Math.round(e.y - e.hitH - 14), 10, 10, "#ffd24a");
    ctx.globalAlpha = 1;
  }
  if(sp){
    ctx.globalAlpha = 0.6;
    txt("!", Math.round(e.x), Math.round(e.y - e.hitH - 8), 8, "#ffd24a", "center");
    ctx.globalAlpha = 1;
  }
}

function guardGlow(f){
  ctx.strokeStyle = "rgba(120,195,255,.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(f.x + f.facing * 10, f.y - f.hitH * 0.56, 15, -1.2, 1.2);
  ctx.stroke();
}

/* ══ SLINGAN ══════════════════════════════════════════════════════════ */
var last = 0;
function frame(now){
  requestAnimationFrame(frame);
  if(!world){ pressed = {}; last = now; return; }
  var dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;

  if(ui.fightT > 0) ui.fightT -= dt;
  if(ui.flashT > 0) ui.flashT -= dt;

  if(world.state === "dialogue" && world.dialogue){
    var d = world.dialogue;
    d.ch = Math.min(d.lines[d.i].text.length, d.ch + dt * 34);
  }
  if(world.state === "fight" && !ui.paused){
    world.update(dt, {
      left: !!down.left, right: !!down.right, block: !!down.block,
      jump: !!pressed.jump, punch: !!pressed.punch, kick: !!pressed.kick
    });
  } else if(world.state !== "fight"){
    world.time += dt;
  }

  /* reagera på det som hände i striden */
  while(world.events.length){
    var ev = world.events.shift();
    if(ev.t === "levelup") flash("NIVA " + ev.lvl + "!");
    else if(ev.t === "phase") flash("FAS " + ev.ph + "!");
    else if(ev.t === "levelclear"){ Snd.stopMusic(); Snd.clear(); }
    else if(ev.t === "victory"){ Snd.stopMusic(); Snd.win(); }
  }

  pressed = {};
  render();
}

/* ══ KARAKTÄRSSKAPAREN ════════════════════════════════════════════════ */
var look = {
  skin: SKINS[0], hair: HAIRS[0], hairStyle: "short",
  shirt: SHIRTS[1], pants: "#2f3a4a", shoes: "#e8eaf2",
  build: 0, tall: 0
};

var creator = document.getElementById("creator");
var pcv = document.getElementById("prev"), pctx = pcv.getContext("2d");
pctx.imageSmoothingEnabled = false;

function swatchRow(el, colors, apply, initial){
  colors.forEach(function(c, i){
    var b = document.createElement("button");
    b.className = "sw" + (i === initial ? " sel" : "");
    b.style.background = c;
    b.type = "button";
    b.setAttribute("aria-label", "Farg " + (i + 1));
    b.onclick = function(){
      [].forEach.call(el.children, function(n){ n.classList.remove("sel"); });
      b.classList.add("sel");
      apply(c);
      Snd.wake(); Snd.select();
    };
    el.appendChild(b);
  });
}
swatchRow(document.getElementById("shirtRow"), SHIRTS,
          function(c){ look.shirt = c; }, 1);
swatchRow(document.getElementById("hairRow"), HAIRS,
          function(c){ look.hair = c; }, 0);
swatchRow(document.getElementById("skinRow"), SKINS,
          function(c){ look.skin = c; }, 0);

[].forEach.call(document.querySelectorAll("#genderRow .opt"), function(b){
  b.onclick = function(){
    [].forEach.call(document.querySelectorAll("#genderRow .opt"),
                    function(n){ n.classList.remove("sel"); });
    b.classList.add("sel");
    look.hairStyle = b.dataset.g === "tjej" ? "long" : "short";
    Snd.wake(); Snd.select();
  };
});

var nameIn = document.getElementById("nameIn");
nameIn.addEventListener("input", function(){
  document.getElementById("pname").textContent =
    (nameIn.value || "ELEV").toUpperCase().substr(0, 10);
});
nameIn.addEventListener("keydown", function(e){
  if(e.key === "Enter") startGame();
  e.stopPropagation();
});

/* Förhandsvisningen — samma ritkod som i spelet, bara större. */
var prevT = 0, prevPose = 0;
function previewLoop(){
  if(ui.started) return;
  requestAnimationFrame(previewLoop);
  prevT += 1 / 60;
  pctx.clearRect(0, 0, pcv.width, pcv.height);
  /* golvplatta */
  pctx.fillStyle = "rgba(255,210,74,.10)";
  pctx.fillRect(18, 186, 144, 10);
  pctx.fillStyle = "rgba(0,0,0,.30)";
  pctx.beginPath(); pctx.ellipse(90, 190, 30, 7, 0, 0, Math.PI * 2); pctx.fill();
  /* figuren slår ett slag var tredje sekund så man ser rörelsen */
  var cyc = prevT % 3.6, pose;
  if(cyc < 2.4)      pose = {kind:"idle",  p:0, t:prevT};
  else if(cyc < 2.8) pose = {kind:"punch", p:0.5, t:prevT};
  else if(cyc < 3.2) pose = {kind:"kick",  p:0.4, t:prevT};
  else               pose = {kind:"block", p:1, t:prevT};
  drawLook(pctx, look, pose, 86, 190, 5, 1, false);
}

function startGame(){
  if(ui.started) return;
  var nm = (nameIn.value || "ELEV").toUpperCase().substr(0, 10);
  ui.started = true;
  creator.classList.add("gone");
  document.getElementById("hint").classList.add("show");
  world = new World(look, nm);
  Snd.wake();
  Snd.menu();
  fit();
  setTimeout(function(){ creator.style.display = "none"; }, 420);
}
document.getElementById("startBtn").onclick = startGame;

/* ══ IGÅNG ════════════════════════════════════════════════════════════ */
fit();
previewLoop();
requestAnimationFrame(frame);
if(document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

})();
