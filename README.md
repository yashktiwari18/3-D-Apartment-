# 3-D-Apartment-

Urmila Homes Vijaya Enclave Apartment, Khabra Road, Muzaffarpur: a 3D website. Front end only, Vite + three.js.

    npm install
    npm run dev      # http://localhost:5173
    npm run build    # static files in dist/

| Change | Where |
| --- | --- |
| Phone, address, RERA number, homes on sale, floor notes | `src/data.js` |
| Page text | `index.html` |
| Colours, type, layout | `src/style.css` |
| Camera path, light, brochure / May 2026 finish | `src/world/world.js` |
| Building, plot, sample interior | `src/world/estate.js` |
| Neighbourhood and places | `src/world/city.js` |
| Mapped streets | `src/world/mapdata.js` |

## What is real and what is not

- Building look: project brochure photos on Google Maps. Structure and stilts: Street View, May 2026. Sizes are estimates, not surveyed.
- Streets, highway, railway, lake: OpenStreetMap (ODbL, keep the credit in the footer). Houses, trees and fields are filled in.
- Listing and RERA number: 99acres, 16 June 2026. Not confirmed on the RERA Bihar portal.
- The interior and parking bay positions are illustrative.
