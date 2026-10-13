/* ══════════════════════════════════════════════════════════════════════
   SKOLFIGHTEN — ljud
   Allt synthas i webbläsaren med Web Audio API. Inga ljudfiler.
   AudioContext skapas först vid första klicket/tangenttrycket, annars
   blockerar webbläsaren den.
   ══════════════════════════════════════════════════════════════════════ */

var Snd = (function(){
  var ac = null, master = null, on = true, ready = false;

  function ctx(){
    if(!on) return null;
    if(typeof window === "undefined") return null;      // körs i Node (testerna)
    if(!ac){
      var AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) { on = false; return null; }
      try { ac = new AC(); } catch(e){ on = false; return null; }
      master = ac.createGain();
      master.gain.value = 0.34;
      master.connect(ac.destination);
      ready = true;
    }
    if(ac.state === "suspended") ac.resume();
    return ac;
  }

  /* En ton. from/to i Hz, dur i sekunder. */
  function tone(from,to,dur,type,vol,delay){
    var c = ctx(); if(!c) return;
    var t0 = c.currentTime + (delay||0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(from,t0);
    if(to && to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(20,to), t0+dur);
    g.gain.setValueAtTime(0.0001,t0);
    g.gain.exponentialRampToValueAtTime(vol||0.3, t0+0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0+dur+0.02);
  }

  /* Vitt brus genom ett bandpass — används till slag, träffar och damm. */
  function noise(dur,vol,freq,q,delay){
    var c = ctx(); if(!c) return;
    var t0 = c.currentTime + (delay||0);
    var n = Math.floor(c.sampleRate*dur);
    var buf = c.createBuffer(1,n,c.sampleRate), d = buf.getChannelData(0);
    for(var i=0;i<n;i++) d[i] = (Math.random()*2-1)*(1-i/n);
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = freq||900; f.Q.value = q||1.2;
    var g = c.createGain(); g.gain.value = vol||0.3;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  var api = {
    /* ── strid ────────────────────────────────────────────────── */
    whoosh:  function(){ noise(0.10,0.16,1500,0.8); },
    punch:   function(){ noise(0.07,0.26,1700,0.9); tone(220,110,0.07,"square",0.14); },
    kick:    function(){ noise(0.11,0.24,900,0.7);  tone(160,70,0.12,"square",0.18); },
    hit:     function(){ noise(0.09,0.34,420,1.6);  tone(300,90,0.09,"sawtooth",0.20); },
    heavy:   function(){ noise(0.20,0.40,240,1.1);  tone(120,42,0.24,"square",0.26); },
    block:   function(){ noise(0.05,0.20,2600,3.0); tone(900,1300,0.05,"square",0.10); },
    hurt:    function(){ tone(420,140,0.16,"triangle",0.22); },
    deflect: function(){ tone(1400,2400,0.07,"square",0.14); noise(0.05,0.14,3000,3); },
    throwIt: function(){ noise(0.09,0.13,2100,1.4); },
    jump:    function(){ tone(300,620,0.10,"square",0.13); },
    land:    function(){ noise(0.06,0.14,320,1.4); },

    /* ── död och framsteg ─────────────────────────────────────── */
    death:   function(){ tone(300,60,0.42,"sawtooth",0.22); noise(0.22,0.18,500,1.0,0.04); },
    levelup: function(){ var n=[523,659,784,1047],i;
                         for(i=0;i<4;i++) tone(n[i],n[i],0.11,"square",0.18,i*0.07); },
    combo:   function(n){ tone(500+Math.min(n,8)*90,0,0.06,"square",0.12); },
    select:  function(){ tone(700,900,0.05,"square",0.12); },
    menu:    function(){ tone(420,420,0.05,"square",0.10); },

    clear:   function(){ var n=[523,659,784,1047,1319],i;
                         for(i=0;i<5;i++) tone(n[i],n[i],0.16,"square",0.20,i*0.11);
                         tone(1047,1047,0.5,"triangle",0.14,0.62); },
    boss:    function(){ tone(90,60,0.7,"sawtooth",0.26); tone(180,120,0.7,"square",0.14);
                         noise(0.5,0.16,300,0.8,0.1); },
    gameover:function(){ var n=[392,330,262,196],i;
                         for(i=0;i<4;i++) tone(n[i],n[i],0.3,"triangle",0.22,i*0.22); },
    win:     function(){ var n=[523,659,784,1047,784,1047,1319],i;
                         for(i=0;i<7;i++) tone(n[i],n[i],0.17,"square",0.20,i*0.14); }
  };

  /* ── bakgrundsmusik ─────────────────────────────────────────────
     En liten stegsekvenserare. Varje nivå har sin egen basgång och
     slinga. Stegen schemaläggs lite i förväg så det inte hackar.      */
  var BASS = [
    [0,0,7,0, 5,5,0,0, 3,3,10,3, 5,5,7,7],            // matsalen, pigg
    [0,0,0,3, 5,5,3,0, 7,7,5,3, 2,2,0,0],             // korridoren, jagad
    [0,3,0,5, 0,3,0,7, -2,1,-2,3, -2,1,-2,5],         // slöjdsalen, tung
    [0,0,-5,0, -3,-3,0,0, -7,-7,-5,-5, -3,-2,-1,0]    // rektorn, hotfull
  ];
  var LEAD = [
    [12,null,15,null, 19,null,15,null, 12,null,17,null, 19,19,17,15],
    [19,null,null,17, 15,null,17,null, 19,null,22,null, 19,17,15,null],
    [null,null,12,null, null,null,15,null, null,null,12,null, 19,null,17,null],
    [24,null,23,null, 22,null,19,null, 17,null,19,null, 22,23,24,null]
  ];
  var ROOT = [65.41, 73.42, 61.74, 55.00];             // C2, D2, B1, A1
  var timer = null, step = 0, idx = 0, nextT = 0, SPB = 0.135;

  function midi(root, semi){ return root * Math.pow(2, semi/12); }

  function schedule(){
    var c = ctx(); if(!c){ return; }
    while(nextT < c.currentTime + 0.25){
      var b = BASS[idx][step % 16], l = LEAD[idx][step % 16];
      var t0 = Math.max(nextT, c.currentTime + 0.01) - c.currentTime;
      if(b !== null) tone(midi(ROOT[idx],b), midi(ROOT[idx],b), SPB*0.9, "triangle", 0.20, t0);
      if(l !== null) tone(midi(ROOT[idx],l)*2, 0, SPB*0.55, "square", 0.055, t0);
      if(step % 4 === 0) noise(0.05,0.10,180,1.0,t0);                  // bastrumma
      if(step % 4 === 2) noise(0.03,0.055,5000,2.0,t0);                // hihat
      step++; nextT += SPB;
    }
  }

  api.music = function(level){
    idx = Math.max(0, Math.min(3, level|0));
    var c = ctx(); if(!c) return;
    step = 0; nextT = c.currentTime + 0.08;
    if(timer) clearInterval(timer);
    timer = setInterval(schedule, 60);
    schedule();
  };
  api.stopMusic = function(){ if(timer){ clearInterval(timer); timer = null; } };
  api.toggle = function(){
    on = !on;
    if(!on){ api.stopMusic(); if(master) master.gain.value = 0; }
    else if(master) master.gain.value = 0.34;
    return on;
  };
  api.isOn = function(){ return on; };
  api.wake = function(){ ctx(); };

  return api;
})();
