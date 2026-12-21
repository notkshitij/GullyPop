type RecordFields = [string,string,string,string,string,string,string]

export function educationListing([code,name,city,locality,pin,coordinates,type]: RecordFields) {
  const category = code.startsWith('C-') ? 'College' : code.startsWith('U-') ? 'University' : 'School'
  const school = category === 'School'
  const basis = school ? 'UDISE+' : 'AISHE'
  const address = [locality, city+' district', 'Rajasthan', pin].filter(Boolean).join(', ')
  const query = coordinates || encodeURIComponent(name+', '+address)
  return {
    name, city, category, address, area: locality || city, code,
    kind: category+' · '+type+' · '+code, basis, provider:basis,
    source: school ? 'https://kys.udiseplus.gov.in/' : 'https://aishe.gov.in/',
    license: school ? 'ODbL 1.0 (David Christopher Nelson, UDISE+)' : 'MIT (Arpit Agarwala, AISHE)',
    location: coordinates ? 'Pin' : 'Search',
    // Keep institutions sharing one campus independently bookmarkable.
    maps: 'https://www.google.com/maps/search/?api=1&query='+query+'#'+code,
    swiggy:'', zomato:''
  }
}
