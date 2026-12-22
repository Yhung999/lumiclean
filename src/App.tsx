import {useState,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {Home,Image as Img,Video,Sparkles,Settings} from 'lucide-react'
import {Item,scan,categories,size,total} from './scan'
import './style.css'
const tabs=[['Home',Home],['Photos',Img],['Videos',Video],['Lumi AI',Sparkles],['Settings',Settings]] as const
function App(){
  const [tab,setTab]=useState('Home'),[items,setItems]=useState<Item[]>([]),[busy,setBusy]=useState('')
  const [cat,setCat]=useState(''),[sel,setSel]=useState<number[]>([]),[view,setView]=useState<Item>()
  const [chat,setChat]=useState([{me:false,t:'Hi, I’m Lumi. Add some media and I can tell you what I find.'}]),[q,setQ]=useState('')
  const [limit,setLimit]=useState(60),c=useMemo(()=>categories(items),[items]),photos=c.photos['All photos'],videos=c.videos.Largest
  const extra=[...c.photos.Duplicates,...c.videos['Likely duplicates']],chosen=items.filter(i=>sel.includes(i.id))
  async function add(list:FileList|null){if(!list?.length)return
    try{const found=await scan([...list],items,n=>setBusy(`Scanning ${n} of ${list.length}`));setItems(o=>[...o,...found])}
    catch{alert('The scan stopped. Try a smaller batch.')}setBusy('')}
  const picker=<label className="btn">{busy||'Start Smart Clean'}<input type="file" accept="image/*,video/*" multiple hidden disabled={!!busy} onChange={e=>{add(e.target.files);e.target.value=''}}/></label>
  function ask(t:string){if(!t.trim())return;const s=t.toLowerCase()
    const a=!items.length?'I haven’t scanned anything yet. Tap Start Smart Clean on Home first.':
      /storage|space/.test(s)?`Of what you added, photos use ${size(total(photos))} and videos ${size(total(videos))}.`:
      /first|clean|recommend/.test(s)?(extra.length?`Start with ${extra.length} exact duplicates (${size(total(extra))}).`:videos.length?`No exact duplicates. Check your largest video, ${size(videos[0].file.size)}.`:'No exact duplicates. Look through similar and blurry photos.'):
      /screenshot|blur|similar|duplicate/.test(s)?Object.entries(c.photos).slice(0,4).map(([k,v])=>`${k}: ${v.length}`).join(', '):
      'I can answer about storage, what to clean first, screenshots, blurry, similar and duplicate photos.'
    setChat(o=>[...o,{me:true,t},{me:false,t:a}]);setQ('')}
  const group=(tab==='Videos'?c.videos:c.photos) as Record<string,Item[]>,name=group[cat]?cat:Object.keys(group)[0],list=group[name]
  return <main>
    <h1>{tab==='Home'?'LumiClean':tab}</h1>
    {tab==='Home'&&<><p>A little more space for what matters.</p>
      <section className="card"><small>Media added</small><strong>{size(total(items))}</strong>
        <div className="bar"><i style={{width:`${items.length?total(photos)/total(items)*100:0}%`}}/></div>
        <p>{photos.length} photos, {videos.length} videos</p><p>Exact duplicates could save {size(total(extra))}</p></section>
      {picker}<p><small>Choose photos and videos to check. Everything stays on this device.</small></p></>}
    {(tab==='Photos'||tab==='Videos')&&(!items.length?<section className="card"><p>Nothing scanned yet.</p>{picker}</section>:<>
      <nav className="chips">{Object.entries(group).map(([k,v])=><button key={k} className={k===name?'on':''} onClick={()=>{setCat(k);setLimit(60)}}>{k} {v.length}</button>)}</nav>
      <button className="btn" style={{width:'100%'}} onClick={()=>{const ids=list.map(i=>i.id);setSel(o=>ids.every(id=>o.includes(id))?o.filter(id=>!ids.includes(id)):[...new Set([...o,...ids])])}}>
        {list.length>0&&list.every(i=>sel.includes(i.id))?'Deselect all':`Select all (${list.length})`}</button>
      <p>{list.filter(i=>sel.includes(i.id)).length} of {list.length} selected, {size(total(list))} here</p>
      <div className="grid">{list.slice(0,limit).map(i=><figure key={i.id} className={sel.includes(i.id)?'on':''}>
        {i.thumb?<img src={i.thumb} alt={i.file.name} onClick={()=>setView(i)}/>:<button className="blank" onClick={()=>setView(i)}>{i.video?'Play video':'Open'}</button>}
        <label><input type="checkbox" checked={sel.includes(i.id)} onChange={()=>setSel(o=>o.includes(i.id)?o.filter(x=>x!==i.id):[...o,i.id])}/>{size(i.file.size)}</label>
        {i.video&&<small>{Math.round(i.dur??0)}s, {i.w}×{i.h}</small>}</figure>)}</div>
      {list.length>limit&&<button onClick={()=>setLimit(limit+60)}>Show more</button>}
      {!!chosen.length&&<details className="card"><summary>Review {chosen.length} selected ({size(total(chosen))})</summary>
        <p>A web app can’t delete from your iPhone library. Find these in Photos and delete them there.</p>
        {chosen.map(i=><p key={i.id}><button onClick={()=>setView(i)}>{i.file.name}</button> {new Date(i.file.lastModified).toLocaleDateString()}</p>)}</details>}</>)}
    {tab==='Lumi AI'&&<>{chat.map((m,i)=><p key={i} className={m.me?'msg me':'msg'}>{m.t}</p>)}
      <nav className="chips">{['What is using my storage?','What should I clean first?'].map(t=><button key={t} onClick={()=>ask(t)}>{t}</button>)}</nav>
      <input className="ask" value={q} placeholder="Ask Lumi, then press return" onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==='Enter'&&ask(q)}/></>}
    {tab==='Settings'&&<section className="card"><p>Privacy: files are read on this device and never uploaded. Lumi’s answers are simple on-device rules, not a cloud AI.</p>
      <p>Scan results clear when you close the app.</p><button onClick={()=>{items.forEach(i=>{URL.revokeObjectURL(i.url);if(i.thumb)URL.revokeObjectURL(i.thumb)});setItems([]);setSel([])}}>Clear scan results</button>
      <p>Version 0.1.0</p><p>Designed & Developed by Alli Farhan</p></section>}
    {view&&<div className="modal" onClick={()=>setView(undefined)}>{view.video?<video src={view.url} controls playsInline/>:<img src={view.url} alt={view.file.name}/>}<button>Close</button></div>}
    <footer>{tabs.map(([n,I])=><button key={n} className={tab===n?'on':''} onClick={()=>{setTab(n);setCat('')}}><I size={22}/>{n}</button>)}</footer>
  </main>}
createRoot(document.getElementById('root')!).render(<App/>)
if(import.meta.env.PROD)navigator.serviceWorker?.register('/sw.js')
