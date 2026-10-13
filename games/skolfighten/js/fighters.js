/* ══════════════════════════════════════════════════════════════════════
   SKOLFIGHTEN — stridsmotorn
   Här bor allt som INTE har med ritning eller tangenter att göra:
   figurer, attacker, projektiler, fiendernas hjärnor och World som
   håller reda på vågor, nivåer och erfarenhetspoäng.

   Att hålla motorn fri från DOM gör att den kan köras rakt i Node,
   vilket testet i test/sim.js utnyttjar.
   ══════════════════════════════════════════════════════════════════════ */

var GRAV = 900;

function overlap(a,b){
  return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
}
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }

/* ══ ATTACKER ═════════════════════════════════════════════════════════
   ox = hur långt framför mitten rutan börjar, oy = höjd över fötterna
   (negativt = uppåt). startup → active → recover, allt i sekunder.      */
var ATK = {
  /* spelaren */
  punch:  {kind:"punch", startup:0.06, active:0.08, recover:0.13,
           ox:8,  w:26, oy:-46, h:20, dmg:9,  kb:80,  stun:0.20, sfx:"punch"},
  kick:   {kind:"kick",  startup:0.12, active:0.10, recover:0.26,
           ox:10, w:36, oy:-34, h:18, dmg:17, kb:150, stun:0.32, sfx:"kick", lunge:46},

  /* mattanten */
  ladle:  {kind:"punch", startup:0.16, active:0.10, recover:0.30,
           ox:8,  w:34, oy:-48, h:22, dmg:11, kb:110, stun:0.26, sfx:"punch"},
  tossBun:{kind:"punch", startup:0.22, active:0.01, recover:0.34,
           ox:0,  w:0,  oy:0,   h:0,  dmg:0,  kb:0,   stun:0,    sfx:"throwIt",
           proj:"meatball"},
  tossLad:{kind:"punch", startup:0.26, active:0.01, recover:0.40,
           ox:0,  w:0,  oy:0,   h:0,  dmg:0,  kb:0,   stun:0,    sfx:"throwIt",
           proj:"ladle"},

  /* flexläraren */
  tackle: {kind:"kick",  startup:0.18, active:0.22, recover:0.30,
           ox:4,  w:34, oy:-44, h:40, dmg:14, kb:180, stun:0.30, sfx:"kick", lunge:260},
  slap:   {kind:"punch", startup:0.08, active:0.07, recover:0.16,
           ox:8,  w:26, oy:-46, h:18, dmg:8,  kb:90,  stun:0.18, sfx:"punch"},

  /* syslöjdsläraren */
  snip:   {kind:"punch", startup:0.10, active:0.09, recover:0.20,
           ox:8,  w:30, oy:-44, h:18, dmg:10, kb:80,  stun:0.22, sfx:"punch"},
  tossSpool:{kind:"punch", startup:0.20, active:0.01, recover:0.30,
           ox:0,  w:0,  oy:0,   h:0,  dmg:0,  kb:0,   stun:0,    sfx:"throwIt",
           proj:"spool"},
  tossScissors:{kind:"punch", startup:0.26, active:0.01, recover:0.36,
           ox:0,  w:0,  oy:0,   h:0,  dmg:0,  kb:0,   stun:0,    sfx:"throwIt",
           proj:"scissors"},

  /* Robban */
  plank:  {kind:"punch", startup:0.34, active:0.14, recover:0.46,
           ox:6,  w:58, oy:-60, h:48, dmg:22, kb:230, stun:0.44, sfx:"heavy"},
  charge: {kind:"kick",  startup:0.26, active:0.30, recover:0.36,
           ox:4,  w:36, oy:-52, h:48, dmg:18, kb:220, stun:0.36, sfx:"heavy", lunge:300},

  /* Rektorn */
  rpunch: {kind:"punch", startup:0.12, active:0.09, recover:0.22,
           ox:8,  w:32, oy:-52, h:22, dmg:13, kb:130, stun:0.26, sfx:"punch"},
  rkick:  {kind:"kick",  startup:0.16, active:0.12, recover:0.30,
           ox:10, w:40, oy:-36, h:20, dmg:19, kb:200, stun:0.34, sfx:"kick", lunge:120},
  warning:{kind:"punch", startup:0.24, active:0.01, recover:0.30,
           ox:0,  w:0,  oy:0,   h:0,  dmg:0,  kb:0,   stun:0,    sfx:"throwIt",
           proj:"paper"},
  warnFan:{kind:"punch", startup:0.28, active:0.01, recover:0.44,
           ox:0,  w:0,  oy:0,   h:0,  dmg:0,  kb:0,   stun:0,    sfx:"throwIt",
           proj:"paper", projN:3},
  slam:   {kind:"kick",  startup:0.40, active:0.06, recover:0.50,
           ox:0,  w:34, oy:-20, h:20, dmg:12, kb:140, stun:0.30, sfx:"heavy",
           proj:"shock", projN:2}
};

/* ══ PROJEKTILER ══════════════════════════════════════════════════════ */
var PROJ = {
  meatball: {w:9,  h:9,  speed:160, grav:300, dmg:8,  look:"ball"},
  ladle:    {w:14, h:9,  speed:215, grav:90,  dmg:12, look:"ladle",    spin:13},
  scissors: {w:14, h:7,  speed:275, grav:0,   dmg:12, look:"scissors", spin:19},
  spool:    {w:9,  h:9,  speed:185, grav:230, dmg:7,  look:"spool",    bounce:true},
  paper:    {w:11, h:13, speed:165, grav:0,   dmg:13, look:"paper",    wobble:true},
  shock:    {w:18, h:26, speed:245, grav:0,   dmg:16, look:"shock",    onGround:true}
};

function Proj(kind, x, y, dir, aimY){
  var d = PROJ[kind];
  this.kind = kind; this.d = d;
  this.x = x; this.y = y; this.dir = dir;
  this.vx = dir * d.speed;
  this.vy = 0;
  if(d.grav > 0){
    /* båglagd kastbana — siktar grovt mot spelaren */
    this.vy = -150 - Math.random()*50;
  } else if(!d.onGround && aimY !== undefined){
    this.vy = clamp((aimY - y) * 1.1, -70, 70);
  }
  this.t = 0; this.spin = 0; this.dead = false; this.y0 = y;
}
Proj.prototype.box = function(){
  return {x:this.x - this.d.w/2, y:this.y - this.d.h/2, w:this.d.w, h:this.d.h};
};
Proj.prototype.update = function(dt){
  this.t += dt;
  if(this.d.spin) this.spin += this.d.spin * dt * this.dir;
  this.vy += (this.d.grav||0) * dt;
  this.x += this.vx * dt;
  this.y += this.vy * dt;
  if(this.d.wobble) this.y = this.y0 + Math.sin(this.t*7) * 9;
  if(this.d.onGround) this.y = GROUND - 13;
  if(this.y > GROUND - 2 && (this.d.grav||0) > 0){
    if(this.d.bounce && this.vy > 60 && this.t < 1.4){
      this.y = GROUND - 2; this.vy = -this.vy * 0.45; this.vx *= 0.8;
    } else this.dead = true;
  }
  if(this.x < -24 || this.x > VW + 24 || this.t > 6) this.dead = true;
};

/* ══ FIGUR ════════════════════════════════════════════════════════════ */
function Fighter(def){
  this.def     = def;
  this.name    = def.name;
  this.look    = def.look;
  this.maxHp   = def.hp;
  this.hp      = def.hp;
  this.speed   = def.speed || 74;
  this.isPlayer= !!def.isPlayer;
  this.hitW    = def.hitW || 24;
  this.hitH    = def.hitH || 54;
  this.dmgMul  = 1;
  this.x = def.x || 120;
  this.y = GROUND;
  this.vx = 0; this.vy = 0;
  this.onGround = true;
  this.facing = def.facing || 1;
  this.state = "idle"; this.st = 0;
  this.atk = null; this.hitDone = false; this.projDone = false;
  this.blocking = false; this.dead = false;
  this.flash = 0; this.inv = 0; this.stunT = 0;
  this.ai = 0; this.plan = "wait"; this.rangedCd = 0.9 + Math.random();
  this.spawnT = 0; this.phase = 1;
}

Fighter.prototype.box = function(){
  return {x:this.x - this.hitW/2, y:this.y - this.hitH, w:this.hitW, h:this.hitH};
};
Fighter.prototype.canAct = function(){
  return !this.dead && !this.atk && this.state !== "hurt" && this.spawnT <= 0;
};
Fighter.prototype.alive = function(){ return !this.dead; };

/* Startar en attack. `name` är en nyckel i ATK. */
Fighter.prototype.start = function(name){
  var a = ATK[name];
  if(!a || !this.canAct()) return false;
  this.atkName = name;
  this.atk = a;
  this.state = a.kind;
  this.st = 0;
  this.hitDone = false; this.projDone = false;
  this.blocking = false;
  this.chain = 0;                                  // den som hinner slå är fri
  if(a.lunge) this.vx = this.facing * a.lunge;
  if(typeof Snd !== "undefined" && Snd[a.sfx]) Snd[a.sfx]();
  return true;
};

Fighter.prototype.total = function(){
  return this.atk ? this.atk.startup + this.atk.active + this.atk.recover : 0;
};

/* Attackens träffruta — null utanför det aktiva fönstret. */
Fighter.prototype.hitbox = function(){
  var a = this.atk;
  if(!a || !a.w) return null;
  if(this.st < a.startup || this.st > a.startup + a.active) return null;
  var x = this.facing > 0 ? this.x + a.ox : this.x - a.ox - a.w;
  return {x:x, y:this.y + a.oy, w:a.w, h:a.h};
};

Fighter.prototype.update = function(dt, world){
  this.flash = Math.max(0, this.flash - dt);
  this.inv   = Math.max(0, this.inv - dt);
  if(this.spawnT > 0) this.spawnT -= dt;

  if(this.dead){
    this.st += dt;
    this.vx *= 0.86;
    this.physics(dt);
    return;
  }

  this.st += dt;
  this.chainT = (this.chainT || 0) + dt;
  if(this.chainT > 1.0) this.chain = 0;            // kedjan svalnar

  if(this.state === "hurt"){
    this.vx *= Math.pow(0.06, dt);                 // knockbacken dör ut
    if(this.st >= this.stunT){ this.state = "idle"; this.st = 0; this.vx = 0; }
  } else if(this.atk){
    /* bromsa in rusningsattacker när det aktiva fönstret tar slut */
    if(this.atk.lunge && this.st > this.atk.startup + this.atk.active) this.vx *= 0.82;
    if(this.st >= this.total()){
      this.atk = null; this.atkName = null; this.state = "idle"; this.st = 0; this.vx = 0;
    }
  }
  this.physics(dt);
};

Fighter.prototype.physics = function(dt){
  this.x += this.vx * dt;
  if(!this.onGround || this.vy < 0){
    this.vy += GRAV * dt;
    this.y  += this.vy * dt;
    if(this.y >= GROUND){
      this.y = GROUND; this.vy = 0;
      if(!this.onGround && !this.dead){
        this.onGround = true;
        if(this.state === "jump"){ this.state = "idle"; this.st = 0; }
        if(typeof Snd !== "undefined") Snd.land();
      }
      this.onGround = true;
    }
  }
  /* Fienderna kommer in från höger och får passera kanten på vägen in,
     men när de väl är inne i arenan stängs väggen bakom dem. */
  var hi = ARENA_R;
  if(!this.isPlayer){
    if(this.x <= ARENA_R) this.entered = true;
    if(!this.entered) hi = 1e9;
  }
  this.x = clamp(this.x, ARENA_L, hi);
  if(this.onGround && !this.atk && this.state !== "hurt" && !this.dead){
    if(Math.abs(this.vx) > 6 && !this.blocking) { if(this.state !== "walk"){ this.state = "walk"; } }
    else if(this.state === "walk") this.state = "idle";
  }
};

Fighter.prototype.jump = function(){
  if(!this.canAct() || !this.onGround) return;
  this.vy = -330; this.onGround = false; this.state = "jump"; this.st = 0;
  if(typeof Snd !== "undefined") Snd.jump();
};

/* Tar emot en träff. Returnerar "hit", "block" eller "none". */
Fighter.prototype.takeHit = function(dmg, srcX, stun, kb, unblockable){
  if(this.dead || this.inv > 0) return "none";
  var dir = srcX < this.x ? 1 : -1;
  var facingSrc = (srcX < this.x && this.facing === -1) || (srcX > this.x && this.facing === 1);

  /* Bossarna har "hyper armor" i sina tunga attacker: de tar skada men
     kan inte avbrytas. Man ska behöva blocka eller backa undan i stället
     för att bara mata slag. Den gula blinken varnar innan de landar.   */
  var armored = this.boss && this.atk && this.atk.dmg >= 18;

  /* Långa kedjor av träffar ger till slut en utknuffning, så en fiende
     aldrig kan hållas fast i all evighet av samma knapp. */
  this.chain = (this.chain || 0) + 1;
  this.chainT = 0;
  if(this.chain >= 4){ this.chain = 0; kb *= 2.4; stun *= 0.5; }

  if(!unblockable && this.blocking && facingSrc){
    this.chain = 0;
    this.hp -= Math.max(1, Math.round(dmg * 0.18));
    this.vx = dir * kb * 0.22;
    this.flash = 0.04; this.inv = 0.06;
    if(typeof Snd !== "undefined") Snd.block();
    if(this.hp <= 0) this.die();
    return "block";
  }

  this.hp -= dmg;
  this.flash = 0.09; this.inv = 0.07;
  if(this.hp <= 0){ this.die(); return "hit"; }
  if(armored){
    /* genomborrar gardet men stoppar inte svingen */
    this.vx += dir * kb * 0.10;
    if(typeof Snd !== "undefined") Snd.hit();
    return "armor";
  }
  this.state = "hurt"; this.st = 0; this.stunT = stun;
  this.atk = null; this.atkName = null; this.blocking = false;
  this.vx = dir * kb;
  if(typeof Snd !== "undefined") Snd.hit();
  return "hit";
};

Fighter.prototype.die = function(){
  this.hp = 0; this.dead = true; this.state = "down"; this.st = 0;
  this.vy = -170; this.onGround = false;
  this.atk = null; this.blocking = false;
  if(typeof Snd !== "undefined") Snd.death();
};

/* Vilken ställning kroppen ska ritas i just nu. */
Fighter.prototype.pose = function(){
  if(this.dead){
    var p = Math.min(1, this.st / 0.4);
    return {kind:"hurt", p:1, t:this.st, rot: -this.facing * Math.PI/2 * p};
  }
  if(this.state === "hurt")  return {kind:"hurt",  p:this.st/Math.max(0.01,this.stunT), t:this.st};
  if(this.blocking)          return {kind:"block", p:1, t:this.st};
  if(!this.onGround)         return {kind:"jump",  p:0, t:this.st};
  if(this.atk){
    var a = this.atk, tot = this.total();
    return {kind:a.kind, p:this.st/tot, t:this.st};
  }
  if(this.state === "walk")  return {kind:"walk",  p:0, t:this.walkT||0};
  return {kind:"idle", p:0, t:this.idleT||0};
};

/* ══ FIENDERNAS HJÄRNA ════════════════════════════════════════════════
   Enkel planerare: fienden bestämmer en plan (gå in, backa, gardera,
   attackera) och håller den en kort stund innan den tänker om.          */
function enemyThink(e, p, world, dt){
  if(e.dead) return;
  if(e.spawnT > 0){ e.vx = -e.speed * 0.8; e.facing = -1; return; }

  e.rangedCd -= dt;
  var d = p.x - e.x, ad = Math.abs(d);
  var B = e.def.brain;

  if(e.canAct()) e.facing = d >= 0 ? 1 : -1;
  if(!e.canAct()){ e.blocking = false; return; }

  /* bossfaser skärper hjärnan när hälsan sjunker */
  if(e.def.phases){
    var frac = e.hp / e.maxHp, ph = frac > 0.66 ? 1 : (frac > 0.33 ? 2 : 3);
    if(ph !== e.phase){
      e.phase = ph; e.inv = 0.5; e.blocking = false;
      world.events.push({t:"phase", e:e, ph:ph});
      if(typeof Snd !== "undefined") Snd.boss();
    }
  }
  var aggr  = B.aggr  + (e.phase - 1) * 0.12;
  var speed = e.speed * (1 + (e.phase - 1) * 0.16);

  e.ai -= dt;
  if(e.ai > 0){
    if(e.plan === "in"){      e.vx = e.facing * speed; if(ad < B.reach) e.ai = 0; }
    else if(e.plan === "out"){ e.vx = -e.facing * speed * 0.7; }
    else if(e.plan === "guard"){ e.blocking = true; e.vx = 0; }
    else { e.vx = 0; e.blocking = false; }
    return;
  }
  e.blocking = false;
  e.vx = 0;

  /* långt bort: kasta något, rusa fram eller gå in */
  if(ad > B.reach + 8){
    if(B.ranged && e.rangedCd <= 0 && ad > 86 && Math.random() < B.rangedChance){
      e.start(pick(B.ranged));
      e.rangedCd = B.rangedCd / (1 + (e.phase - 1) * 0.3);
      e.ai = 0.30; e.plan = "wait"; return;
    }
    if(B.rush && ad > 104 && Math.random() < B.rushChance * (1 + (e.phase-1)*0.2)){
      e.start(B.rush); e.ai = 0.10; e.plan = "wait"; return;
    }
    e.plan = "in"; e.ai = 0.22 + Math.random() * 0.45;
    e.vx = e.facing * speed;
    return;
  }

  /* nära: slå, gardera eller backa undan */
  var r = Math.random();
  if(r < aggr){
    e.start(pick(B.melee)); e.ai = 0.08; e.plan = "wait";
  } else if(r < aggr + B.guard){
    e.plan = "guard"; e.ai = 0.25 + Math.random() * 0.40;
  } else {
    e.plan = "out"; e.ai = 0.18 + Math.random() * 0.34;
  }
}
function pick(a){ return (a && a.length) ? a[(Math.random()*a.length)|0] : a; }

/* ══ VÄRLDEN ══════════════════════════════════════════════════════════ */
function World(look, pname){
  this.look = look;
  this.pname = (pname || "ELEV").toUpperCase().substr(0,10);
  this.player = new Fighter({
    name: this.pname, look: look, hp: 100, speed: 92,
    isPlayer: true, x: 110, facing: 1, hitW: 24, hitH: 54
  });
  this.enemies = []; this.projs = []; this.fx = []; this.events = [];
  this.lvl = 0; this.wave = -1; this.waveActive = false; this.clearT = 0;
  this.state = "intro";
  this.time = 0; this.shake = 0;
  this.xp = 0; this.plevel = 1;
  this.combo = 0; this.comboT = 0; this.bestCombo = 0;
  this.kills = 0; this.hitsTaken = 0;
}

World.prototype.level = function(){ return LEVELS[this.lvl]; };

World.prototype.beginLevel = function(i){
  this.lvl = clamp(i, 0, LEVELS.length - 1);
  this.wave = -1; this.waveActive = false; this.clearT = 0;
  this.enemies.length = 0; this.projs.length = 0; this.fx.length = 0;
  var p = this.player;
  p.x = 100; p.y = GROUND; p.vx = 0; p.vy = 0; p.facing = 1;
  p.state = "idle"; p.st = 0; p.atk = null; p.dead = false;
  p.blocking = false; p.inv = 0; p.flash = 0; p.onGround = true;
  p.hp = p.maxHp;
  this.state = "intro";
  this.time = 0;
};

/* Nästa våg — eller nivån klar / spelet vunnet. */
World.prototype.nextWave = function(){
  var L = this.level();
  this.wave++;
  if(this.wave >= L.waves.length){
    this.waveActive = false;
    if(this.lvl >= LEVELS.length - 1){ this.state = "victory"; this.events.push({t:"victory"}); }
    else { this.state = "levelclear"; this.events.push({t:"levelclear"}); }
    return;
  }
  var dlg = L.dialogue && L.dialogue[this.wave];
  if(dlg){
    this.pending = L.waves[this.wave];
    this.dialogue = {lines:dlg, i:0, ch:0};
    this.state = "dialogue";
    return;
  }
  this.spawn(L.waves[this.wave]);
};

World.prototype.spawn = function(list){
  for(var i=0;i<list.length;i++){
    var e = makeEnemy(list[i], VW + 20 + i*62);
    e.spawnT = 0.45 + i*0.45;
    this.enemies.push(e);
  }
  this.waveActive = true;
  this.clearT = 0;
  this.state = "fight";
};

/* Avslutar dialogrutan och släpper in vågen. */
World.prototype.endDialogue = function(){
  this.dialogue = null;
  this.spawn(this.pending || []);
  this.pending = null;
};

World.prototype.waveCount = function(){ return this.level().waves.length; };

World.prototype.xpNeed = function(){ return 100 + this.plevel * 60; };

World.prototype.addXp = function(n){
  this.xp += n;
  while(this.xp >= this.xpNeed()){
    this.xp -= this.xpNeed();
    this.plevel++;
    this.player.maxHp += 20;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
    this.player.dmgMul = 1 + (this.plevel - 1) * 0.12;
    this.events.push({t:"levelup", lvl:this.plevel});
    if(typeof Snd !== "undefined") Snd.levelup();
  }
};

World.prototype.puff = function(x,y,kind,txt,col){
  this.fx.push({x:x, y:y, t:0, life:kind==="num"?0.75:0.3, kind:kind, txt:txt, col:col,
                vy:kind==="num"?-34:0});
};

World.prototype.update = function(dt, input){
  if(this.state !== "fight") return;
  this.time += dt;
  this.shake = Math.max(0, this.shake - dt*3.4);

  var p = this.player, i, e;

  /* ── spelarens kontroller ─────────────────────────────────── */
  p.idleT = (p.idleT||0) + dt;
  if(p.canAct()){
    p.blocking = !!input.block && p.onGround;
    if(p.blocking){ p.vx = 0; }
    else {
      var mv = (input.right?1:0) - (input.left?1:0);
      p.vx = mv * p.speed;
      if(mv) { p.facing = mv; p.walkT = (p.walkT||0) + dt; }
      if(input.jump) p.jump();
      if(input.punch) p.start("punch");
      else if(input.kick) p.start("kick");
    }
  } else if(p.atk || p.state === "hurt"){
    p.blocking = false;
  }
  /* vänd dig mot närmaste levande fiende när du står still */
  if(p.canAct() && !input.left && !input.right){
    var near = null, nd = 1e9;
    for(i=0;i<this.enemies.length;i++){ e=this.enemies[i];
      if(e.dead) continue;
      var d2 = Math.abs(e.x - p.x);
      if(d2 < nd){ nd = d2; near = e; }
    }
    if(near) p.facing = near.x >= p.x ? 1 : -1;
  }
  p.update(dt, this);

  /* ── fienderna ────────────────────────────────────────────── */
  for(i=0;i<this.enemies.length;i++){
    e = this.enemies[i];
    e.idleT = (e.idleT||0) + dt; e.walkT = (e.walkT||0) + dt;
    enemyThink(e, p, this, dt);
    e.update(dt, this);
    /* kasta iväg projektiler mitt i kastanimationen */
    if(e.atk && e.atk.proj && !e.projDone && e.st >= e.atk.startup){
      e.projDone = true;
      this.spawnProj(e, e.atk);
    }
  }

  /* ── projektiler ──────────────────────────────────────────── */
  for(i=this.projs.length-1;i>=0;i--){
    var pr = this.projs[i];
    pr.update(dt);
    if(!pr.dead && overlap(pr.box(), p.box())){
      var res = p.takeHit(pr.d.dmg, pr.x, 0.24, 90);
      if(res !== "none"){
        pr.dead = true;
        if(res === "hit"){ this.hitsTaken++; this.combo = 0;
                           this.puff(p.x, p.y-40, "num", "-"+pr.d.dmg, "#ff6b6b"); }
        this.puff(pr.x, pr.y, "spark");
        this.shake = Math.max(this.shake, 0.4);
      }
    }
    if(pr.dead) this.projs.splice(i,1);
  }

  this.resolveHits();
  this.separate();

  /* ── effekter ─────────────────────────────────────────────── */
  for(i=this.fx.length-1;i>=0;i--){
    var f = this.fx[i];
    f.t += dt;
    if(f.vy){ f.y += f.vy * dt; f.vy += 60 * dt; }
    if(f.t >= f.life) this.fx.splice(i,1);
  }

  if(this.comboT > 0){ this.comboT -= dt; if(this.comboT <= 0) this.combo = 0; }

  /* städa bort kroppar som legat ett tag */
  for(i=this.enemies.length-1;i>=0;i--)
    if(this.enemies[i].dead && this.enemies[i].st > 2.6) this.enemies.splice(i,1);

  /* ── förlust / vågen klar ─────────────────────────────────── */
  if(p.hp <= 0){
    this.state = "defeat"; this.events.push({t:"defeat"});
    if(typeof Snd !== "undefined"){ Snd.stopMusic(); Snd.gameover(); }
    return;
  }
  if(this.waveActive){
    var anyAlive = false;
    for(i=0;i<this.enemies.length;i++) if(!this.enemies[i].dead) anyAlive = true;
    if(!anyAlive){
      this.clearT += dt;
      if(this.clearT > 1.0){ this.waveActive = false; this.projs.length = 0; this.nextWave(); }
    } else this.clearT = 0;
  }
};

/* Löser alla attacker som är i sitt aktiva fönster. */
World.prototype.resolveHits = function(){
  var all = [this.player].concat(this.enemies), i, j;
  for(i=0;i<all.length;i++){
    var a = all[i];
    if(a.dead || a.hitDone) continue;
    var hb = a.hitbox();
    if(!hb) continue;
    var connected = false;
    for(j=0;j<all.length;j++){
      var b = all[j];
      if(b === a || b.dead || a.isPlayer === b.isPlayer) continue;
      if(!overlap(hb, b.box())) continue;
      var dmg = Math.round(a.atk.dmg * a.dmgMul);
      var res = b.takeHit(dmg, a.x, a.atk.stun, a.atk.kb);
      if(res === "none") continue;
      connected = true;
      this.onHit(a, b, res, dmg);
    }
    /* spelaren kan slå bort inkommande projektiler */
    if(a.isPlayer){
      for(j=this.projs.length-1;j>=0;j--){
        if(overlap(hb, this.projs[j].box())){
          this.puff(this.projs[j].x, this.projs[j].y, "spark");
          this.projs.splice(j,1);
          connected = true;
          if(typeof Snd !== "undefined") Snd.deflect();
          this.addXp(2);
        }
      }
    }
    if(connected) a.hitDone = true;
  }
};

World.prototype.onHit = function(a, b, res, dmg){
  var hx = (a.x + b.x)/2, hy = b.y - b.hitH*0.55;
  this.puff(hx, hy, res === "block" ? "guard" : "impact");
  if(res === "armor") this.puff(b.x, b.y - b.hitH*0.7, "guard");
  if(a.isPlayer){
    if(res === "hit" || res === "armor"){
      this.combo++; this.comboT = 1.35;
      if(this.combo > this.bestCombo) this.bestCombo = this.combo;
      if(this.combo > 1 && typeof Snd !== "undefined") Snd.combo(this.combo);
      this.addXp(dmg);
      this.puff(hx, hy - 8, "num", "-"+dmg, "#ffe066");
      this.shake = Math.max(this.shake, b.dead ? 1 : 0.45);
      if(b.dead){ this.kills++; this.addXp(30); this.events.push({t:"kill", e:b}); }
    }
  } else {
    if(res === "hit"){
      this.hitsTaken++; this.combo = 0;
      this.puff(this.player.x, this.player.y - 44, "num", "-"+dmg, "#ff6b6b");
      this.shake = Math.max(this.shake, 0.7);
    }
  }
};

World.prototype.spawnProj = function(e, a){
  var n = a.projN || 1, i;
  var hx = e.x + e.facing * 14, hy = e.y - e.hitH * 0.62;
  for(i=0;i<n;i++){
    if(a.proj === "shock"){
      /* markvåg i båda riktningarna */
      var dir = i === 0 ? 1 : -1;
      this.projs.push(new Proj("shock", e.x + dir*18, GROUND-13, dir));
    } else {
      var pr = new Proj(a.proj, hx, hy, e.facing, this.player.y - this.player.hitH*0.55);
      if(n > 1) pr.vy += (i - (n-1)/2) * 46;
      this.projs.push(pr);
    }
  }
  if(a.proj === "shock") this.shake = Math.max(this.shake, 1);
};

/* Håller figurerna från att stå inuti varandra. */
World.prototype.separate = function(){
  var all = [this.player].concat(this.enemies), i, j;
  for(i=0;i<all.length;i++) for(j=i+1;j<all.length;j++){
    var a = all[i], b = all[j];
    if(a.dead || b.dead) continue;
    var min = (a.hitW + b.hitW) * 0.42, d = b.x - a.x, ad = Math.abs(d);
    if(ad < min && ad > 0.0001){
      var push = (min - ad) / 2, s = d > 0 ? 1 : -1;
      if(!a.isPlayer || !b.isPlayer){
        a.x -= push * s; b.x += push * s;
      }
    } else if(ad <= 0.0001){ a.x -= 1; b.x += 1; }
  }
  this.player.x = clamp(this.player.x, ARENA_L, ARENA_R);
};

/* De levande fienderna, närmast spelaren först — används av HUD:en. */
World.prototype.liveEnemies = function(){
  var out = [], i;
  for(i=0;i<this.enemies.length;i++) if(!this.enemies[i].dead) out.push(this.enemies[i]);
  return out;
};
