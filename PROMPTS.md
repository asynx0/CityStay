# Prompt log

One line per request to the AI: date, the prompt, what it did. (The agent adds these; fix them if they are wrong.)


2026-12-16 | (Claude) "User: budget traveler planning a city trip. Feature 1: search + filter listings by city with a max price slider. Feature 2: a save to my trip list button on each listing, with a /trips page showing saved ones. DB challenge: an /insights page with a chart fed by a MongoDB aggregation pipeline (avg price per neighborhood, or a price histogram)." | Built server.js (search, trips, insights routes), public/index.html, trips.html, insights.html; trips saved in TEAM_trips with a unique index on listing_id; both charts come from aggregation pipelines with $toDouble on the Decimal128 price.
2026-12-16 | (Claude) "change the layout and colour to a soft blue (not light blue), add a simple house logo, and make the 'stays that fit your budget' layout prettier" | Restyled style.css in soft blue (#4a6fa5), added public/logo.svg (house logo + favicon) in the header, turned the tagline into a hero banner holding the search box, and redesigned listing cards (rating badge on photo, tag pills, shadows); no queries changed.
2026-12-16 | (Claude) "why is city and stay's gap so big lol can u move it so its 1 word" | Wrapped City+Stay in one span in the header so the logo's flex gap no longer splits the name.
