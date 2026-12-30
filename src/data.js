// Everything about the property that is likely to change lives here.
export const PROJECT = {
  name: 'Vijaya Enclave', developer: 'Urmila Homes', full: 'Urmila Homes Vijaya Enclave Apartment',
  address: 'Khabra Road, Gannipur / Khabra, Muzaffarpur, Bihar 842001', plusCode: '493G+C46',
  map: 'https://maps.app.goo.gl/5be1oV9bQg1K1Tij7',
  rera: 'BRERAP00351-2/675/R-607/2019', // as printed on the 99acres listing; confirm on rera.bihar.gov.in
  phone: '', // e.g. '+91 98765 43210'. Call and WhatsApp buttons appear once this is filled in.
}

// Homes on public sale. Add one entry per real flat.
export const LISTINGS = [{
  title: '2 BHK with study and servant room', price: '₹4 crore', note: 'plus government charges and tax, negotiable',
  facts: [['Carpet area', '2,160 sq ft (3 kottah)'], ['Bathroom', '1'], ['Balcony', '1'], ['Floor', '2nd, listed as 2 of 2'], ['Flooring', 'Granite'], ['Power backup', 'Full'], ['Parking', '2 covered, 2 open'], ['Ownership', 'Freehold']],
  source: '99acres, posted 16 June 2026',
  url: 'https://www.99acres.com/2-bhk-bedroom-apartment-flat-for-sale-in-urmila-vijay-enclave-khabra-muzaffarpur-2160-sqft-spid-R91959314',
}]

export const LEVELS = [
  { f: 6, name: 'Roof', text: 'Open terrace with planted edges in the brochure drawing.' },
  ...[5, 4, 3, 2, 1].map(f => ({ f, name: `Floor ${f}`, text: `${['', 'First', 'Second', 'Third', 'Fourth', 'Fifth'][f]} level of homes above the parking. Ask for the sanctioned plan of this floor before choosing a flat.` })),
  { f: 0, name: 'Parking', text: '17 covered spaces under the building and 13 open ones, as listed in the RERA filing. Bay positions here are illustrative.' },
]
