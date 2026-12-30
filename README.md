# 3-D-Apartment-

Peristyle: a 3D real estate site.

Front end only. Vite + three.js, no backend. Everything 3D is generated in code; there are no image or model files.

    npm install
    npm run dev      # http://localhost:5173
    npm run build    # static files in dist/

| Change | Where |
| --- | --- |
| Name, contacts, currency, homes, prices | `src/data.js` |
| Page text | `index.html` |
| Colours, type, layout | `src/style.css` |
| Camera path and light moods | `SHOTS`, `LIGHT` in `src/world/world.js` |
| Houses, courtyard, show apartment | `src/world/estate.js` |
| City and map places | `src/world/city.js` |

Backend hooks for later: `RESIDENCES` in `src/data.js` (listings), the `#form` submit handler in `src/main.js` (enquiries), and `store` in `src/main.js` (favourites, now in localStorage).
