/* ══════════════════════════════════════════════════════════════════════
   Minimal mjukvaru-rasterizer + PNG-skrivare.
   Klarar precis den del av canvas-API:t som spelets ritkod använder, så
   att grafiken kan granskas och main.js kan bootas helt utan webbläsare.
   Används av shot.js (skärmbilder) och boot.js (rökprov).
   ══════════════════════════════════════════════════════════════════════ */

var fs = require("fs"), zlib = require("zlib");

/* ══ Rasterizer ═══════════════════════════════════════════════════════ */
function Raster(w,h){
  this.w=w; this.h=h;
  this.buf = Buffer.alloc(w*h*3, 0x10);
  this.m = [1,0,0,1,0,0];                       // a b c d e f
  this.stack = [];
  this.fillStyle = "#000"; this.strokeStyle="#000";
  this.globalAlpha = 1; this.lineWidth = 1;
  this.font=""; this.textAlign="left";
  this.imageSmoothingEnabled=false;
  this._path = null;
}
Raster.prototype.save = function(){ this.stack.push(this.m.slice().concat(
  [this.globalAlpha, this.fillStyle])); };
Raster.prototype.restore = function(){
  var s = this.stack.pop(); if(!s) return;
  this.m = s.slice(0,6); this.globalAlpha = s[6]; this.fillStyle = s[7];
};
function mul(m,n){                               // m * n (n appliceras först)
  return [ m[0]*n[0]+m[2]*n[1], m[1]*n[0]+m[3]*n[1],
           m[0]*n[2]+m[2]*n[3], m[1]*n[2]+m[3]*n[3],
           m[0]*n[4]+m[2]*n[5]+m[4], m[1]*n[4]+m[3]*n[5]+m[5] ];
}
Raster.prototype.translate = function(x,y){ this.m = mul(this.m,[1,0,0,1,x,y]); };
Raster.prototype.scale     = function(x,y){ this.m = mul(this.m,[x,0,0,y,0,0]); };
Raster.prototype.rotate    = function(a){
  var c=Math.cos(a), s=Math.sin(a); this.m = mul(this.m,[c,s,-s,c,0,0]);
};
Raster.prototype.pt = function(x,y){
  var m=this.m; return [m[0]*x+m[2]*y+m[4], m[1]*x+m[3]*y+m[5]];
};

/* Färgtolkning: #rgb, #rrggbb och rgba(). */
function parseColor(c){
  if(typeof c!=="string") return [0,0,0,1];
  c=c.trim();
  if(c.charAt(0)==="#"){
    if(c.length===4) return [parseInt(c[1]+c[1],16),parseInt(c[2]+c[2],16),
                             parseInt(c[3]+c[3],16),1];
    return [parseInt(c.substr(1,2),16),parseInt(c.substr(3,2),16),
            parseInt(c.substr(5,2),16),1];
  }
  var m=/rgba?\(([^)]+)\)/.exec(c);
  if(m){
    var p=m[1].split(",").map(function(s){return parseFloat(s);});
    return [p[0]|0,p[1]|0,p[2]|0, p.length>3?p[3]:1];
  }
  return [255,0,255,1];
}
Raster.prototype.px = function(x,y,col,a){
  if(x<0||y<0||x>=this.w||y>=this.h) return;
  var i=(y*this.w+x)*3;
  if(a>=1){ this.buf[i]=col[0]; this.buf[i+1]=col[1]; this.buf[i+2]=col[2]; return; }
  this.buf[i]   = this.buf[i]  *(1-a)+col[0]*a;
  this.buf[i+1] = this.buf[i+1]*(1-a)+col[1]*a;
  this.buf[i+2] = this.buf[i+2]*(1-a)+col[2]*a;
};

/* Fyller den transformerade fyrhörningen med scanlines. */
Raster.prototype.fillRect = function(x,y,w,h){
  var c = parseColor(this.fillStyle), a = c[3]*this.globalAlpha;
  if(a<=0.002) return;
  var q = [this.pt(x,y), this.pt(x+w,y), this.pt(x+w,y+h), this.pt(x,y+h)];
  var ymin=Math.max(0,Math.floor(Math.min(q[0][1],q[1][1],q[2][1],q[3][1])));
  var ymax=Math.min(this.h-1,Math.ceil(Math.max(q[0][1],q[1][1],q[2][1],q[3][1])));
  for(var sy=ymin; sy<=ymax; sy++){
    var yc = sy+0.5, xs = [];
    for(var e=0;e<4;e++){
      var p1=q[e], p2=q[(e+1)%4];
      if((p1[1]<=yc && p2[1]>yc) || (p2[1]<=yc && p1[1]>yc)){
        xs.push(p1[0] + (yc-p1[1])/(p2[1]-p1[1])*(p2[0]-p1[0]));
      }
    }
    if(xs.length<2) continue;
    var x0=Math.max(0,Math.round(Math.min.apply(null,xs)));
    var x1=Math.min(this.w-1,Math.round(Math.max.apply(null,xs))-1);
    for(var sx=x0; sx<=x1; sx++) this.px(sx,sy,c,a);
  }
};

/* Bara det som ritkoden faktiskt använder: ellipse + arc. */
Raster.prototype.beginPath = function(){ this._path=[]; };
Raster.prototype.ellipse = function(cx,cy,rx,ry){ this._path={cx:cx,cy:cy,rx:rx,ry:ry}; };
Raster.prototype.arc = function(cx,cy,r,a0,a1){ this._path={cx:cx,cy:cy,r:r,a0:a0,a1:a1}; };
Raster.prototype.rect = function(x,y,w,h){ this._clip={x:x,y:y,w:w,h:h}; };
Raster.prototype.clip = function(){ /* förenklat: ingen klippning i testet */ };
Raster.prototype.fill = function(){
  var p=this._path; if(!p||p.rx===undefined) return;
  var c=parseColor(this.fillStyle), a=c[3]*this.globalAlpha;
  for(var dy=-p.ry; dy<=p.ry; dy++) for(var dx=-p.rx; dx<=p.rx; dx++){
    if((dx*dx)/(p.rx*p.rx)+(dy*dy)/(p.ry*p.ry) > 1) continue;
    var q=this.pt(p.cx+dx, p.cy+dy);
    this.px(Math.round(q[0]),Math.round(q[1]),c,a);
  }
};
Raster.prototype.stroke = function(){
  var p=this._path; if(!p||p.r===undefined) return;
  var c=parseColor(this.strokeStyle), a=c[3]*this.globalAlpha;
  for(var t=p.a0; t<=p.a1; t+=0.02) for(var k=0;k<this.lineWidth;k++){
    var q=this.pt(p.cx+Math.cos(t)*(p.r+k), p.cy+Math.sin(t)*(p.r+k));
    this.px(Math.round(q[0]),Math.round(q[1]),c,a);
  }
};
Raster.prototype.fillText = function(){};
Raster.prototype.measureText = function(s){ return {width:String(s).length*6}; };
Raster.prototype.clearRect = function(x,y,w,h){
  var f=this.fillStyle; this.fillStyle="#101010"; this.fillRect(x,y,w,h); this.fillStyle=f;
};

/* ══ PNG ══════════════════════════════════════════════════════════════ */
var CRC = (function(){
  var t=new Int32Array(256);
  for(var n=0;n<256;n++){ var c=n;
    for(var k=0;k<8;k++) c = (c&1) ? (0xEDB88320 ^ (c>>>1)) : (c>>>1);
    t[n]=c; }
  return t;
})();
function crc32(buf){
  var c=0^(-1);
  for(var i=0;i<buf.length;i++) c=(c>>>8)^CRC[(c^buf[i])&0xFF];
  return (c^(-1))>>>0;
}
function chunk(type,data){
  var len=Buffer.alloc(4); len.writeUInt32BE(data.length,0);
  var t=Buffer.from(type,"ascii");
  var crc=Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t,data])),0);
  return Buffer.concat([len,t,data,crc]);
}
function writePng(file, w, h, rgb, scale){
  scale = scale||1;
  var W=w*scale, H=h*scale;
  var raw=Buffer.alloc((W*3+1)*H);
  for(var y=0;y<H;y++){
    var o=y*(W*3+1); raw[o]=0;
    var sy=(y/scale)|0;
    for(var x=0;x<W;x++){
      var i=((sy*w)+((x/scale)|0))*3, j=o+1+x*3;
      raw[j]=rgb[i]; raw[j+1]=rgb[i+1]; raw[j+2]=rgb[i+2];
    }
  }
  var ihdr=Buffer.alloc(13);
  ihdr.writeUInt32BE(W,0); ihdr.writeUInt32BE(H,4);
  ihdr[8]=8; ihdr[9]=2; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0;
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]),
    chunk("IHDR",ihdr),
    chunk("IDAT",zlib.deflateSync(raw,{level:9})),
    chunk("IEND",Buffer.alloc(0))
  ]));
}


module.exports = { Raster: Raster, writePng: writePng, parseColor: parseColor };
