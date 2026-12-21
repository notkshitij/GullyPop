import {educationListing} from './education'
import {useMemo,useEffect,useState,useRef} from 'react'
import {School,GraduationCap,Landmark,Coffee,Dumbbell,Utensils,ArrowUpRight,Bookmark,Download,Building2,MapPin,Shapes,Search} from 'lucide-react'

type Business={code?:string,provider?:string,license?:string,city:string,seating?:boolean,basis:string,location:string,swiggy:string,zomato:string,kind:string,category:string,name:string,area:string,address:string,maps:string,source:string}
const education = ['School','College','University']
const food = (p:Business)=>['Restaurant','Cafe'].includes(p.category)
const plural = (c:string)=>c==='University'?'Universities':c+'s'
function download(rows:Business[]){
 const header=['Business','Category','Area','Address','City / District','Google Maps','Source','Map type','Source category','Inclusion basis','Seating listed on profile','Swiggy name and area match','Zomato guide link (unchecked)','Provider','License']
 const fields=(p:Business)=>[p.name,p.category,p.area,p.address,p.city,p.maps,p.source,p.location,p.kind,p.basis,!food(p)?'':p.seating?'Yes':'Unknown',p.swiggy,p.zomato,p.provider||'',p.license||'']
 const includeFood=rows.some(food)
 const line=(row:string[])=>{
   if(!includeFood)row.splice(10,3)
   return row.map(v=>'"'+v.replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')
 }
 const chunks:BlobPart[]=['\uFEFF',line(header)]
 for(let i=0;i<rows.length;i+=2000){
   chunks.push(new Blob([rows.slice(i,i+2000).map(p=>'\r\n'+line(fields(p))).join('')]))
 }
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(chunks,{type:'text/csv;charset=utf-8'}))
 a.download=(rows.every(p=>p.city===rows[0].city)?rows[0].city:'Rajasthan')+'-'+(rows.every(p=>p.category===rows[0].category)?plural(rows[0].category).toLowerCase():'businesses')+'.csv'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
const bookmarkKey = 'jaipur-restaurants'

function readBookmarks(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(bookmarkKey) ?? '[]')
    return Array.isArray(value) ? value.filter(id => typeof id === 'string') : []
  } catch {
    return []
  }
}

export default function App(){
 const [partial,setPartial]=useState(false)
 const [data,setData]=useState<Business[]>([])
 const [status,setStatus]=useState('Loading businesses…')
 useEffect(() => {
   const controller = new AbortController()
   const load = (path:string)=>fetch(path, {signal: controller.signal})
     .then(response => {
       if (!response.ok) throw new Error('Directory unavailable')
       return response.json()
     })
     const extra = load('/education.json').then(records=>records.map(educationListing)).catch(()=>null)
   Promise.all([load('/directory.json'),extra]).then(([rows,schools]) => {
       if (!Array.isArray(rows)) throw new Error('Invalid directory')
       if (!controller.signal.aborted) { setData(rows.concat(schools || [])); setPartial(!schools); setStatus('') }
     })
     .catch(() => {
       if (!controller.signal.aborted) setStatus('Unable to load the directory. Please reload.')
     })
   return () => controller.abort()
 }, [])
 const [saved,save]=useState(readBookmarks)
 const [storageError,setStorageError]=useState(false)
 const savedIds=useMemo(()=>new Set(saved),[saved])
 const savedCount=useMemo(()=>savedIds.size?data.filter(p=>savedIds.has(p.maps)).length:0,[data,savedIds])
 const [only,show]=useState(false)
 const [q,search]=useState('')
 const cities=useMemo(()=>['All Rajasthan', ...[...new Set(data.map(p=>p.city))].sort()],[data])
 const featured=['Jaipur','Jodhpur','Udaipur','Kota','Ajmer','Bikaner','Jaisalmer','Pushkar','Alwar','Sikar']
 const cityNames=[...featured.filter(c=>cities.includes(c)),...cities.slice(1).filter(c=>!featured.includes(c))]
 const [city,setCity]=useState('All Rajasthan')
 const scoped=useMemo(()=>city==='All Rajasthan'?data:data.filter(p=>p.city===city),[city,data])
 const available=!!status||scoped.length>0
 const [category,setCategory]=useState('')
 const categories=useMemo(()=>[...new Set(data.map(p=>p.category))].sort(),[data])
 const districts=useMemo(()=>new Set(data.filter(p=>p.code).map(p=>p.city)),[data])
 const isEducation=education.includes(category)
 const nonFood=isEducation||category==='Gym'
 const allowed = category==='Gym'?['All','Gym profile','Overture Places','Pin']:
   category==='School'?['All','UDISE+','Pin','Search']:isEducation?['All','AISHE','Search']:null
 const [mode,setMode]=useState('All')
 const [area,selectArea]=useState('')
 const [limit,more]=useState(30)
 const firstAdded = useRef<number | null>(null)
 const results = useRef<HTMLElement>(null)
 useEffect(() => {
   if (firstAdded.current !== null) {
     results.current?.querySelectorAll<HTMLAnchorElement>('div > a:first-child')[firstAdded.current]?.focus()
     firstAdded.current = null
   }
 }, [limit])
 function reset(){setMode("All");setCity('All Rajasthan');search('');setCategory('');selectArea('');more(30)}
 function toggle(id:string){
 const next=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id]
 save(next)
 try {
   localStorage.setItem(bookmarkKey,JSON.stringify(next))
   setStorageError(false)
 } catch {
   setStorageError(true)
 }
 }
 const totals=useMemo(()=>scoped.reduce<Record<string,number>>((counts,p)=>{counts[p.category]=(counts[p.category]||0)+1;return counts},{}),[scoped])
 const terms=q.trim().toLowerCase().split(/\s+/).filter(Boolean)
 const areaTerms=area.trim().toLowerCase().split(/[\s,.-]+/).filter(Boolean)
 const rows=!available?[]:scoped.filter(p=>(mode==='All'||(mode==='Seating'&&p.seating)||mode===p.location||mode===p.basis||(mode==='Swiggy'&&p.swiggy)||(mode==='Zomato'&&p.zomato)||(mode==='Both'&&p.swiggy&&p.zomato))&&(!category||p.category===category)&&(!only||savedIds.has(p.maps))&&areaTerms.every(t=>(p.area+' '+p.address).toLowerCase().includes(t))&&terms.every(t=>[p.name,p.address,p.area,p.city,p.category,p.code].join(' ').toLowerCase().includes(t)))
 const mapsSearch='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([q,category,area,city==='All Rajasthan'?'Rajasthan':city+', Rajasthan'].join(' ').trim())
 return <main>
 <div className="progress" aria-hidden="true"/>
 <nav><strong><img src="/finder.svg" alt=""/>Business Finder</strong>
 <button aria-pressed={!only} onClick={()=>{reset();show(false)}}><em>Explore</em></button>
 <button aria-pressed={only} onClick={()=>{reset();show(true)}}><em>Saved ({savedCount})</em></button>
 <a href={mapsSearch} target="_blank" rel="noreferrer" aria-label="Search Google Maps"><span>Search Google Maps</span> <ArrowUpRight/></a>
 <a className="github" href="https://github.com/notkshitij/GullyPop" target="_blank" rel="noreferrer" aria-label="View source on GitHub"><svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg></a>
</nav>
 <header>
 <div><i/> {city==='All Rajasthan'?city:'Rajasthan / '+city}</div>
 {!status&&<div className="city-scroll" aria-hidden="true">
 {[0,1].map(copy=><span key={copy} style={{animationDuration:cityNames.length*3.7+'s'}}>{cityNames.map(name=><em key={name}>{name}</em>)}</span>)}
 </div>}
 </header>
 <h1 aria-label="Business Finder">{Array.from('Business Finder.').map((c,i)=><span aria-hidden="true" key={i} style={{animationDelay:(120+i*32)+'ms'}}>{c===' '?'\u00a0':c}</span>)}</h1>
 {!status&&<ul className="city-totals" aria-label={'Business totals for '+city}>
 <li><Utensils/><b>{(totals.Restaurant||0).toLocaleString('en-IN')}</b> Restaurants</li>
 <li><Coffee/><b>{(totals.Cafe||0).toLocaleString('en-IN')}</b> Cafes</li>
 <li><Dumbbell/><b>{(totals.Gym||0).toLocaleString('en-IN')}</b> Gyms</li>
 <li><School/><b>{(totals.School||0).toLocaleString('en-IN')}</b> Schools</li>
 <li><GraduationCap/><b>{(totals.College||0).toLocaleString('en-IN')}</b> Colleges</li>
 <li><Landmark/><b>{(totals.University||0).toLocaleString('en-IN')}</b> Universities</li>
 </ul>}
 <section onChange={()=>more(30)}>
 <label><Search/><input type="search" aria-label="Search" placeholder="Name, PIN or institute code" value={q} onChange={e=>search(e.target.value)}/></label>
 <label><Building2/><select aria-label="City" value={city} onChange={e=>{setCity(e.target.value);search('');more(30);setMode("All");selectArea('')}}>{cities.filter(c=>!isEducation||c==='All Rajasthan'||districts.has(c)).map(c=><option key={c} value={c}>{isEducation&&c!=='All Rajasthan'?c+' district':c}</option>)}</select></label>
 <label><Shapes/><select aria-label="Category" value={category} onChange={e=>{if(education.includes(e.target.value)&&!districts.has(city))setCity('All Rajasthan');setCategory(e.target.value);selectArea('');setMode('All');more(30)}}><option value="">All categories</option>{categories.map(c=><option key={c} value={c}>{plural(c)} ({(totals[c]||0).toLocaleString('en-IN')})</option>)}</select></label>
 <label><Search/><input type="search" aria-label="Search area" placeholder="Search area" value={area} onChange={e=>selectArea(e.target.value)}/></label>
 </section>
 <aside><b aria-live="polite"><span>{status ? '—' : rows.length.toLocaleString('en-IN')}</span> {only?'saved':rows.length===1?'listing':'listings'}</b>
 <button disabled={!rows.length} onClick={()=>download(rows)}><Download/>Export CSV</button></aside>
 {storageError&&<p role="status">Bookmark changes are temporary. Browser storage is unavailable.</p>}
 {!available?<p role="status" className="unavailable">Data is not available.</p>:<>
 <div className="sources">
 {['All','Official branch','Restaurant profile','Cafe profile','Gym profile','Directory listing','Overture Places','Seating','Business','Pin','Swiggy','Zomato','Both','UDISE+','AISHE','Search'].map((v,i)=>(allowed?!allowed.includes(v):!!category&&['UDISE+','AISHE','Search'].includes(v))?null:<button key={v} style={{animationDelay:(450+i*55)+'ms'}} aria-pressed={mode===v} onClick={()=>{setMode(v);more(30)}}>{['All listings','Official branches','Restaurant profiles','Cafe profiles','Gym profiles','Directory listings','Overture Places','Seating listed','Maps business links','Pins only','Swiggy matches','Zomato links','Both platforms','UDISE+','AISHE','Map searches'][i]}</button>)}
 </div>
 <footer>{partial&&<strong role="status">Education data unavailable. Reload to retry. </strong>}Education listings use districts, businesses use cities. Search area for a village, block or locality. <a href="/education-credits.txt">UDISE+ and AISHE sources and licenses</a>. Partial coverage. City checks use <a href="https://www.geonames.org/">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Includes gyms, cafes, restaurants, dhabas and bhojanalayas. Map pins show source coordinates. <a href="https://indiarestros.com/">IndiaRestros listings</a> includes some names and locations from © OpenStreetMap contributors (ODbL 1.0). <a href="/places-licenses.txt">Overture Places credits and licenses</a>. Current operating status is unconfirmed. {!nonFood&&<>Swiggy matches use names and areas. Zomato links come from the <a href="https://poornima-food-guide.cottonsundae64.chatgpt.site/" target="_blank" rel="noreferrer">original guide</a>.</>} Confirm the branch before visiting.</footer>
 <article ref={results} key={[city,category,mode,only].join('|')}><div className="head"><span>Business</span><span>City / District</span><span>Address</span><span>{nonFood?'Google Maps':'Maps & platforms'}</span><span>Save</span></div>
 {rows.slice(0,limit).map(p=><div key={p.maps}>
 <a href={p.maps} target="_blank" rel="noreferrer">{p.name} <ArrowUpRight/><small>{p.category==='Gym'?'Gym':p.category==='Cafe'?(p.seating?'Cafe · Seating listed':'Cafe'):p.basis==='Official branch'?'Official branch listing':p.basis==='Restaurant profile'?(p.seating?'Restaurant · Seating listed':'Restaurant profile'):p.kind}</small></a>
 <span>{p.city}{p.code?' district':''}{p.area!==p.city&&<><br/>{p.area}</>}</span><span>{p.address}<a className="origin" href={p.source} target="_blank" rel="noreferrer">{p.provider?.startsWith('IndiaRestros')?'IndiaRestros':p.provider?p.provider:p.source.includes('dominos.co.in')?'Store locator':'Source'} ↗</a></span>
 <span><a className="map" href={p.maps} target="_blank" rel="noreferrer"><MapPin/> {p.location==='Pin'?'Map pin':p.location==='Search'?'Maps search':'Google Maps'} ↗</a>
 {p.swiggy&&<a className="platform" href={p.swiggy} target="_blank" rel="noreferrer">Swiggy ↗</a>}
 {p.zomato&&<a className="platform" href={p.zomato} target="_blank" rel="noreferrer">Zomato ↗</a>}</span>
 <button aria-label={'Save '+p.name} aria-pressed={savedIds.has(p.maps)} onClick={()=>toggle(p.maps)}><Bookmark/></button></div>)}
 {!rows.length&&<p>{status||(only&&!savedCount?'Bookmark a business in Explore to save it here.':'No matching listings. Try changing the business name or PIN code, area, city, category or listing filter.')}</p>}
 </article></>}
 {limit<rows.length&&<button className="more" onClick={event=>{if(event.detail===0)firstAdded.current=limit;more(limit+30)}}>Show more +</button>}
 </main>
}
