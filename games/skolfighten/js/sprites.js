/* ══════════════════════════════════════════════════════════════════════
   SKOLFIGHTEN — pixelritning
   Allt i spelet ritas med fyrkanter rakt på canvasen. Inga bildfiler och
   inga externa länkar, så grafiken kan aldrig gå sönder.

   Kropparna byggs i "sprite-pixlar": origo ligger mellan fötterna,
   x åt höger och y UPPÅT. Figuren byggs alltid som om den tittar höger
   och speglas sedan vid ritning. En sprite-pixel blir S canvas-pixlar.
   ══════════════════════════════════════════════════════════════════════ */

var VW = 480, VH = 270;        // spelets egen upplösning
var GROUND  = 214;             // golvlinjen — fötterna står här
var ARENA_L = 30, ARENA_R = 452;
var S = 2;                     // sprite-pixel → canvas-pixel
var OUTLINE = "#191426";

/* Färger att välja bland i karaktärsskaparen */
var SKINS  = ["#f4cba2","#e2a679","#b9804f","#8b5a34"];
var SHIRTS = ["#e03a3e","#2f7de0","#38b45c","#f0c23c",
              "#b24fd0","#f07ab4","#20c0ba","#eceff7"];
var HAIRS  = ["#3a2a1c","#8a5a2a","#e8c45a","#b8422c",
              "#23232e","#ecedf5","#3f72d8","#7a3ea8"];

function rct(ctx,x,y,w,h,c){ ctx.fillStyle=c; ctx.fillRect(x,y,w,h); }

/* Ljusare (amt > 0) eller mörkare (amt < 0) variant av en hex-färg. */
function shade(hex, amt){
  if(typeof hex!=="string" || hex.charAt(0)!=="#" || hex.length<7) return hex;
  var r=parseInt(hex.substr(1,2),16), g=parseInt(hex.substr(3,2),16), b=parseInt(hex.substr(5,2),16);
  function f(v){ v = amt<0 ? v*(1+amt) : v+(255-v)*amt;
                 v = Math.max(0,Math.min(255,Math.round(v)));
                 return (v<16?"0":"")+v.toString(16); }
  return "#"+f(r)+f(g)+f(b);
}

/* ══ KROPPEN ═══════════════════════════════════════════════════════════
   Returnerar { rects:[[x,y,w,h,färg],…], lean }.
   `look` beskriver utseendet, `pose` vilken ställning kroppen står i.   */
function bodyRects(c, pose){
  var R=[];
  function add(x,y,w,h,col){ if(col) R.push([x,y,w,h,col]); }

  var big=c.build||0, tall=c.tall||0;
  var W = 5+big;                                  // halva bålbredden
  var k = pose.kind, p = pose.p||0, t = pose.t||0;

  var crouch = (k==="block") ? 1 : (k==="jump" ? 2 : 0);
  /* `tall` växer både ben och bål, annars blir stora figurer bara
     långrandiga i överkroppen. */
  var legT  = (9 + Math.ceil(tall/2)) - crouch;   // benens topp
  var torT  = (19+tall) - crouch;                 // bålens topp = halsen
  var ay    = torT-2;                             // axelhöjd
  var skin  = c.skin;
  var dk    = shade(c.shirt,-0.30);               // ärm/skugga
  var lt    = shade(c.shirt, 0.20);               // axelrand
  var pdk   = shade(c.pants,-0.30);
  var lean  = 0;

  /* ── ben ─────────────────────────────────────────────────────── */
  var fx=0, bx=0;
  if(k==="walk"){ var wf=Math.floor(t*9)%2; fx=wf?-2:3; bx=wf?3:-2; }
  if(k==="hurt"){ fx=-2; bx=2; lean=-3; }         // kastas bakåt av träffen

  add(-W+1+bx, 0, 4, legT, c.pants);              // bakre ben
  add(-W+bx,   0, 5, 2,    c.shoes);

  if(k==="kick"){
    var ext = p<0.22 ? 3 : (p<0.62 ? 14 : 8);     // sparken skjuts fram
    add(W-5, legT-7, 4, 5, c.pants);              // höften
    add(W-5, 4, ext, 4, c.pants);                 // utsträckt ben
    add(W-6+ext, 3, 5, 5, c.shoes);               // foten
    lean = -2;
  } else if(k==="jump"){
    add(W-5, 2, 4, legT-2, c.pants);
    add(W-6, 2, 5, 2, c.shoes);
  } else {
    add(W-5+fx, 0, 4, legT, c.pants);
    add(W-6+fx, 0, 5, 2, c.shoes);
  }

  /* ── bål ─────────────────────────────────────────────────────── */
  add(-W, legT-1, 2*W, torT-legT+1, c.shirt);
  add(-W, torT-4, 2*W, 3, lt);                    // ljus axelrand
  add(-W, legT-1, 2*W, 2, pdk);                   // byxkanten
  if(c.apron){
    add(-W+1, legT, 2*W-2, torT-legT-4, c.apron);
    add(-W+1, torT-5, 2*W-2, 1, shade(c.apron,-0.25));
  }
  if(c.vest){
    add(-W, legT+1, 3, torT-legT-3, c.vest);
    add(W-3, legT+1, 3, torT-legT-3, c.vest);
  }
  if(c.tie){
    add(-2, torT-8, 5, 8, "#f0f2fa");             // skjortbröstet
    add(0, torT-9, 2, 8, c.tie);
    add(-1, torT-2, 3, 2, c.tie);
  }

  /* ── huvud ───────────────────────────────────────────────────── */
  add(-1, torT-1, 3, 2, shade(skin,-0.18));       // halsen
  add(-4, torT, 8, 8, skin);
  var ey = torT+4;
  add(-2, ey, 1, 2, "#1b1b26");                   // bakre ögat
  add( 1, ey, 2, 2, "#1b1b26");                   // främre ögat
  if(c.angry){ add(-3, ey+2, 3, 1, "#1b1b26"); add(0, ey+3, 4, 1, "#1b1b26"); }
  add(1, torT+2, 3, 1, shade(skin,-0.40));        // munnen
  if(c.beard){ add(-3, torT+1, 7, 3, c.beard); add(-3, torT+3, 2, 2, c.beard); }
  if(c.glasses){
    add(-4, ey-1, 4, 4, "#23232e"); add(0, ey-1, 5, 4, "#23232e");
    add(-3, ey, 2, 2, "#bfe2ff");   add( 1, ey, 3, 2, "#bfe2ff");
  }

  var hs = c.hairStyle || "short";
  if(hs!=="bald"){
    add(-4, torT+6, 8, 3, c.hair);                // kalufsen
    add(-5, torT+3, 2, 5, c.hair);                // bakhuvudet
    if(hs==="long"){ add(-6, torT-3, 3, 11, c.hair); add(-7, torT+2, 2, 5, c.hair); }
    if(hs==="bun"){  add(-7, torT+5, 3, 3, c.hair); }
    if(hs==="spiky"){ add(-3, torT+9, 2, 2, c.hair); add(0, torT+9, 2, 2, c.hair);
                      add(3, torT+8, 2, 2, c.hair); }
  } else {
    add(-4, torT+7, 8, 1, shade(skin,0.12));
  }
  if(c.hairnet){ add(-5, torT+5, 10, 4, "rgba(226,230,244,.78)");
                 add(-5, torT+9, 10, 1, "#cfd4e6"); }
  if(c.cap){ add(-5, torT+6, 10, 3, c.cap); add(3, torT+6, 7, 2, shade(c.cap,-0.25)); }

  /* ── armar ───────────────────────────────────────────────────── */
  var hx=W-2, hy=ay-8;                            // främre handens läge
  /* bakre arm */
  if(k==="punch" && p>0.25){ add(-W-1, ay-6, 3, 6, dk); add(-W-1, ay-9, 3, 3, skin); }
  else if(k==="block"){      add(-W, ay-4, 3, 4, dk);   add(-W+2, ay-6, 7, 3, skin); }
  else if(k==="jump"){       add(-W-1, ay, 3, 6, dk);   add(-W-1, ay+6, 3, 3, skin); }
  else {                     add(-W-1, ay-4, 3, 4, dk); add(-W-1, ay-8, 3, 4, skin); }

  /* främre arm */
  if(k==="punch"){
    if(p<0.25){ add(W-4, ay-4, 3, 4, dk); add(W-4, ay-8, 3, 4, skin); hx=W-4; hy=ay-8; }
    else {
      add(W-3, ay-3, 5, 3, dk);                   // överarmen
      add(W+2, ay-3, 6, 3, skin);                 // underarmen
      add(W+7, ay-4, 5, 5, skin);                 // knytnäven
      add(W+7, ay-4, 5, 1, shade(skin,-0.25));
      hx=W+8; hy=ay-4; lean=1;
    }
  } else if(k==="block"){
    add(W-4, ay-3, 3, 4, dk); add(W-3, ay-7, 8, 3, skin); hx=W+3; hy=ay-7;
  } else if(k==="jump"){
    add(W-2, ay, 3, 6, dk); add(W-2, ay+6, 3, 3, skin); hx=W-2; hy=ay+6;
  } else if(k==="kick"){
    add(W-3, ay-5, 3, 5, dk); add(W-4, ay-9, 3, 4, skin); hx=W-4; hy=ay-9;
  } else if(k==="hurt"){
    add(W-3, ay-1, 3, 5, dk); add(W-2, ay+4, 3, 3, skin); hx=W-2; hy=ay+4;
  } else {
    var sw = (k==="walk") ? (Math.floor(t*9)%2?2:-1) : 0;
    add(W-2+sw, ay-4, 3, 4, dk); add(W-2+sw, ay-8, 3, 4, skin);
    hx=W-2+sw; hy=ay-8;
  }

  if(c.item) itemRects(R, c.item, hx, hy, k, p);
  return { rects:R, lean:lean };
}

/* Saker figuren håller i — placeras vid den främre handen. */
function itemRects(R, kind, hx, hy, k, p){
  function add(x,y,w,h,c){ R.push([x,y,w,h,c]); }
  var swing = (k==="punch" && p>=0.25);
  if(kind==="ladle"){                              // soppslev
    if(swing){ add(hx+1,hy-1,10,2,"#b9bdcc"); add(hx+10,hy-3,6,5,"#d6dae8");
               add(hx+11,hy-2,4,3,"#8e93a6"); }
    else {                                         // hålls upp, inte ner i golvet
      add(hx,hy,2,9,"#b9bdcc");
      add(hx-2,hy+9,6,4,"#d6dae8"); add(hx-1,hy+10,4,2,"#8e93a6");
    }
  } else if(kind==="plank"){                       // träplanka
    if(swing){ add(hx+2,hy-2,20,5,"#b5802f"); add(hx+2,hy+2,20,1,"#d8a44f");
               add(hx+9,hy-2,2,5,"#8a5c1c"); add(hx+17,hy-2,2,5,"#8a5c1c"); }
    else { add(hx-1,hy-8,5,22,"#b5802f"); add(hx-1,hy+12,5,2,"#d8a44f");
           add(hx-1,hy-1,5,2,"#8a5c1c"); }
  } else if(kind==="scissors"){                    // sax, öppen i ett V
    add(hx+1,hy+1,7,2,"#d6dae8"); add(hx+6,hy+3,3,1,"#d6dae8");
    add(hx+1,hy-2,7,2,"#9aa0b4"); add(hx+6,hy-3,3,1,"#9aa0b4");
    add(hx-1,hy-1,3,3,"#6f7689");                  // nitten
    add(hx-4,hy+1,3,2,"#e03a3e"); add(hx-4,hy-2,3,2,"#e03a3e");
  } else if(kind==="papers"){                      // skriftlig varning
    add(hx,hy-2,6,8,"#f2f4fb"); add(hx+1,hy+1,4,1,"#9aa0b4");
    add(hx+1,hy+3,4,1,"#9aa0b4");
  } else if(kind==="pointer"){                     // pekpinne
    add(hx,hy,15,2,"#5a3c1e"); add(hx+15,hy,2,2,"#d8d2c0");
  }
}

/* Ritar en figur. `pose.rot` används för kroppar som faller omkull. */
function drawLook(ctx, look, pose, x, y, scale, facing, white){
  var b = bodyRects(look, pose), i, r;
  scale = scale||S; facing = facing||1;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if(pose.rot) ctx.rotate(pose.rot);
  if(b.lean)   ctx.translate(facing*b.lean*scale, 0);
  ctx.scale(facing*scale, -scale);
  /* kontur: samma fyrkanter uppblåsta en pixel i mörkt ger chunkig outline */
  ctx.fillStyle = OUTLINE;
  for(i=0;i<b.rects.length;i++){ r=b.rects[i]; ctx.fillRect(r[0]-1,r[1]-1,r[2]+2,r[3]+2); }
  for(i=0;i<b.rects.length;i++){ r=b.rects[i];
    ctx.fillStyle = white ? "#ffffff" : r[4];
    ctx.fillRect(r[0],r[1],r[2],r[3]);
  }
  ctx.restore();
}

/* Skuggan under en figur. */
function drawShadow(ctx,x,y,w){
  ctx.fillStyle="rgba(0,0,0,.26)";
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y)+1, w, 4, 0, 0, Math.PI*2);
  ctx.fill();
}
