/* ══════════════════════════════════════════════════════════════════════
   Skärmbilder utan webbläsare.
   Ritkoden i sprites.js och backgrounds.js använder bara en liten del av
   canvas-API:t, så här finns en minimal mjukvaru-rasterizer som klarar
   just den delen (fillRect, save/restore, translate/scale/rotate,
   ellipse, globalAlpha) och skriver resultatet som PNG.

   Text hoppas över — den syns bara i riktiga webbläsaren. Poängen här är
   att kunna granska pixelgrafiken och miljöerna.

       node test/shot.js [utmapp]
   ══════════════════════════════════════════════════════════════════════ */

var fs = require("fs"), path = require("path"), vm = require("vm");

var OUT = process.argv[2] || path.join(__dirname, "shots");
fs.mkdirSync(OUT, {recursive:true});

var R = require("./raster.js");
var Raster = R.Raster, writePng = R.writePng;

/* ══ Ladda spelkoden ══════════════════════════════════════════════════ */
var sandbox = { Math:Math, console:console, JSON:JSON };
sandbox.global = sandbox;
var vctx = vm.createContext(sandbox);
["sprites.js","backgrounds.js","fighters.js","levels.js"].forEach(function(f){
  vm.runInContext(fs.readFileSync(path.join(__dirname,"..","js",f),"utf8"), vctx,
                  {filename:f});
});
var G = sandbox;

/* Samma ritning av spelvärlden som i main.js (utan HUD och text). */
function drawWorld(ctx, w, t){
  var L = w.level(), i, e;
  G.drawBG(ctx, L.bg, t, !!L.storm);
  G.drawShadow(ctx, w.player.x, G.GROUND, 11);
  for(i=0;i<w.enemies.length;i++){
    e=w.enemies[i];
    if(!e.dead) G.drawShadow(ctx, e.x, G.GROUND, 9+(e.look.build||0)*3);
  }
  for(i=0;i<w.enemies.length;i++){
    e=w.enemies[i];
    G.drawLook(ctx, e.look, e.pose(), e.x, e.y, G.S, e.facing, e.flash>0.03);
  }
  var p=w.player;
  G.drawLook(ctx, p.look, p.pose(), p.x, p.y, G.S, p.facing, false);
}

var look = { skin:"#f4cba2", hair:"#3a2a1c", hairStyle:"short",
             shirt:"#2f7de0", pants:"#2f3a4a", shoes:"#e8eaf2", build:0, tall:0 };

/* ── Scener: en per nivå ───────────────────────────────────────────── */
var scenes = [
  { file:"1-matsalen",  lvl:0, enemies:[["mattant",300,"idle"],["mattant",390,"punch"]],
    ppose:"punch", px:200 },
  { file:"2-korridoren",lvl:1, enemies:[["flex",290,"kick"],["flex",400,"walk"]],
    ppose:"block", px:210 },
  { file:"3-slojdsalen",lvl:2, enemies:[["sy",300,"punch"],["robban",390,"punch"]],
    ppose:"kick", px:215 },
  { file:"4-rektorn",   lvl:3, enemies:[["rektor",330,"punch"]],
    ppose:"idle", px:200 }
];

scenes.forEach(function(sc){
  var r = new Raster(G.VW, G.VH);
  var w = new G.World(look, "VALTER");
  w.lvl = sc.lvl;
  sc.enemies.forEach(function(spec){
    var e = G.makeEnemy(spec[0], spec[1]);
    e.entered = true; e.spawnT = 0; e.facing = -1;
    if(spec[2] !== "idle" && spec[2] !== "walk"){
      /* frys fienden mitt i en attack så man ser attackposen */
      var key = spec[0]==="robban" ? "plank"
              : spec[0]==="rektor" ? "rpunch"
              : spec[0]==="flex"   ? "tackle"
              : spec[0]==="sy"     ? "snip" : "ladle";
      e.atk = G.ATK[key]; e.state = G.ATK[key].kind;
      e.st = G.ATK[key].startup + G.ATK[key].active*0.5;
    } else if(spec[2]==="walk"){ e.state="walk"; e.walkT=0.1; }
    w.enemies.push(e);
  });
  var p = w.player;
  p.x = sc.px;
  if(sc.ppose === "punch" || sc.ppose === "kick"){
    p.atk = G.ATK[sc.ppose]; p.state = sc.ppose;
    p.st = G.ATK[sc.ppose].startup + G.ATK[sc.ppose].active*0.5;
  } else if(sc.ppose === "block"){ p.blocking = true; }

  /* ett par projektiler i luften */
  w.projs.push(new G.Proj(sc.lvl===0?"meatball":sc.lvl===1?"ladle":
                          sc.lvl===2?"scissors":"paper", 270, 150, -1));

  drawWorld(r, w, 1.4);
  for(var i=0;i<w.projs.length;i++){
    var pr=w.projs[i];
    r.save(); r.translate(Math.round(pr.x),Math.round(pr.y));
    r.fillStyle="#f2f4fb"; r.fillRect(-5,-5,10,10); r.restore();
  }
  writePng(path.join(OUT, sc.file+".png"), G.VW, G.VH, r.buf, 2);
  console.log("  skrev " + sc.file + ".png");
});

/* ── Posbladet: alla ställningar för spelaren och varje fiende ──────── */
(function poseSheet(){
  var poses = ["idle","walk","punch","kick","block","jump","hurt"];
  var rows = [{name:"elev (kille)", look:look},
              {name:"elev (tjej)",  look:Object.assign({},look,
                      {hairStyle:"long", shirt:"#f07ab4", hair:"#e8c45a"})}];
  for(var k in G.ENEMIES) rows.push({name:k, look:G.ENEMIES[k].look});

  var cw=70, ch=78, W=cw*poses.length, H=ch*rows.length;
  var r=new Raster(W,H);
  r.fillStyle="#1a1226"; r.fillRect(0,0,W,H);
  rows.forEach(function(row,ri){
    poses.forEach(function(pk,pi){
      r.fillStyle = (ri+pi)%2 ? "#221a33" : "#1d1529";
      r.fillRect(pi*cw, ri*ch, cw, ch);
      r.fillStyle="rgba(255,210,74,.14)";
      r.fillRect(pi*cw+6, ri*ch+ch-10, cw-12, 3);
      var pose={kind:pk, p:pk==="punch"?0.5:(pk==="kick"?0.4:1), t:0.3};
      G.drawLook(r, row.look, pose, pi*cw+cw/2-6, ri*ch+ch-9, 2, 1, false);
    });
  });
  writePng(path.join(OUT,"poser.png"), W, H, r.buf, 2);
  console.log("  skrev poser.png  (rader: " + rows.map(function(x){return x.name;}).join(", ") + ")");
})();

console.log("\n  Bilderna ligger i " + OUT + "\n");
