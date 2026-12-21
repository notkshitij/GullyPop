// Run with npm test. Use an existing Playwright Core installation and Chrome.
// PLAYWRIGHT_CORE_PATH can point to an external playwright-core/index.mjs.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createServer, preview} from 'vite'
const external=process.env.PLAYWRIGHT_CORE_PATH
const {chromium}=await import(external ? pathToFileURL(external).href : 'playwright-core')
const data=JSON.parse(fs.readFileSync('public/directory.json','utf8'))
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
  const onlyGyms=expected.every(x=>x.category==='Gym')
  assert.equal(file.header.length,onlyGyms?12:15)
  const safe=s=>/^\s*[=+@-]/.test(s)?"'"+s:s
  expected.forEach((x,i)=>{
    const fields=[x.name,x.category,x.area,x.address,x.city,x.maps,x.source,x.location,x.kind,x.basis]
    if(!onlyGyms)fields.push(x.category==='Gym'?'':x.seating?'Yes':'Unknown',x.swiggy,x.zomato)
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
  assert.equal(ajmer.length,677)
  assert.deepEqual(await p.evaluate(()=>[...new Set(window.counts)]),['677 listings'])
  assert.deepEqual(await p.locator('.city-totals b').allTextContents(),['452','202','23'])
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
