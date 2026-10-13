/* ══════════════════════════════════════════════════════════════════════
   SKOLFIGHTEN — miljöerna
   Fyra rum, alla ritade med fyrkanter. Varje funktion ritar väggen
   först, sedan inredningen och sist golvet. Figurerna ritas ovanpå.
   ══════════════════════════════════════════════════════════════════════ */

/* Liten hjälp: en ram med ljus översida och mörk undersida, som gör att
   möbler ser ut att ha volym utan att man behöver rita skuggor för hand. */
function block(ctx,x,y,w,h,c){
  rct(ctx,x,y,w,h,c);
  rct(ctx,x,y,w,2,shade(c,0.22));
  rct(ctx,x,y+h-2,w,2,shade(c,-0.28));
}

/* ── Golv ───────────────────────────────────────────────────────────── */
function floorChecker(ctx,a,b){                   // matsalens linoleum
  var y0=GROUND-6, x, y, row=0;
  rct(ctx,0,y0,VW,VH-y0,a);
  for(y=y0;y<VH;y+=16,row++)
    for(x=(row%2)?0:16;x<VW;x+=32) rct(ctx,x,y,16,16,b);
  rct(ctx,0,y0,VW,2,shade(a,-0.45));              // skarp kant mot väggen
  rct(ctx,0,y0+2,VW,1,shade(a,0.2));
}
function floorSpeckle(ctx,base){                  // korridorens prickiga matta
  var y0=GROUND-6, i, x, y;
  rct(ctx,0,y0,VW,VH-y0,base);
  for(i=0;i<220;i++){
    x=(i*73)%VW; y=y0+4+((i*41)%(VH-y0-4));
    rct(ctx,x,y,2,2,(i%3)?shade(base,-0.18):shade(base,0.16));
  }
  rct(ctx,0,y0,VW,2,shade(base,-0.25));
  rct(ctx,0,GROUND+26,VW,4,shade(base,0.1));      // mittstrecket
}
function floorPlanks(ctx,base){                   // slöjdsalens trägolv
  var y0=GROUND-6, x, y, i=0;
  rct(ctx,0,y0,VW,VH-y0,base);
  for(y=y0;y<VH;y+=12){
    rct(ctx,0,y,VW,1,shade(base,-0.3));
    for(x=((i%2)?0:34);x<VW;x+=68) rct(ctx,x,y,1,12,shade(base,-0.22));
    rct(ctx,0,y+2,VW,1,shade(base,0.12));
    i++;
  }
}
function floorCarpet(ctx,base,edge){              // rektorns heltäckningsmatta
  var y0=GROUND-6, x;
  rct(ctx,0,y0,VW,VH-y0,base);
  rct(ctx,0,y0,VW,3,edge);
  rct(ctx,0,y0+8,VW,2,shade(base,-0.2));
  for(x=0;x<VW;x+=24) rct(ctx,x+((x/24|0)%2?8:0),y0+16,10,2,shade(base,0.1));
  rct(ctx,0,VH-18,VW,2,edge);
}

/* ══ NIVÅ 1 — MATSALEN ═══════════════════════════════════════════════ */
function bgMatsal(ctx,t){
  var x;
  rct(ctx,0,0,VW,GROUND-6,"#f0e7c4");                  // vägg
  rct(ctx,0,0,VW,46,"#ded3a6");                        // mörkare upptill
  rct(ctx,0,GROUND-64,VW,6,"#4f6a59");                 // bröstlist
  rct(ctx,0,GROUND-58,VW,52,"#7fa08c");                // grön panel, skolgrön
  for(x=0;x<VW;x+=20) rct(ctx,x,GROUND-58,1,52,"#6b8c78");

  /* fönsterrad högt upp */
  for(x=18;x<VW;x+=104){
    rct(ctx,x-3,52,62,40,"#9c8f66");
    rct(ctx,x,55,56,34,"#8fc9ec");
    rct(ctx,x,55,56,10,"#b5ddf4");
    rct(ctx,x+26,55,3,34,"#9c8f66");
    rct(ctx,x,71,56,2,"#9c8f66");
  }

  /* anslag: DAGENS LUNCH */
  block(ctx,330,96,118,52,"#f4efdc");
  rct(ctx,330,96,118,2,"#b9a874");
  ctx.fillStyle="#3a3320"; ctx.font="7px monospace";
  ctx.fillText("DAGENS LUNCH",346,112);
  ctx.fillStyle="#6b5e38"; ctx.font="6px monospace";
  ctx.fillText("FISKGRATANG",346,124);
  ctx.fillText("+ POTATISMOS",346,134);
  ctx.fillText("VEG: BLODPUDDING",346,144);

  /* serveringsdisk till vänster */
  block(ctx,0,152,164,24,"#b9bdcc");                   // bänkskiva
  rct(ctx,0,176,164,30,"#8d93a6");                     // skåpstomme
  for(x=8;x<164;x+=38) rct(ctx,x,182,30,18,"#7b8295");
  rct(ctx,0,150,164,3,"#dfe3f0");
  /* glasskydd */
  rct(ctx,10,116,146,3,"#9aa0b4");
  rct(ctx,10,119,3,33,"rgba(180,220,245,.45)");
  rct(ctx,153,119,3,33,"rgba(180,220,245,.45)");
  rct(ctx,13,119,140,33,"rgba(190,228,250,.22)");
  /* bleck med mat */
  rct(ctx,18,142,44,10,"#6f7689"); rct(ctx,20,140,40,4,"#e4b25c");
  rct(ctx,70,142,44,10,"#6f7689"); rct(ctx,72,140,40,4,"#c4d06a");
  /* soppgryta som ryker */
  rct(ctx,120,132,30,20,"#6f7689"); rct(ctx,118,130,34,4,"#9aa0b4");
  rct(ctx,122,134,26,4,"#c4762f");
  var p=Math.sin(t*2)*3;
  rct(ctx,130+p,120,3,8,"rgba(255,255,255,.3)");
  rct(ctx,137-p,112,3,8,"rgba(255,255,255,.22)");
  /* brickstapel */
  for(x=0;x<5;x++) rct(ctx,128,146-x*3,28,2,"#4f7d5e");

  /* mjölkmaskinen */
  block(ctx,186,120,52,86,"#cfd4e6");
  rct(ctx,192,128,40,26,"#5a6276");
  rct(ctx,195,131,34,20,"#eef2ff");
  ctx.fillStyle="#3a4050"; ctx.font="6px monospace"; ctx.fillText("MJOLK",200,144);
  rct(ctx,196,162,8,12,"#8d93a6"); rct(ctx,216,162,8,12,"#8d93a6");  // kranar
  rct(ctx,198,174,4,6,"#5a6276");  rct(ctx,218,174,4,6,"#5a6276");
  rct(ctx,190,186,44,8,"#9aa0b4");
  rct(ctx,186,118,52,3,"#eef2ff");

  /* matbord i bakgrunden */
  for(x=252;x<VW;x+=76){
    rct(ctx,x,166,66,6,"#d8b878");                     // bordsskiva
    rct(ctx,x,172,66,3,"#8a6b34");
    rct(ctx,x+7,175,7,31,"#5a6276"); rct(ctx,x+52,175,7,31,"#5a6276");  // ben
    rct(ctx,x+7,175,2,31,"#7b8295"); rct(ctx,x+52,175,2,31,"#7b8295");
    rct(ctx,x-4,188,16,5,"#c9a868"); rct(ctx,x+54,188,16,5,"#c9a868");  // bänkar
    rct(ctx,x-4,193,16,2,"#8a6b34"); rct(ctx,x+54,193,16,2,"#8a6b34");
    rct(ctx,x+2,204,62,2,"rgba(0,0,0,.18)");           // skugga mot golvet
  }

  floorChecker(ctx,"#a3834f","#7a5f36");
}

/* ══ NIVÅ 2 — KORRIDOREN / FLEXEN ════════════════════════════════════ */
function bgKorridor(ctx,t){
  var x,i;
  rct(ctx,0,0,VW,GROUND-6,"#cfd8df");                  // vägg
  rct(ctx,0,0,VW,40,"#aab7c2");
  rct(ctx,0,GROUND-16,VW,10,"#8d98a4");                // sockel

  /* taklampor */
  for(x=40;x<VW;x+=120){
    rct(ctx,x,0,6,16,"#7a8794");
    rct(ctx,x-26,16,58,8,"#e8eef4");
    rct(ctx,x-26,24,58,3,"rgba(255,248,200,.55)");
    rct(ctx,x-18,27,42,10,"rgba(255,248,200,.16)");
  }

  /* elevskåp till vänster */
  for(i=0;i<5;i++){
    x=4+i*42;
    block(ctx,x,96,40,112,i%2?"#2f6f9e":"#2a7d6c");
    rct(ctx,x+3,100,34,48,shade(i%2?"#2f6f9e":"#2a7d6c",-0.18));
    rct(ctx,x+3,152,34,52,shade(i%2?"#2f6f9e":"#2a7d6c",-0.18));
    for(var v=0;v<3;v++){ rct(ctx,x+12,104+v*4,16,2,"#1c3d52"); }
    rct(ctx,x+30,124,4,8,"#d8dde6");                   // handtag
    rct(ctx,x+30,176,4,8,"#d8dde6");
    ctx.fillStyle="#cfe0ec"; ctx.font="5px monospace";
    ctx.fillText(""+(101+i),x+6,152);
  }

  /* anslagstavla */
  block(ctx,224,92,96,62,"#8a5a2a");
  rct(ctx,228,96,88,54,"#c8a06a");
  var notes=[["#f2f4fb",232,100,22,16],["#ffe08a",258,100,20,14],
             ["#b8e4ff",282,100,26,18],["#ffb8c8",232,122,26,14],
             ["#d8ffc0",264,120,24,20],["#f2f4fb",294,124,18,14]];
  for(i=0;i<notes.length;i++){
    var n=notes[i];
    rct(ctx,n[1],n[2],n[3],n[4],n[0]);
    rct(ctx,n[1]+2,n[2]+3,n[3]-6,1,"#9aa0b4");
    rct(ctx,n[1]+2,n[2]+6,n[3]-8,1,"#9aa0b4");
    rct(ctx,n[1]+n[3]/2-1,n[2]-1,2,2,"#e04a4a");
  }

  /* klassrumsdörrar till höger */
  for(i=0;i<2;i++){
    x=332+i*76;
    block(ctx,x,88,66,120,"#8d6a3f");
    rct(ctx,x+4,92,58,112,"#a07c4c");
    rct(ctx,x+14,100,38,34,"#7fb6d8");                 // dörrfönster
    rct(ctx,x+14,100,38,10,"#a9d4ee");
    rct(ctx,x+54,148,5,12,"#d8dde6");                  // handtag
    block(ctx,x+16,74,34,12,"#2f3a4a");                // skylt
    ctx.fillStyle="#ffd24a"; ctx.font="6px monospace";
    ctx.fillText(i?"FLEX":"SLOJD",x+(i?22:19),83);
  }

  /* brandslang och papperskorg */
  rct(ctx,206,120,14,26,"#c8302e"); rct(ctx,208,124,10,18,"#8e1f1d");
  rct(ctx,320,178,18,28,"#5a6276"); rct(ctx,318,176,22,4,"#7b8295");

  floorSpeckle(ctx,"#6f7f72");
}

/* ══ NIVÅ 3 — SLÖJDSALEN ═════════════════════════════════════════════ */
function bgSlojd(ctx,t){
  var x,i;
  rct(ctx,0,0,VW,GROUND-6,"#c9b48e");                  // vägg
  rct(ctx,0,0,VW,38,"#ab9671");
  rct(ctx,0,GROUND-14,VW,8,"#8a7450");

  /* verktygstavla med sågar och hammare */
  block(ctx,18,46,168,76,"#8a5a2a");
  rct(ctx,22,50,160,68,"#a9833f");
  for(x=26;x<182;x+=8) for(i=54;i<116;i+=8) rct(ctx,x,i,2,2,"#7a5c28");
  /* bågsåg */
  rct(ctx,32,58,66,4,"#b9bdcc"); rct(ctx,32,62,66,3,"#8e93a6");
  rct(ctx,30,56,6,14,"#5a3c1e");
  /* handsåg */
  rct(ctx,32,84,58,3,"#cfd4e6");
  for(x=34;x<90;x+=4) rct(ctx,x,87,2,3,"#cfd4e6");
  rct(ctx,88,80,10,12,"#7a4a1c");
  /* hammare */
  rct(ctx,120,56,4,34,"#8a5a2a"); rct(ctx,112,52,20,10,"#9aa0b4");
  /* skruvtvingar */
  rct(ctx,150,58,6,28,"#5a6276"); rct(ctx,146,84,14,5,"#5a6276");
  rct(ctx,166,58,6,28,"#5a6276"); rct(ctx,162,84,14,5,"#5a6276");
  /* tumregel på väggen */
  ctx.fillStyle="#4a3a1e"; ctx.font="6px monospace";
  ctx.fillText("SKYDDSGLASOGON PA!",30,112);

  /* tygrullar i ställ */
  block(ctx,398,96,76,24,"#8a5a2a");
  var rolls=["#e03a3e","#2f7de0","#38b45c","#f0c23c","#b24fd0"];
  for(i=0;i<5;i++){
    x=402+i*14;
    rct(ctx,x,120,12,86,rolls[i]);
    rct(ctx,x,120,3,86,shade(rolls[i],0.30));          // rullens ljusa sida
    rct(ctx,x+9,120,3,86,shade(rolls[i],-0.35));       // och mörka
    rct(ctx,x+12,120,2,86,"#6a4a28");                  // springa mellan rullarna
    rct(ctx,x,118,12,4,shade(rolls[i],-0.48));         // tygänden upptill
    rct(ctx,x+2,196,8,10,shade(rolls[i],-0.2));        // lite tyg som hänger ut
  }

  /* symaskinsbord */
  block(ctx,236,150,120,8,"#c08a4a");
  rct(ctx,244,158,5,48,"#8a5a2a"); rct(ctx,344,158,5,48,"#8a5a2a");
  for(i=0;i<2;i++){
    x=250+i*58;
    rct(ctx,x,130,40,20,"#e8eaf2");                    // maskinkropp
    rct(ctx,x,130,40,4,"#f6f8ff");
    rct(ctx,x+2,136,10,10,"#5a6276");
    rct(ctx,x+30,126,8,8,"#e8eaf2");                   // trådarmen
    rct(ctx,x+33,134,2,14,"#9aa0b4");
    rct(ctx,x+4,124,6,8,"#c8302e");                    // trådrulle
  }

  /* träbänk med hyvelbänkstvinga */
  block(ctx,196,160,36,10,"#b5802f");
  rct(ctx,200,170,5,36,"#8a5c1c"); rct(ctx,222,170,5,36,"#8a5c1c");
  rct(ctx,198,170,36,6,"#5a6276");

  /* sågspån och avklipp på golvet */
  floorPlanks(ctx,"#b58a52");
  for(i=0;i<40;i++){
    x=(i*97)%VW;
    rct(ctx,x,GROUND+6+((i*29)%40),3,2,i%3?"#d8b878":"#e8d8a8");
  }
  rct(ctx,96,GROUND+18,26,4,"#c99a58");
  rct(ctx,100,GROUND+14,16,4,"#d8b878");
}

/* ══ NIVÅ 4 — REKTORSEXPEDITIONEN ════════════════════════════════════ */
function bgRektor(ctx,t,storm){
  var x,i;
  rct(ctx,0,0,VW,GROUND-6,"#4a3a2c");                  // mörk träpanel
  for(x=0;x<VW;x+=26){
    rct(ctx,x,0,24,GROUND-6,"#53412f");
    rct(ctx,x,0,2,GROUND-6,"#3d2f23");
  }
  rct(ctx,0,GROUND-28,VW,8,"#6a5338");                 // bröstlist
  rct(ctx,0,GROUND-20,VW,14,"#3d2f23");

  /* fönster med persienn — blixtrar i sista fasen */
  var lit = storm ? (Math.sin(t*22)>0.4 ? "#eaf2ff" : "#2a3550") : "#3a4a68";
  block(ctx,24,30,92,86,"#2f2419");
  rct(ctx,30,36,80,74,lit);
  for(i=0;i<74;i+=6) rct(ctx,30,36+i,80,3,"rgba(220,228,245,.30)");
  rct(ctx,30,36,80,4,"#1c2434");

  /* bokhyllor */
  for(var s=0;s<2;s++){
    x = s ? 376 : 132;
    block(ctx,x,24,94,118,"#6a4a28");
    rct(ctx,x+4,28,86,110,"#3d2a16");
    for(i=0;i<3;i++){
      var sy=32+i*36;
      rct(ctx,x+4,sy+30,86,4,"#6a4a28");
      var bx=x+7, bi=0;
      while(bx<x+86){
        var bw=4+((bi*7+s*3+i*5)%4);
        var bc=["#9e3a3a","#2f6f9e","#2a7d6c","#c08a2a","#6a3a8a","#b8b2a0"][(bi+i+s)%6];
        rct(ctx,bx,sy+6,bw,24,bc);
        rct(ctx,bx,sy+10,bw,2,shade(bc,0.3));
        bx+=bw+1; bi++;
      }
    }
  }

  /* diplom på väggen */
  var dip=[[244,34],[300,34],[244,76],[300,76]];
  for(i=0;i<dip.length;i++){
    block(ctx,dip[i][0],dip[i][1],44,34,"#b8942a");
    rct(ctx,dip[i][0]+4,dip[i][1]+4,36,26,"#f4efdc");
    rct(ctx,dip[i][0]+8,dip[i][1]+10,28,2,"#9aa0b4");
    rct(ctx,dip[i][0]+8,dip[i][1]+15,28,2,"#9aa0b4");
    rct(ctx,dip[i][0]+8,dip[i][1]+20,16,2,"#9aa0b4");
    rct(ctx,dip[i][0]+28,dip[i][1]+18,8,8,"#c8302e");  // sigill
  }

  /* det stora skrivbordet */
  block(ctx,160,150,224,16,"#7a4a1c");
  rct(ctx,160,166,224,40,"#5e380f");
  rct(ctx,170,174,60,26,"#4a2b0b"); rct(ctx,170,174,60,3,"#8a5c2c");
  rct(ctx,314,174,60,26,"#4a2b0b"); rct(ctx,314,174,60,3,"#8a5c2c");
  rct(ctx,160,148,224,3,"#9a6a34");
  /* skrivbordslampa */
  rct(ctx,184,142,4,10,"#2f3a4a"); rct(ctx,176,132,20,10,"#2a7d6c");
  rct(ctx,178,142,16,3,"rgba(255,240,180,.55)");
  rct(ctx,172,145,28,14,"rgba(255,240,180,.10)");
  /* namnskylt */
  block(ctx,246,140,56,12,"#2f2419");
  ctx.fillStyle="#ffd24a"; ctx.font="6px monospace"; ctx.fillText("REKTOR",258,149);
  /* pappershögar */
  for(i=0;i<6;i++) rct(ctx,320,146-i*2,30,2,"#f2f4fb");
  for(i=0;i<4;i++) rct(ctx,214,148-i*2,24,2,"#f2f4fb");

  floorCarpet(ctx,"#5a2f3a","#8a4a2a");
  if(storm){
    rct(ctx,0,0,VW,VH,"rgba(120,150,220,"+(Math.sin(t*22)>0.4?0.10:0.03)+")");
  }
}

/* Slår upp rätt rum. */
function drawBG(ctx,name,t,storm){
  if(name==="matsal")   return bgMatsal(ctx,t);
  if(name==="korridor") return bgKorridor(ctx,t);
  if(name==="slojd")    return bgSlojd(ctx,t);
  return bgRektor(ctx,t,storm);
}
