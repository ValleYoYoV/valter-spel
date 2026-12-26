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

/* ══ Generella vägar ══════════════════════════════════════════════════
   Alla kurvor plattas till punktlistor i skärmkoordinater (transformen
   appliceras direkt när punkten läggs till). fill() gör scanline-fyllning
   med even-odd, stroke() stämplar runda penseldrag längs linjerna.
   Räcker för roundRect (arcTo), cirklar, ellipser och quadratic.        */
Raster.prototype.beginPath = function(){ this._subs=[]; this._sub=null; this._cp=null; };
Raster.prototype._add = function(x,y){
  if(!this._sub){ this._sub=[]; this._subs.push(this._sub); }
  var q=this.pt(x,y); this._sub.push([q[0],q[1]]); this._cp=[x,y];
};
Raster.prototype.moveTo = function(x,y){ this._sub=null; this._add(x,y); };
Raster.prototype.lineTo = function(x,y){ this._add(x,y); };
Raster.prototype.closePath = function(){
  if(this._sub && this._sub.length) this._sub.push(this._sub[0].slice());
};
Raster.prototype.quadraticCurveTo = function(cx,cy,x,y){
  var p0=this._cp||[cx,cy];
  for(var i=1;i<=12;i++){
    var t=i/12, u=1-t;
    this._add(u*u*p0[0]+2*u*t*cx+t*t*x, u*u*p0[1]+2*u*t*cy+t*t*y);
  }
  this._cp=[x,y];
};
Raster.prototype.ellipse = function(cx,cy,rx,ry,rot,a0,a1){
  rot=rot||0; a0=(a0===undefined?0:a0); a1=(a1===undefined?6.2832:a1);
  var n=Math.max(12, Math.round(Math.abs(a1-a0)*Math.max(rx,ry)*0.5));
  this._sub=null;
  for(var i=0;i<=n;i++){
    var t=a0+(a1-a0)*i/n, ex=Math.cos(t)*rx, ey=Math.sin(t)*ry;
    this._add(cx+ex*Math.cos(rot)-ey*Math.sin(rot),
              cy+ex*Math.sin(rot)+ey*Math.cos(rot));
  }
};
Raster.prototype.arc = function(cx,cy,r,a0,a1){
  this.ellipse(cx,cy,r,r,0,a0,a1);
};
Raster.prototype.arcTo = function(x1,y1,x2,y2,r){
  var p0=this._cp; if(!p0){ this._add(x1,y1); return; }
  var v1=[p0[0]-x1, p0[1]-y1], v2=[x2-x1, y2-y1];
  var l1=Math.hypot(v1[0],v1[1]), l2=Math.hypot(v2[0],v2[1]);
  if(l1<1e-6 || l2<1e-6 || r<=0){ this._add(x1,y1); return; }
  v1=[v1[0]/l1, v1[1]/l1]; v2=[v2[0]/l2, v2[1]/l2];
  var ang=Math.acos(Math.max(-1,Math.min(1, v1[0]*v2[0]+v1[1]*v2[1])));
  if(ang<1e-6 || Math.abs(ang-Math.PI)<1e-6){ this._add(x1,y1); return; }
  var tan=r/Math.tan(ang/2);
  var t1=[x1+v1[0]*tan, y1+v1[1]*tan], t2=[x1+v2[0]*tan, y1+v2[1]*tan];
  var bis=[v1[0]+v2[0], v1[1]+v2[1]], bl=Math.hypot(bis[0],bis[1]);
  var cen=[x1+bis[0]/bl*(r/Math.sin(ang/2)), y1+bis[1]/bl*(r/Math.sin(ang/2))];
  var s1=Math.atan2(t1[1]-cen[1], t1[0]-cen[0]);
  var s2=Math.atan2(t2[1]-cen[1], t2[0]-cen[0]);
  var d=s2-s1; while(d> Math.PI) d-=6.2832; while(d<-Math.PI) d+=6.2832;
  this._add(t1[0],t1[1]);
  var n=Math.max(4, Math.round(Math.abs(d)*r));
  for(var i=1;i<=n;i++){
    var t=s1+d*i/n;
    this._add(cen[0]+Math.cos(t)*r, cen[1]+Math.sin(t)*r);
  }
  this._cp=[x2,y2];
};
Raster.prototype.rect = function(x,y,w,h){
  this.moveTo(x,y); this.lineTo(x+w,y); this.lineTo(x+w,y+h);
  this.lineTo(x,y+h); this.closePath();
};
Raster.prototype.clip = function(){ /* förenklat: ingen klippning i testet */ };
Raster.prototype.fill = function(){
  var subs=this._subs; if(!subs||!subs.length) return;
  var c=parseColor(this.fillStyle), a=c[3]*this.globalAlpha;
  var lo=1e9, hi=-1e9, i, j, s;
  for(i=0;i<subs.length;i++) for(j=0;j<subs[i].length;j++){
    if(subs[i][j][1]<lo) lo=subs[i][j][1];
    if(subs[i][j][1]>hi) hi=subs[i][j][1];
  }
  lo=Math.max(0,Math.floor(lo)); hi=Math.min(this.h-1,Math.ceil(hi));
  for(var y=lo;y<=hi;y++){
    var sy=y+0.5, xs=[];
    for(i=0;i<subs.length;i++){
      s=subs[i];
      for(j=0;j<s.length;j++){
        var p=s[j], q=s[(j+1)%s.length];
        if((p[1]<=sy && q[1]>sy) || (q[1]<=sy && p[1]>sy)){
          xs.push(p[0] + (sy-p[1])/(q[1]-p[1]) * (q[0]-p[0]));
        }
      }
    }
    xs.sort(function(m,n){ return m-n; });
    for(i=0;i+1<xs.length;i+=2){
      var x0=Math.round(xs[i]), x1=Math.round(xs[i+1]);
      for(var x=x0;x<x1;x++) this.px(x,y,c,a);
    }
  }
};
Raster.prototype.stroke = function(){
  var subs=this._subs; if(!subs||!subs.length) return;
  var c=parseColor(this.strokeStyle), a=c[3]*this.globalAlpha;
  var rad=Math.max(0.5, this.lineWidth/2);
  for(var i=0;i<subs.length;i++){
    var s=subs[i];
    for(var j=0;j+1<s.length;j++){
      var p=s[j], q=s[j+1];
      var len=Math.hypot(q[0]-p[0], q[1]-p[1]);
      var steps=Math.max(1, Math.ceil(len));
      for(var k=0;k<=steps;k++){
        var t=k/steps, cx=p[0]+(q[0]-p[0])*t, cy=p[1]+(q[1]-p[1])*t;
        for(var dy=-Math.ceil(rad); dy<=Math.ceil(rad); dy++)
          for(var dx=-Math.ceil(rad); dx<=Math.ceil(rad); dx++)
            if(dx*dx+dy*dy <= rad*rad+0.25)
              this.px(Math.round(cx+dx), Math.round(cy+dy), c, a);
      }
    }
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
