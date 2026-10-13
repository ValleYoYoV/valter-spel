/* ══════════════════════════════════════════════════════════════════════
   SKOLFIGHTEN — fiender och nivåer
   Varje fiende är ett utseende (look), lite siffror och en hjärna
   (brain) som talar om hur långt in den vill stå och vad den slår med.
   ══════════════════════════════════════════════════════════════════════ */

var ENEMIES = {

  /* ── Nivå 1: mattanten ───────────────────────────────────────────── */
  mattant: {
    name: "MATTANTEN", hp: 58, speed: 56, hitW: 28, hitH: 54,
    look: { skin:"#e2a679", hair:"#b8b2a0", hairStyle:"bun", hairnet:true,
            shirt:"#4f9e8a", pants:"#3a3f52", shoes:"#f0f2fa",
            apron:"#f2f4fb", item:"ladle", build:1, angry:true },
    brain: { reach:34, aggr:0.52, guard:0.16,
             melee:["ladle"],
             ranged:["meatball_toss","meatball_toss","ladle_toss"],
             rangedChance:0.55, rangedCd:2.0 }
  },

  /* ── Nivå 2: flexläraren ─────────────────────────────────────────── */
  flex: {
    name: "FLEXVAKTEN", hp: 66, speed: 106, hitW: 24, hitH: 54,
    look: { skin:"#f4cba2", hair:"#3a2a1c", hairStyle:"spiky", cap:"#1f4f8a",
            shirt:"#1f4f8a", pants:"#2a2f3f", shoes:"#e03a3e",
            vest:"#f0c23c", angry:true },
    brain: { reach:36, aggr:0.58, guard:0.12,
             melee:["slap","slap","tackle"],
             rush:"tackle", rushChance:0.45 }
  },

  /* ── Nivå 3: syslöjdsläraren ─────────────────────────────────────── */
  sy: {
    name: "SYSLOJDSLARAREN", hp: 62, speed: 64, hitW: 24, hitH: 54,
    look: { skin:"#f4cba2", hair:"#8a5a2a", hairStyle:"bun", glasses:true,
            shirt:"#b24fd0", pants:"#4a3a2c", shoes:"#3a3f52",
            item:"scissors", angry:true },
    brain: { reach:32, aggr:0.50, guard:0.20,
             melee:["snip","snip","slap"],
             ranged:["spool_toss","scissors_toss"],
             rangedChance:0.52, rangedCd:1.9 }
  },

  /* ── Nivå 3: bossen Robban ───────────────────────────────────────── */
  robban: {
    name: "ROBBAN", title: "TRASLOJDSLARAREN", boss:true,
    hp: 230, speed: 62, hitW: 38, hitH: 62,
    look: { skin:"#e2a679", hair:"#6a4a28", hairStyle:"short", beard:"#5a3c18",
            shirt:"#4a6a3a", pants:"#2f4a6a", shoes:"#5a3c1e",
            vest:"#2f4a6a", item:"plank", build:3, tall:4, angry:true },
    brain: { reach:50, aggr:0.60, guard:0.14,
             melee:["plank","plank","charge"],
             rush:"charge", rushChance:0.50 }
  },

  /* ── Nivå 4: slutbossen Rektorn ──────────────────────────────────── */
  rektor: {
    name: "REKTORN", title: "SKOLANS HOGSTA MAKT", boss:true, phases:true,
    hp: 420, speed: 80, hitW: 32, hitH: 64,
    look: { skin:"#f4cba2", hair:"#23232e", hairStyle:"bald", glasses:true,
            shirt:"#2a2f3f", pants:"#23232e", shoes:"#16161f",
            tie:"#c8302e", item:"papers", build:2, tall:5, angry:true },
    brain: { reach:40, aggr:0.55, guard:0.18,
             melee:["rpunch","rpunch","rkick","slam"],
             ranged:["warning","warning","warnFan"],
             rangedChance:0.60, rangedCd:1.7,
             rush:"rkick", rushChance:0.30 }
  }
};

/* Hjärnorna pekar på läsbara namn — här översätts de till ATK-nycklar. */
var ATK_ALIAS = {
  meatball_toss:"tossBun", ladle_toss:"tossLad",
  spool_toss:"tossSpool", scissors_toss:"tossScissors"
};
(function resolveAliases(){
  for(var k in ENEMIES){
    var b = ENEMIES[k].brain, lists = ["melee","ranged"], i, j;
    for(i=0;i<lists.length;i++){
      var L = b[lists[i]];
      if(!L) continue;
      for(j=0;j<L.length;j++) if(ATK_ALIAS[L[j]]) L[j] = ATK_ALIAS[L[j]];
    }
  }
})();

function makeEnemy(key, x){
  var d = ENEMIES[key];
  var f = new Fighter({
    name: d.name, look: d.look, hp: d.hp, speed: d.speed,
    hitW: d.hitW, hitH: d.hitH, x: x, facing: -1
  });
  f.def   = d;              // hjärnan och bossflaggorna läses härifrån
  f.key   = key;
  f.boss  = !!d.boss;
  f.title = d.title || "";
  return f;
}

/* ══ NIVÅERNA ═════════════════════════════════════════════════════════ */
var LEVELS = [
  {
    n: 1, name: "MATSALEN", bg: "matsal", music: 0,
    tag: "Lunchrusning. Mattanterna har fatt nog av dig.",
    waves: [ ["mattant"], ["mattant","mattant"] ]
  },
  {
    n: 2, name: "KORRIDOREN", bg: "korridor", music: 1,
    tag: "Flexen ar slut. Korridorvakterna springer snabbare an du.",
    waves: [ ["flex"], ["flex","flex"] ]
  },
  {
    n: 3, name: "SLOJDSALEN", bg: "slojd", music: 2,
    tag: "Sag, symaskiner och en traslojdslarare som inte skojar.",
    waves: [ ["sy","sy"], ["robban"] ],
    dialogue: {
      1: [
        { who:"SYSLOJDSLARAREN", key:"sy",
          text:"Du klippte sonder mina tygrullar... ROBBAN! Han ar har igen!" },
        { who:"ROBBAN", key:"robban",
          text:"Jaha. Sa DU ar den dar eleven som sagar utan skyddsglasogon." },
        { who:"ROBBAN", key:"robban",
          text:"Jag har hyvlat plankor sen 1987. Du haller inte en minut." }
      ]
    }
  },
  {
    n: 4, name: "REKTORSEXPEDITIONEN", bg: "rektor", music: 3, storm: true,
    tag: "Sista dorren. Bakom den sitter den som skriver varningarna.",
    waves: [ ["rektor"] ],
    dialogue: {
      0: [
        { who:"REKTORN", key:"rektor",
          text:"Sitt ner. Vi har mycket att ga igenom, du och jag." },
        { who:"REKTORN", key:"rektor",
          text:"Matsalen. Korridoren. Slojdsalen. Robban ar PA SJUKHUS." },
        { who:"REKTORN", key:"rektor",
          text:"Jag har skrivit en varning. Den ar fjorton sidor lang." },
        { who:"REKTORN", key:"rektor",
          text:"Och jag tanker lamna over den PERSONLIGEN." }
      ]
    }
  }
];

/* Texten som visas pa LEVEL CLEAR-skarmen. */
var CLEAR_TEXT = [
  "Mattanterna ar nedlagda. Nagon annan far torka borden.",
  "Korridoren ar din. Inga fler lappar om springandet.",
  "Robban ligger i sagspanet. Slojdsalen ar tom.",
  ""
];
