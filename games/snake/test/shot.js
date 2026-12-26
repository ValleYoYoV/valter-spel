/* Renderar Snake till PNG-filer utan webbläsare.
   Kör:  node test/shot.js [utmapp]                                      */
var fs = require("fs"), vm = require("vm"), path = require("path");
var R  = require("./raster.js");

var out = process.argv[2] || path.join(__dirname, "shots");
if (!fs.existsSync(out)) fs.mkdirSync(out, { recursive: true });

var html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
var code = html.match(/<script>([\s\S]*?)<\/script>/)[1];

var W = 640, H = 480;
var ras = new R.Raster(W, H);

function fakeEl(id){
  return { id:id, innerHTML:"", textContent:"",
    classList:{ add:function(){}, remove:function(){}, contains:function(){ return false; } },
    style:{ setProperty:function(){} },
    addEventListener:function(){}, getContext:function(){ return ras; },
    getAttribute:function(){ return null; }, closest:function(){ return null; },
    width:W, height:H };
}
var els = {}, store = {};
var sandbox = {
  console: console,
  document:{ getElementById:function(id){ return (els[id] = els[id] || fakeEl(id)); },
             createElement:function(t){ return fakeEl(t); } },
  window:{ addEventListener:function(){} },
  localStorage:{ getItem:function(k){ return k in store ? store[k] : null; },
                 setItem:function(k,v){ store[k]=String(v); } },
  performance:{ now:function(){ return Date.now(); } },
  requestAnimationFrame:function(){}, setTimeout:function(){},
  Math:Math, Date:Date, JSON:JSON, parseInt:parseInt, String:String, Number:Number
};
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename:"snake.js" });
var S = sandbox;

function shot(name, w, h, prep, before){
  ras = new R.Raster(w, h);
  els.game.getContext = function(){ return ras; };
  vm.runInContext("ctx = cv.getContext('2d');", sandbox);
  if (before) before();
  prep();
  S.render();
  var f = path.join(out, name + ".png");
  R.writePng(f, ras.w, ras.h, ras.buf, 1);
  console.log("  " + f + "  (" + w + "x" + h + ")");
}

console.log("Skriver skärmbilder:");

/* 1. Startläget — kort mask, ett äpple */
shot("1-start", W, H, function(){
  S.reset();
  S.food = { x: 14, y: 5 };
  S.tongue = 1;
});

/* 2. Mitt i ett parti — lång mask som svänger, äpple + guldäpple */
shot("2-parti", W, H, function(){
  S.reset();
  S.snake = [];
  var p = [[10,3],[9,3],[8,3],[7,3],[6,3],[6,4],[6,5],[6,6],[7,6],[8,6],
           [9,6],[10,6],[11,6],[11,7],[11,8],[10,8],[9,8],[8,8],[7,8],[6,8],
           [5,8],[4,8],[4,9],[4,10],[5,10],[6,10],[7,10]];
  for (var i=0;i<p.length;i++) S.snake.push({x:p[i][0], y:p[i][1]});
  S.dir    = { x:1, y:0 };
  S.food   = { x:16, y:4 };
  S.bonus  = { x:15, y:11, total:42, left:27 };
  S.tongue = 1;
  S.setScore(270);
});

/* 3. Närbild 2x på huvudet, äpplet och guldäpplet */
shot("3-narbild", 640, 480, function(){
  S.reset();
  S.snake = [{x:4,y:3},{x:3,y:3},{x:3,y:4},{x:4,y:4},{x:5,y:4}];
  S.dir    = { x:1, y:0 };
  S.food   = { x:6, y:3 };
  S.bonus  = { x:8, y:3, total:42, left:21 };
  S.tongue = 1;
  ras.scale(2, 2);
}, function(){ /* scale sätts i prep efter att ctx bytts */ });

/* 4. Mask nedåt — kontroll att ögon och tunga roterar rätt */
shot("4-nedat", W, H, function(){
  S.reset();
  S.snake = [{x:9,y:9},{x:9,y:8},{x:9,y:7},{x:9,y:6},{x:10,y:6},{x:11,y:6}];
  S.dir    = { x:0, y:1 };
  S.food   = { x:9, y:12 };
  S.tongue = 1;
});

console.log("Klart.");
