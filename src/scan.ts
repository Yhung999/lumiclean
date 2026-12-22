export type Item={id:number;file:File;url:string;video:boolean;hash?:string;dhash?:number[];sharp?:number;w:number;h:number;dur?:number}
async function analyse(file:File,id:number):Promise<Item>{
  const video=file.type.startsWith('video'),url=URL.createObjectURL(file)
  const it:Item={id,file,url,video,w:0,h:0}
  if(file.size<2e8){const d=await crypto.subtle?.digest('SHA-256',await file.arrayBuffer());if(d)it.hash=Array.from(new Uint8Array(d),b=>b.toString(16)).join('.')}
  if(video){await new Promise<void>(res=>{const v=document.createElement('video');v.preload='metadata';
    v.onloadedmetadata=()=>{it.dur=v.duration;it.w=v.videoWidth;it.h=v.videoHeight;res()};v.onerror=()=>res();setTimeout(res,4000);v.src=url});return it}
  try{const img=new Image();img.src=url;await img.decode();it.w=img.naturalWidth;it.h=img.naturalHeight
    const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true})!
    const grey=(w:number,h:number)=>{c.width=w;c.height=h;x.drawImage(img,0,0,w,h);const p=x.getImageData(0,0,w,h).data;return Array.from({length:w*h},(_,i)=>.3*p[i*4]+.59*p[i*4+1]+.11*p[i*4+2])}
    const s=grey(9,8);it.dhash=[];for(let r=0;r<8;r++)for(let k=0;k<8;k++)it.dhash.push(+(s[r*9+k]>s[r*9+k+1]))
    const n=128,g=grey(n,n),l:number[]=[];for(let r=1;r<n-1;r++)for(let k=1;k<n-1;k++){const i=r*n+k;l.push(4*g[i]-g[i-1]-g[i+1]-g[i-n]-g[i+n])}
    const m=l.reduce((a,b)=>a+b,0)/l.length;it.sharp=l.reduce((a,b)=>a+(b-m)**2,0)/l.length
  }catch{/* unreadable image: size still counts */}
  return it
}
export async function scan(files:File[],start:number,progress:(n:number)=>void){
  const out:Item[]=[];for(const f of files){out.push(await analyse(f,start+out.length));progress(out.length)}return out}
// Keeps the first of each group; returns only the extra copies.
function extras(items:Item[],same:(a:Item,b:Item)=>boolean){const kept:Item[]=[];return items.filter(i=>kept.some(k=>same(k,i))||(kept.push(i),false))}
export function categories(all:Item[]){
  const photos=all.filter(i=>!i.video),videos=all.filter(i=>i.video)
  const exact=(a:Item,b:Item)=>!!a.hash&&a.hash===b.hash
  const dup=extras(photos,exact)
  return {
    photos:{'Duplicates':dup,
      'Similar':extras(photos.filter(p=>!dup.includes(p)),(a,b)=>!!a.dhash&&!!b.dhash&&a.dhash.filter((v,i)=>v!==b.dhash![i]).length<=6),
      'Possibly blurry':photos.filter(p=>p.sharp!==undefined&&p.sharp<60),
      'Likely screenshots':photos.filter(p=>/screenshot/i.test(p.file.name)||(p.file.type==='image/png'&&p.h/p.w>1.7)),
      'Over a year old':photos.filter(p=>Date.now()-p.file.lastModified>31536e6),
      'Large (over 5 MB)':photos.filter(p=>p.file.size>5e6),'All photos':photos},
    videos:{'Largest':[...videos].sort((a,b)=>b.file.size-a.file.size),'Longest':[...videos].sort((a,b)=>(b.dur??0)-(a.dur??0)),'Duplicates':extras(videos,exact)}
  }
}
export const size=(b:number)=>b>=1e9?(b/1e9).toFixed(2)+' GB':(b/1e6).toFixed(1)+' MB'
export const total=(l:Item[])=>l.reduce((a,i)=>a+i.file.size,0)
