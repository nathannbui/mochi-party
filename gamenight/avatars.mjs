// IDs 0–15 and 16–31 are the original mascots and customizable humans.
const mascots=['Snowman','Reindeer','Gingerbread','Penguin','Polar Bear','Christmas Tree','Tabby Cat','Fox','Bunny','Panda','Frog','Duck','Owl','Koala','Piglet','Santa'];
const doomsday=[
  'Doctor Doom','Loki','Thor','Captain America',
  'Black Panther','Shang-Chi','Winter Soldier','Yelena Belova',
  'Mister Fantastic','Invisible Woman','Human Torch','The Thing',
  'Namor','Sentry','M’Baku','Red Guardian',
  'Cyclops','Magneto','Professor X','Mystique',
  'Nightcrawler','Beast','Gambit','Ghost',
  'U.S. Agent','Falcon','Doctor Doom · Charged','Human Torch · Flame On'
];
export const AVATAR_COUNT=32+doomsday.length;
export const collections={
  human:{title:'Humans',start:16,count:16},
  mascot:{title:'Mascots',start:0,count:mascots.length},
  doomsday:{title:'Doomsday',start:32,count:doomsday.length}
};
export const collectionOf=id=>id<16?'mascot':id<32?'human':'doomsday';
export const portraitName=id=>id<16?mascots[id]:id<32?'Human '+(id-15):doomsday[id-32];

export const palettes = {
  skin: [['Ivory','#ffdab9'],['Peach','#f8b280'],['Honey','#d59052'],['Caramel','#b1683c'],['Chestnut','#89482c'],['Espresso','#643320']],
  hair: [['Black','#211d23'],['Walnut','#603723'],['Auburn','#924026'],['Honey brown','#ad7942'],['Plum','#5a3458'],['Silver','#827c80']],
  knit: [['Cranberry','#a22137'],['Pine','#1b533e'],['Blue','#2e5590'],['Plum','#743e7a'],['Teal','#136c77'],['Charcoal','#474554']],
  backdrop: [['Berry','#80152e'],['Forest','#195035'],['Sky','#85c5ed'],['Marigold','#efb53f'],['Lilac','#c897de'],['Lagoon','#08747e']]
};
export const fields = Object.keys(palettes);
// Keep color-only saves and their existing identity keys compatible.
export const styles = {cut:4, eyewear:3, head:6, neck:3, flip:1};
export const styleFields=Object.keys(styles);
export const hasFrames=base=>[19,20,22].includes(base);
export const hasHeadwear=base=>[23,29,31].includes(base);
export function normalizeLook(a){
  if(!a || a.v!==2 || !Number.isInteger(a.base) || a.base<16 || a.base>=32)return null;
  const result={v:2,base:a.base};
  for(const field of fields){
    const n=a[field];
    if(!Number.isInteger(n)||n<0||n>palettes[field].length)return null;
    result[field]=n;
  }
  for(const k of styleFields){
    const n=a[k]===undefined?0:a[k];
    if(!Number.isInteger(n)||n<0||n>styles[k])return null;
    result[k]=n;
  }
  if(!result.cut){
    if(result.base===21)result.hair=0;
    if(hasFrames(result.base))result.eyewear=0;
    if(hasHeadwear(result.base))result.head=0;
  }
  return result;
}
export const originalLook=base=>({v:2,base,skin:0,hair:0,knit:0,backdrop:0,cut:0,eyewear:0,head:0,neck:0,flip:0});
export function portraitBase(a){
  if(Number.isInteger(a)&&a>=0&&a<AVATAR_COUNT)return a;
  const look=normalizeLook(a);
  if(look)return look.base;
  // Map previous illustrated portraits to an original portrait without changing the seat.
  if(a?.v===1){
    if(a.hat===1 || a.hat===2)return a.hat===1?29:31;
    if(a.glasses)return a.facialHair?22:a.hair===4?19:20;
    if(a.facialHair)return a.hair===3?26:18;
    return [16,25,24,20,23,27,17,30,28][a.hair]??16;
  }
  return 16;
}
export function portraitKey(a){
  const look=normalizeLook(a);
  if(!look)return String(portraitBase(a));
  const parts=styleFields.some(k=>look[k])?[...fields,...styleFields]:fields;
  return parts.some(k=>look[k])?[look.base,...parts.map(k=>look[k])].join('-'):String(look.base);
}
export function lookFromKey(key){
  const [base,...values]=key.split('-').map(Number);
  const look=normalizeLook({v:2,base,...Object.fromEntries([...fields,...styleFields].map((k,i)=>[k,values[i]]))});
  return look && portraitKey(look)===key ? look : null;
}
