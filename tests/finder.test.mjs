// Run with npm test. Use an existing Playwright Core installation and Chrome.
// PLAYWRIGHT_CORE_PATH can point to an external playwright-core/index.mjs.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createServer, preview} from 'vite'
const external=process.env.PLAYWRIGHT_CORE_PATH
const {chromium}=await import(external ? pathToFileURL(external).href : 'playwright-core')
import {educationListing} from '../src/education.ts'
const edu=JSON.parse(fs.readFileSync('public/education.json','utf8')).map(educationListing)
const original=JSON.parse(fs.readFileSync('public/directory.json','utf8'))
const data=original.concat(edu)
const ajmer=data.filter(x=>x.city==='Ajmer')
const key='jaipur-restaurants'
let server,browser,origin
const errors=[]
before(async()=>{
  const local={host:'127.0.0.1',port:0,open:false}
  if(process.env.TEST_PREVIEW==='1'){
    server=await preview({preview:local,logLevel:'error'})
  }else{
    server=await createServer({server:local,logLevel:'error'})
    await server.listen()
  }
  origin='http://127.0.0.1:'+server.httpServer.address().port
  browser=await chromium.launch({channel:'chrome'})
})
after(async()=>{
  await browser?.close()
  if(server?.close)await server.close()
  else server?.httpServer.close()
  assert.deepEqual(errors,[])
})
async function page(t,init,options={},response){
  const p=await browser.newPage({reducedMotion:'reduce',...options})
  t.after(()=>p.close())
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(6000)
  if(init)await p.addInitScript(init)
  if(response)await p.route('**/education.json',r=>r.fulfill({json:[]}))
  if(response)await p.route('**/directory.json',route=>route.fulfill(response))
  await p.goto(origin)
  if(!response)await p.locator('article .map').first().waitFor({state:'attached'})
  return p
}
const field=(p,label)=>p.getByLabel(label,{exact:true})
const count=p=>p.locator('aside b span').first()
const maps=p=>p.locator('article .map')
async function verify(p,expected){
  assert.equal(await count(p).innerText(),expected.length.toLocaleString('en-IN'))
  assert.equal(await p.locator('aside button').isDisabled(),expected.length===0)
  assert.deepEqual(await maps(p).evaluateAll(els=>els.map(a=>a.getAttribute('href'))),expected.slice(0,30).map(x=>x.maps))
  assert.equal(await p.locator('.more').count(),Number(expected.length>30))
}
async function download(p){
  const [file]=await Promise.all([p.waitForEvent('download'),p.locator('aside button').click()])
  const text=fs.readFileSync(await file.path(),'utf8')
  assert.equal(text[0],'\uFEFF')
  // CSV fields may contain quotes, line breaks and commas.
  const rows=[]
  let row=[]
  for(const match of text.slice(1).matchAll(/"((?:[^"]|"")*)"(,|\r\n|$)/g)){
    row.push(match[1].replaceAll('""','"'))
    if(match[2]!==','){rows.push(row);row=[]}
  }
  return {name:file.suggestedFilename(),header:rows.shift(),rows}
}
async function checkExport(p,expected,name){
  const file=await download(p)
  assert.equal(file.name,name)
  assert.equal(file.rows.length,expected.length)
  const onlyGyms=expected.every(x=>x.category==='Gym'||x.code)
  assert.equal(file.header.length,onlyGyms?12:15)
  const safe=s=>/^\s*[=+@-]/.test(s)?"'"+s:s
  expected.forEach((x,i)=>{
    const fields=[x.name,x.category,x.area,x.address,x.city,x.maps,x.source,x.location,x.kind,x.basis]
    if(!onlyGyms)fields.push(x.category==='Gym'||x.code?'':x.seating?'Yes':'Unknown',x.swiggy,x.zomato)
    fields.push(x.provider||'',x.license||'')
    assert.deepEqual(file.rows[i],fields.map(safe))
  })
}
test('Ajmer totals, no intermediate counts even with motion, and 13 cafe profiles',async t=>{
  const p=await page(t,null,{reducedMotion:'no-preference'})
  await p.evaluate(()=>{
    const el=document.querySelector('aside b')
    window.counts=[]
    new MutationObserver(()=>window.counts.push(el.innerText)).observe(el,{subtree:true,childList:true,characterData:true})
  })
  await field(p,'City').selectOption('Ajmer')
  await p.waitForTimeout(500)
  assert.equal(ajmer.filter(x=>!x.code).length,677)
  assert.deepEqual(await p.evaluate(()=>[...new Set(window.counts)]),[ajmer.length.toLocaleString('en-IN')+' listings'])
  assert.deepEqual((await p.locator('.city-totals b').allTextContents()).slice(0,3),['452','202','23'])
  await field(p,'Category').selectOption('Cafe')
  await p.getByText('Cafe profiles',{exact:true}).click()
  const cafes=ajmer.filter(x=>x.basis==='Cafe profile'&&x.category==='Cafe')
  assert.equal(cafes.length,13)
  await verify(p,cafes)
  await checkExport(p,cafes,'Ajmer-cafes.csv')
  await field(p,'Search area').fill('railway-quarters')
  await field(p,'Search').fill('BReW French')
  const match=cafes.filter(x=>/french brew/i.test(x.name)&&/railway quarters/i.test(x.area))
  assert.equal(match.length,1)
  await verify(p,match)
  await checkExport(p,match,'Ajmer-cafes.csv')
  await p.locator('nav button').last().click()
  assert.match(await p.locator('article p').innerText(),/Bookmark/)
  assert.equal(await count(p).innerText(),'0')
})
const modes={
 'All listings':()=>true,
 'Official branches':x=>x.basis==='Official branch',
 'Restaurant profiles':x=>x.basis==='Restaurant profile',
 'Cafe profiles':x=>x.basis==='Cafe profile',
 'Gym profiles':x=>x.basis==='Gym profile',
 'Directory listings':x=>x.basis==='Directory listing',
 'Overture Places':x=>x.basis==='Overture Places',
 'Seating listed':x=>x.seating,
 'Maps business links':x=>x.location==='Business',
 'Pins only':x=>x.location==='Pin',
 'Swiggy matches':x=>x.swiggy,
 'Zomato links':x=>x.zomato,
 'Both platforms':x=>x.zomato&&x.swiggy,
 'UDISE+':x=>x.basis==='UDISE+',
 'AISHE':x=>x.basis==='AISHE',
 'Map searches':x=>x.location==='Search'
}
test('every available listing filter crossed with each category, statewide and Ajmer',async t=>{
  const p=await page(t)
  for(const city of ['All Rajasthan','Ajmer']){
    await field(p,'City').selectOption(city)
    for(const category of ['','Restaurant','Cafe','Gym']){
      await field(p,'Category').selectOption(category)
      const expected=(city==='Ajmer'?ajmer:data).filter(x=>!category||x.category===category)
      const buttons=p.locator('.sources button')
      const names=await buttons.allTextContents()
      assert.deepEqual(names,category==='Gym'?['All listings','Gym profiles','Overture Places','Pins only']:Object.keys(modes).slice(0,category?-3:undefined))
      for(const [i,name] of names.entries()){
        await buttons.nth(i).click()
        assert.equal(await buttons.nth(i).getAttribute('aria-pressed'),'true')
        await verify(p,expected.filter(modes[name]))
      }
    }
  }
})
test('full exports include unpaginated rows and gym schema',async t=>{
  const p=await page(t)
  for(const c of ['','Gym','Restaurant','Cafe']){
    await field(p,'Category').selectOption(c)
    await checkExport(p,data.filter(x=>!c||x.category===c),'Rajasthan-'+(c?c.toLowerCase()+'s':'businesses')+'.csv')
  }
})
test('search, PIN, partial area, multiple terms, clearing, no results and Maps URL',async t=>{
  const p=await page(t)
  const search=field(p,'Search'),area=field(p,'Search area')
  await field(p,'City').selectOption('Jaipur')
  await field(p,'Category').selectOption('Gym')
  const gyms=data.filter(x=>x.city==='Jaipur'&&x.category==='Gym')
  const local=gyms.filter(x=>/mansar/i.test(x.address+' '+x.area))
  assert.ok(local.length)
  await area.fill('nagar, MANSAR')
  await verify(p,local.filter(x=>/nagar/i.test(x.address+' '+x.area)))
  await area.fill('  MANSAR ')
  await verify(p,local)
  const pin=local.map(x=>x.address.match(/\b\d{6}\b/)?.[0]).find(Boolean)
  assert.ok(pin)
  await search.fill(pin)
  await verify(p,local.filter(x=>x.address.includes(pin)))
  await search.fill('  GyM  '+pin)
  await verify(p,local.filter(x=>x.address.includes(pin)))
  await area.fill('')
  await search.fill('no-such-business & #123')
  await verify(p,[])
  assert.match(await p.locator('article p').innerText(),/business.*PIN.*area.*city.*category/i)
  const link=new URL(await p.getByRole('link',{name:'Search Google Maps'}).getAttribute('href'))
  assert.equal(link.hostname,'www.google.com')
  assert.match(link.searchParams.get('query'),/no-such-business & #123.*Gym.*Jaipur/)
  await search.fill('')
  await verify(p,gyms)
  await field(p,'City').selectOption('Ajmer')
  await field(p,'Category').selectOption('')
  await search.fill(ajmer[0].name.toUpperCase())
  assert.equal(await maps(p).first().getAttribute('href'),ajmer[0].maps)
})
test('keyboard navigation, show more, save, reload, filter saved and unsave',async t=>{
  const p=await page(t)
  const search=field(p,'Search')
  await search.focus()
  for(const label of ['City','Category','Search area']){
    await p.keyboard.press('Tab')
    assert.equal(await field(p,label).evaluate(el=>el===document.activeElement),true)
  }
  await p.locator('.more').press('Enter')
  assert.equal(await maps(p).count(),60)
  assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('href')),data[30].maps)
  const save=p.locator('article button').nth(30)
  await save.press('Space')
  assert.equal(await save.getAttribute('aria-pressed'),'true')
  await p.reload()
  await maps(p).first().waitFor({state:'attached'})
  const saved=p.locator('nav button').last()
  assert.match(await saved.innerText(),/Saved \(1\)/)
  await saved.press('Enter')
  await verify(p,[data[30]])
  await checkExport(p,[data[30]],data[30].city+'-'+data[30].category.toLowerCase()+'s.csv')
  await search.fill('no-result-xx')
  await verify(p,[])
  await search.fill('')
  await p.locator('article button').first().press('Enter')
  await verify(p,[])
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),[])
  await p.locator('nav button').first().press('Enter')
  await verify(p,data)
})
test('malformed, stale and blocked bookmark storage do not break the app',async t=>{
  for(const raw of ['bad','null','{}','["unknown-map",null]']){
    const p=await page(t,()=>{})
    await p.evaluate(([k,v])=>localStorage.setItem(k,v),[key,raw])
    await p.reload()
    await maps(p).first().waitFor({state:'attached'})
    await p.locator('nav button').last().click()
    assert.match(await p.locator('article p').innerText(),/Bookmark/)
    await p.close()
  }
  const p=await page(t,()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}))
  await p.locator('article button').first().click()
  assert.match(await p.getByRole('status').innerText(),/temporary/)
  await p.locator('nav button').last().click()
  await verify(p,[data[0]])
})
test('data load failure, HTTP errors with JSON body and empty dataset',async t=>{
  for(const [status,json] of [[500,[data[0]]],[200,{error:true}],[200,[]]]){
    const p=await page(t,null,{}, {status,json})
    await p.getByText(status===200&&Array.isArray(json)?'Data is not available.':'Unable to load the directory. Please reload.').waitFor()
    assert.equal(await p.locator('aside button').isDisabled(),true)
  }
})
test('links, map IDs and pin coordinates across the dataset',()=>{
  assert.equal(new Set(data.map(x=>x.maps)).size,data.length)
  for(const r of data){
    const m=new URL(r.maps)
    assert.equal(m.origin,'https://www.google.com')
    assert.ok(['/maps','/maps/search/'].includes(m.pathname))
    if(r.location==='Pin'){
      const coords=m.searchParams.get('query').split(',').map(Number)
      assert.equal(coords.length,2)
      assert.ok(coords[0]>23&&coords[0]<30.3&&coords[1]>69.4&&coords[1]<78.4)
    }else if(r.location==='Search')assert.ok(decodeURIComponent(m.searchParams.get('query').replaceAll('%','%25')).includes(r.name))
    else assert.match(m.searchParams.get('query_place_id')||m.searchParams.get('cid'),/^(Ch[\w-]+|\d+)$/)
    assert.equal(new URL(r.source).protocol,'https:')
    if(r.swiggy)assert.equal(new URL(r.swiggy).origin,'https://www.swiggy.com')
    if(r.zomato)assert.equal(new URL(r.zomato).origin,'https://www.zomato.com')
  }
})
test('both platforms, quoted CSV, formula guard and map navigation without external requests',async t=>{
  const fixture={...data[0],name:'=SUM(1,2) "Test"',address:'first line,\nsecond line',swiggy:data.find(x=>x.swiggy).swiggy,zomato:data.find(x=>x.zomato).zomato}
  const p=await page(t,null,{}, {json:[fixture,data[1]]})
  await p.getByText('Both platforms',{exact:true}).click()
  await verify(p,[fixture])
  await checkExport(p,[fixture],fixture.city+'-restaurants.csv')
  const urls=await p.locator('article a').evaluateAll(links=>links.map(a=>[a.getAttribute('href'),a.target,a.rel]))
  assert.deepEqual(urls,[fixture.maps,fixture.source,fixture.maps,fixture.swiggy,fixture.zomato].map(u=>[u,'_blank','noreferrer']))
  await p.context().route('https://www.google.com/**',r=>r.fulfill({body:'Map test'}))
  const [tab]=await Promise.all([p.waitForEvent('popup'),maps(p).first().click()])
  assert.equal(tab.url(),fixture.maps)
  await tab.close()
})
test('mobile touch controls, all city totals and responsive layout',async t=>{
  const p=await page(t,null,{hasTouch:true,isMobile:true,viewport:{width:375,height:812}})
  await p.locator('nav button').last().tap()
  await verify(p,[])
  await p.locator('nav button').first().tap()
  const city=field(p,'City')
  const cities=[...new Set(data.map(x=>x.city))].sort()
  assert.deepEqual(await city.locator('option').allTextContents(),['All Rajasthan',...cities])
  for(const name of cities){
    await city.selectOption(name)
    const list=data.filter(x=>x.city===name)
    assert.equal(await count(p).innerText(),list.length.toLocaleString('en-IN'))
    assert.deepEqual(await p.locator('.city-totals b').allTextContents(),['Restaurant','Cafe','Gym','School','College','University'].map(c=>list.filter(x=>x.category===c).length.toLocaleString('en-IN')))
  }
  await city.selectOption('Ajmer')
  await field(p,'Category').selectOption('Cafe')
  await p.getByText('Cafe profiles',{exact:true}).tap()
  await verify(p,ajmer.filter(x=>x.basis==='Cafe profile'))
  for(const width of [320,375,390,430,768,1024,1440]){
    await p.setViewportSize({width,height:810})
    const github=p.getByRole('link',{name:'View source on GitHub'})
    assert.ok(await github.isVisible())
    assert.equal(await github.getAttribute('href'),'https://github.com/notkshitij/GullyPop')
    assert.equal(await github.getAttribute('target'),'_blank')
    assert.ok(await p.getByRole('link',{name:'Search Google Maps',exact:true}).isVisible())
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
  }
})

test('education counts, district, PIN, code, maps, saved schools and institution exports', async t=>{
  const p=await page(t)
  assert.equal(new Set(edu.map(x=>x.code)).size,111699)
  for(const [category,total,file] of [['School',106920,'schools'],['College',4683,'colleges'],['University',96,'universities']]){
    await field(p,'Category').selectOption(category)
    const group=edu.filter(x=>x.category===category)
    assert.equal(group.length,total)
    await verify(p,group)
    await checkExport(p,group,'Rajasthan-'+file+'.csv')
    for(const button of await p.locator('.sources button').all()){
      const label=await button.innerText()
      await button.click()
      await verify(p,group.filter(modes[label]))
    }
  }
  await field(p,'City').selectOption('Jaipur')
  await field(p,'Search').fill('poornima')
  const match=edu.filter(x=>x.code==='U-0752')
  await verify(p,match)
  assert.equal(await maps(p).first().innerText(),'Maps search ↗')
  await field(p,'Search').fill('303805')
  await field(p,'Category').selectOption('School')
  await field(p,'Search area').fill('Kheravadi')
  const school=edu.filter(x=>x.code==='08120614102')
  assert.ok((await maps(p).evaluateAll(as=>as.map(a=>a.href))).includes(school[0].maps))
  await field(p,'Search').fill(school[0].code)
  await verify(p,school)
  await p.locator('article button').first().click()
  await p.reload()
  await maps(p).first().waitFor()
  await p.locator('nav button').last().click()
  await verify(p,school)
})
