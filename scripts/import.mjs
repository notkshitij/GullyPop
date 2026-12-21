import fs from 'node:fs'
const source=JSON.parse(fs.readFileSync(process.argv[2]||'public/directory.json','utf8'))
const unique=new Map()
for(const record of source){
 const {name,area,address,maps}=record
 const url=new URL(maps)
 const pin=url.searchParams.get('query')||''
 const coords=pin.split(',').map(Number)
 const validPin=record.location==='Pin'&&coords.length===2&&coords[0]>23&&coords[0]<30.3&&coords[1]>69.4&&coords[1]<78.4
 const id=url.searchParams.get('query_place_id')||url.searchParams.get('cid')
 if(url.origin!=='https://www.google.com'||!['/maps','/maps/search/'].includes(url.pathname)||(!validPin&&(!id||!(/^(Ch[\w-]+|\d+)$/.test(id)))))throw Error('Missing business ID: '+name)
 if(!address||!area||!name)throw Error('Review business: '+name)
 if(!record.city?.trim()||new URL(record.source).protocol!=='https:')throw Error('Missing city or source: '+name)
 if(unique.has(id||pin))throw Error('Duplicate Maps reference: '+name)
 if(!record.category?.trim())throw Error('Missing category')
 unique.set(id||pin,record)
}
if(!unique.size)throw Error('Empty import')
console.log(unique.size,'distinct Maps references')
if(process.argv[2])fs.writeFileSync('public/directory.json',JSON.stringify([...unique.values()]))
