// Render a colorway directly from the original photo atlas. The unedited
// portraits always use the JPG, including while the image is loading.
import {fields,palettes,lookFromKey} from './avatars.mjs?v=20261224-9';
const colors=Object.fromEntries(fields.map(k=>[k,[null,...palettes[k].map(([,hex])=>hex.slice(1).match(/../g).map(c=>parseInt(c,16)))]]));
const clamp=t=>Math.max(0,Math.min(1,t));
const atlasBg=[1,0,2,3,4,5,1,0,2,3,4,5,1,0,2,3];
const knitColor=['g','r','w','g','r','g','w','r','w','r','g','w','r','g','w','g'];
// Y positions of the collar and under-chin line, in source tile pixels.
const collars=[231,239,231,238,230,251,232,235,226,227,225,227,230,224,221,228];
const faceLight=[155,163,150,155,137,169,152,131,166,157,121,157,142,156,173,151];
export function recolor(data,w,h,look){
  const n=look.base-16, bg=atlasBg[n], knit=knitColor[n], collar=n===5&&look.cut?232:collars[n];
  const targets=fields.map(k=>colors[k][look[k]]);
  // For shared yarn/background hues stop at the silhouette on each scanline.
  const edges=new Uint8Array(w*h);
  for(let row=0;row<h;row++)for(const side of [1,-1]){
    for(let j=0;j<w/2;j++){
      const p=row*w+(side===1?j:w-1-j);
      const r=data[p*4],g=data[p*4+1],b=data[p*4+2];
      const match=[
        r-g>45 && b-g>8 && r<154 && b>23,
        g-r>15 && g-b>19 && b<58,
        b-r>49 && g-r>31, g-b>81 && r-g<77 && g>119,
        b-g>30 && r-g>21 && b>135, g-r>44 && b-r>48 && g-b<14
      ][bg];
      if(!match && j>2)break;
      if(match)edges[p]=1;
    }
  }
  for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2], x=(i/4%w)*312/w,y=Math.floor(i/4/w)*315/h;
    const dx=Math.abs(x-156), l=.299*r+.587*g+.114*b;
    const rg=r-g,gb=g-b,rb=r-b;
    let layer=-1, weight=1, shade=1;
    const hairZone=look.cut || n!==5 && !(n===13&&y<67) && !(n===15&&y<65);
    const shirtZone=y>=collar-3;
    const insideFace=dx<72 && y>101 && y<175;
    const background=edges[i/4] || (n===1 && y<238 && rg>48 && gb< -11 && b>25);
    const cream=knit==='w';
    const redYarn=rg>28 && gb<12 && rb>22;
    const greenYarn=g-r>1 && g>b;
    const paleCollar=(cream && shirtZone && (rg<56||dx>40)) || !look.cut && n===5 && (rg<55 && (dx>54 || y>189 || y<90) || y>218 || dx>77) ||
      !look.cut && (n===13||n===15)&&(y<79 || (dx>90 && y<139))&&rg<62;
    const dyed=knit==='g'?greenYarn:(n===6||n===8)?greenYarn:redYarn;
    if(background){
      layer=3;
      shade=.97+.05*y/315;
    }else if(shirtZone && dyed && !(!look.cut&&n===5&&y<261&&dx<70)){
      layer=2;weight=greenYarn?clamp((g-r)/12):clamp((rg-26)/43);
      shade=greenYarn?l/65:l/(cream?88:62);
    }else if(!paleCollar && y<collar+25 && rg>26 && gb>12 && r>75 && !(shirtZone&&dx>40)){
      layer=0;
      weight=clamp((rg-26)/28)*clamp((gb-12)/12)*clamp((r-75)/35);
      if(insideFace && dx>11 && y<168)weight*=clamp((rg-36)/23);
      shade=l/(faceLight[n]+14);
    }else if(hairZone && l<178 && rg<44 && g-r<10 && gb<19 && b-g<34 &&
      !(y>166 && dx<69 && ![2,6,10,12].includes(n) && !(n===11&&x<120&&y>202)) &&
      !(shirtZone && (dx<33 || redYarn || greenYarn))){
      layer=1;weight=clamp((178-l)/48)*clamp((44-rg)/18);
      if(dx<82 && y>100 && y<173)weight*=Math.max(clamp((117-y)/16),clamp((dx-58)/24));
      shade=Math.pow(l/(n===6&&!look.cut?73:45),.84);
    }
    const target=targets[layer];
    if(!target)continue;
    for(let j=0;j<3;j++){
      const tone=target[j],light=shade<=1?tone*shade:tone+(255-tone)*Math.min(1,(shade-1)*(layer===0?.8:.3));
      data[i+j]=Math.round(data[i+j]*(1-weight)+weight*light);
    }
  }
  return data;
}
// Coordinates refer to the original 3x4 transparent prop sheet, before optimization.
const props=[
  [30,70,355,174],[451,69,349,173],[854,79,385,156],
  [44,348,331,244],[439,319,375,269],[891,308,307,288],
  [41,638,337,259],[432,636,390,270],[841,618,401,287],
  [40,986,338,199],[449,930,336,300],[875,933,329,297]
];
// Each hairstyle sheet has slightly different eye positions in the 312px tiles.
const centers=[161,159,155,162,163,163,156,164,158,162,155,164,161,157,157,162];
const eyeLine=[
  [142,155,139,146,141,143,140,143,133,135,131,136,138,145,128,145],
  [143,153,139,151,138,143,140,145,134,140,138,138,138,148,125,148],
  [142,153,138,145,139,139,141,140,135,138,139,137,141,149,127,149],
  [142,153,138,145,141,140,140,141,135,137,139,137,140,147,126,147],
  [149,152,147,153,149,153,149,153,146,150,141,151,145,152,133,152]
];
const collarLine=[245,249,249,251,245,244,249,246,242,243,241,244,242,246,236,247];
function drawProps(ctx,sheet,look){
  const n=look.base-16, cx=centers[n], cy=eyeLine[look.cut][n], collar=collarLine[n];
  function place(id,x,y,w,h,rotation=0){
    const [sx,sy,sw,sh]=props[id], k=sheet.naturalWidth/1254;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(rotation);
    ctx.shadowColor='rgba(37,12,6,.33)';
    ctx.shadowBlur=4;
    ctx.shadowOffsetY=3;
    ctx.drawImage(sheet,sx*k,sy*k,sw*k,sh*k,-w/2,-h/2,w,h);
    ctx.restore();
  }
  // Let the jaw cover the back of the scarf, keeping the knit snug at the collar.
  function scarf(){
    const chin=collar-(look.cut===4?12:18);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx-82,chin-34);
    ctx.bezierCurveTo(cx-46,chin+11,cx+46,chin+11,cx+82,chin-34);
    ctx.lineTo(cx+82,312);
    ctx.lineTo(cx-82,312);
    ctx.closePath();
    ctx.clip();
    place(10,cx,chin+27,144,94);
    const shade=ctx.createRadialGradient(cx,chin-17,8,cx,chin-17,46);
    shade.addColorStop(0,'rgba(58,18,6,.56)');
    shade.addColorStop(1,'rgba(58,18,6,0)');
    ctx.fillStyle=shade;
    ctx.fillRect(cx-52,chin-16,104,52);
    ctx.restore();
  }
  function antlers(){
    // The plush tips sit behind a band that follows the hair, tapering at the temples.
    const k=sheet.naturalWidth/1254;
    const wide=look.cut===3||look.cut===2||(!look.cut&&[0,3,4,5,9,11].includes(n));
    const radius=wide?98:87, crown=look.cut===4?55:look.cut===1?52:50;
    ctx.save();
    ctx.translate(cx,crown);
    ctx.shadowColor='rgba(25,8,5,.4)';
    ctx.shadowBlur=3;
    ctx.shadowOffsetY=3;
    const tipX=radius*.49;
    ctx.save();
    ctx.filter='brightness(1.38)';
    ctx.drawImage(sheet,841*k,618*k,150*k,149*k,-tipX-31,14-crown,62,crown+9);
    ctx.drawImage(sheet,1092*k,618*k,150*k,149*k,tipX-31,14-crown,62,crown+9);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-radius,58);
    ctx.bezierCurveTo(-radius+6,-26,radius-6,-26,radius,58);
    ctx.bezierCurveTo(radius-23,-12,-radius+23,-12,-radius,58);
    const velvet=ctx.createLinearGradient(-radius,0,radius,0);
    for(const [stop,color] of [[0,'#511522'],[.18,'#a81b28'],[.4,'#f15148'],[.62,'#d72a2c'],[.86,'#941522'],[1,'#48101e']])velvet.addColorStop(stop,color);
    ctx.fillStyle=velvet;
    ctx.fill();
    ctx.shadowColor='transparent';
    ctx.beginPath();
    ctx.moveTo(-radius+8,39);
    ctx.bezierCurveTo(-radius+30,-18,radius-30,-18,radius-8,39);
    ctx.strokeStyle='rgba(255,200,163,.36)';
    ctx.lineWidth=2;
    ctx.stroke();
    ctx.restore();
  }
  switch(look.neck){
    case 1:place(9,cx,collar+16,83,48);break;
    case 2:scarf();break;
    case 3:place(11,cx,collar+24,66,58);break;
  }
  if(look.eyewear){
    const width=look.eyewear===3?162:146;
    place(look.eyewear-1,cx,cy+1,width,look.eyewear===3?61:66);
  }
  switch(look.head){
    case 1:place(3,cx+73,76,75,55,.32);break;
    case 2:place(4,cx+73,79,81,60,.3);break;
    case 3:place(5,cx+73,78,55,53,.23);break;
    case 4:place(6,cx,43,113,76,-.09);break;
    case 5:place(7,cx+14,46,257,102);break;
    case 6:antlers();break;
  }
}
export const sheets=['human-avatars.jpg','short.webp','long.webp','curls.webp','tied.webp'];
const sources=new Map(), cache=new Map();
function loadAsset(src){
  if(!sources.has(src)){
    const image=new Image();
    sources.set(src,image);
    image.onload=paintPortraits;
    image.src=src;
  }
  const image=sources.get(src);
  return image.complete&&image.naturalWidth?image:null;
}
export function renderPortrait(ctx,look,atlas,propsSheet){
  const w=atlas.naturalWidth/4,h=atlas.naturalHeight/4;
  ctx.drawImage(atlas,(look.base%4)*w+1,Math.floor((look.base-16)/4)*h+1,w-2,h-2,0,0,312,312);
  if(fields.some(k=>look[k])){
    const frame=ctx.getImageData(0,0,312,312);
    recolor(frame.data,312,312,look);
    ctx.putImageData(frame,0,0);
  }
  if(propsSheet)drawProps(ctx,propsSheet,look);
}
function paint(canvas){
  const key=canvas.dataset.portrait;
  if(!key || canvas.dataset.painted===key)return;
  const look=lookFromKey(key);
  if(!look)return;
  if(!cache.has(key)){
    const atlas=loadAsset(sheets[look.cut]);
    const needsProps=look.eyewear||look.head||look.neck;
    const sheet=needsProps?loadAsset('accessories.webp'):null;
    if(!atlas||(needsProps&&!sheet))return;
    const tile=document.createElement('canvas');
    tile.width=tile.height=312;
    const ctx=tile.getContext('2d');
    if(!ctx)return;
    renderPortrait(ctx,look,atlas,sheet);
    if(cache.size>=48)cache.delete(cache.keys().next().value);
    cache.set(key,tile);
  }
  const ctx=canvas.getContext('2d');
  if(ctx){
    ctx.save();
    if(look.flip){ctx.translate(312,0);ctx.scale(-1,1);}
    ctx.drawImage(cache.get(key),0,0);
    ctx.restore();
    canvas.dataset.painted=key;
  }
}
export function paintPortraits(){
  document.querySelectorAll('canvas[data-portrait]').forEach(paint);
}
