export type Item={id:number;file:File;url:string;thumb?:string;video:boolean;hash?:string;dhash?:number[];sharp?:number;w:number;h:number;dur?:number}
function thumbnail(src:CanvasImageSource,w:number,h:number){
  const c=document.createElement('canvas'),k=Math.min(1,240/Math.max(w,h,1));c.width=Math.max(1,w*k);c.height=Math.max(1,h*k)
  c.getContext('2d')!.drawImage(src,0,0,c.width,c.height)
  return new Promise<string|undefined>(res=>c.toBlob(b=>res(b?URL.createObjectURL(b):undefined),'image/jpeg',.7))
}
async function analyse(file:File,id:number):Promise<Item>{
  const video=file.type.startsWith('video'),url=URL.createObjectURL(file)
  const it:Item={id,file,url,video,w:0,h:0}
  if(video){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto'
    await new Promise<void>(res=>{v.onloadeddata=()=>res();v.onerror=()=>res();setTimeout(res,2000);v.src=url+'#t=0.1'})
    it.dur=v.duration||0;it.w=v.videoWidth;it.h=v.videoHeight
    if(v.readyState>=2)it.thumb=await thumbnail(v,it.w,it.h)
    v.removeAttribute('src');v.load();return it}
  const img=new Image()
  try{img.src=url;await img.decode();it.w=img.naturalWidth;it.h=img.naturalHeight;it.thumb=await thumbnail(img,it.w,it.h)
    const small=new Image();small.src=it.thumb!;await small.decode()
    const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true})!
    const grey=(w:number,h:number)=>{c.width=w;c.height=h;x.drawImage(small,0,0,w,h);const p=x.getImageData(0,0,w,h).data;return Array.from({length:w*h},(_,i)=>.3*p[i*4]+.59*p[i*4+1]+.11*p[i*4+2])}
    const s=grey(9,8);it.dhash=[];for(let r=0;r<8;r++)for(let k=0;k<8;k++)it.dhash.push(+(s[r*9+k]>s[r*9+k+1]))
    const n=128,g=grey(n,n),l:number[]=[];for(let r=1;r<n-1;r++)for(let k=1;k<n-1;k++){const i=r*n+k;l.push(4*g[i]-g[i-1]-g[i+1]-g[i-n]-g[i+n])}
    const m=l.reduce((a,b)=>a+b,0)/l.length;it.sharp=l.reduce((a,b)=>a+(b-m)**2,0)/l.length
  }catch{/* unreadable image: size still counts */}
  img.src=''
  return it
}
// Only files with the same size can be identical, so only those are read.
async function addHash(it:Item){
  const f=it.file,m=1<<20,part=f.size<5e7?f:new Blob([f.slice(0,m),f.slice(f.size/2,f.size/2+m),f.slice(-m)])
  const d=await crypto.subtle?.digest('SHA-256',await part.arrayBuffer())
  if(d)it.hash=Array.from(new Uint8Array(d),b=>b.toString(16)).join('.')
}
export async function scan(files:File[],old:Item[],progress:(n:number)=>void){
  const out:Item[]=[];for(const f of files){out.push(await analyse(f,old.length+out.length));progress(out.length);await new Promise(r=>setTimeout(r))}
  const all=[...old,...out],count=new Map<number,number>();all.forEach(i=>count.set(i.file.size,(count.get(i.file.size)??0)+1))
  for(const i of all)if(!i.hash&&count.get(i.file.size)!>1)await addHash(i)
  return out}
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
    videos:{'Largest':[...videos].sort((a,b)=>b.file.size-a.file.size),'Longest':[...videos].sort((a,b)=>(b.dur??0)-(a.dur??0)),'Likely duplicates':extras(videos,exact)}
  }
}
export const size=(b:number)=>b>=1e9?(b/1e9).toFixed(2)+' GB':(b/1e6).toFixed(1)+' MB'
export const total=(l:Item[])=>l.reduce((a,i)=>a+i.file.size,0)
