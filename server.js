// CityStay: Airbnb stays for a budget traveler planning a city trip.
// Browser (public/) -> this server (/api/...) -> MongoDB Atlas.
// The browser never talks to the database. Every query runs here.
require('dotenv').config();
const express = require('express');
const { MongoClient } = require('mongodb');

const app = express();
app.use(express.json());
app.use(express.static('public'));

const client = new MongoClient(process.env.MONGODB_URI);
const TEAM = process.env.TEAM || 'team00';
let listings, trips;

// price in sample_airbnb is a Decimal128. Turn it into a plain number for the page.
const num = d => (d == null ? null : Number(d.toString()));

// The fields a listing card needs. Used by search and by the trip list.
const CARD_FIELDS = {
  name: 1, listing_url: 1, 'images.picture_url': 1, price: 1,
  'review_scores.review_scores_rating': 1, 'address.market': 1,
  'address.suburb': 1, 'address.government_area': 1,
  room_type: 1, accommodates: 1
};
const card = l => ({
  id: l._id,
  name: l.name,
  url: l.listing_url,
  photo: l.images?.picture_url,
  price: num(l.price),
  rating: l.review_scores?.review_scores_rating ?? null,
  city: l.address?.market,
  area: l.address?.suburb || l.address?.government_area || '',
  room: l.room_type,
  guests: l.accommodates
});

// User text is escaped before it goes into a regex, so it is matched as plain text, never run as code.
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Wrap each route so a database error becomes a JSON error instead of crashing the server.
const route = fn => async (req, res) => {
  try { await fn(req, res); }
  catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
};

// ---------------------------------------------------------------------------
// Cities for the search box and the insights dropdown
// Query: distinct address.market values
// ---------------------------------------------------------------------------
app.get('/api/cities', route(async (req, res) => {
  const cities = (await listings.distinct('address.market')).filter(c => c).sort();
  res.json(cities);
}));

// ---------------------------------------------------------------------------
// Feature 1 (reads): search by city or neighborhood, with a max price per night
// Query: find({ $or: [market, suburb, government_area match], price: { $lte: maxPrice } })
//        sorted cheapest first
// ---------------------------------------------------------------------------
app.get('/api/search', route(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const maxPrice = Number(req.query.maxPrice);
  const filter = {};
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [
      { 'address.market': rx },
      { 'address.suburb': rx },
      { 'address.government_area': rx }
    ];
  }
  // The price filter runs inside MongoDB, not in the browser.
  if (Number.isFinite(maxPrice) && maxPrice > 0) filter.price = { $lte: maxPrice };

  const total = await listings.countDocuments(filter);
  const rows = await listings.find(filter, { projection: CARD_FIELDS })
    .sort({ price: 1, _id: 1 })
    .limit(30)
    .toArray();
  res.json({ total, filter: describeFilter(q, maxPrice), listings: rows.map(card) });
}));

// A readable copy of the filter, so the page can show what the database was asked.
function describeFilter(q, maxPrice) {
  const f = {};
  if (q) f.$or = [`address.market ~ "${q}"`, `address.suburb ~ "${q}"`, `address.government_area ~ "${q}"`];
  if (Number.isFinite(maxPrice) && maxPrice > 0) f.price = { $lte: maxPrice };
  return f;
}

// ---------------------------------------------------------------------------
// Feature 2 (saves data): my trip list, stored in <TEAM>_trips
// One document per saved listing: { listing_id, note, saved_at }
// A unique index on listing_id means the same listing can't be saved twice.
// ---------------------------------------------------------------------------
app.get('/api/trips', route(async (req, res) => {
  const saved = await trips.find().sort({ saved_at: -1 }).toArray();
  const ids = saved.map(s => s.listing_id);
  const rows = await listings.find({ _id: { $in: ids } }, { projection: CARD_FIELDS }).toArray();
  const byId = new Map(rows.map(r => [String(r._id), card(r)]));
  // Keep the newest-saved-first order, and attach the traveler's note.
  const out = saved
    .filter(s => byId.has(s.listing_id))
    .map(s => ({ ...byId.get(s.listing_id), note: s.note || '', saved_at: s.saved_at }));
  res.json(out);
}));

app.get('/api/trips/ids', route(async (req, res) => {
  const saved = await trips.find({}, { projection: { listing_id: 1 } }).toArray();
  res.json(saved.map(s => s.listing_id));
}));

app.post('/api/trips', route(async (req, res) => {
  const listing_id = String(req.body.listing_id || '');
  if (!listing_id) return res.status(400).json({ error: 'listing_id is required' });
  // Only save listings that really exist.
  const exists = await listings.countDocuments({ _id: listing_id }, { limit: 1 });
  if (!exists) return res.status(404).json({ error: 'No listing with that id' });
  // Upsert: insert if new, do nothing if it is already saved.
  const r = await trips.updateOne(
    { listing_id },
    { $setOnInsert: { listing_id, note: '', saved_at: new Date() } },
    { upsert: true }
  );
  res.json({ ok: true, alreadySaved: r.upsertedCount === 0 });
}));

app.patch('/api/trips/:id', route(async (req, res) => {
  const note = String(req.body.note ?? '').slice(0, 280);
  const r = await trips.updateOne({ listing_id: String(req.params.id) }, { $set: { note } });
  res.json({ ok: r.matchedCount === 1 });
}));

app.delete('/api/trips/:id', route(async (req, res) => {
  const r = await trips.deleteOne({ listing_id: String(req.params.id) });
  res.json({ ok: r.deletedCount === 1 });
}));

// ---------------------------------------------------------------------------
// Database challenge: the /insights dashboard.
// Both charts come from aggregation pipelines that MongoDB runs.
// The server only passes the results through. No averaging in JavaScript.
// ---------------------------------------------------------------------------

// Neighborhood name: suburb if it is filled in, otherwise government_area.
const NEIGHBORHOOD = {
  $cond: [
    { $gt: [{ $strLenCP: { $ifNull: ['$address.suburb', ''] } }, 0] },
    '$address.suburb',
    { $ifNull: ['$address.government_area', 'Unknown'] }
  ]
};

function neighborhoodPipeline(city) {
  return [
    // 1. Only listings in the chosen city that have a price
    { $match: { 'address.market': city, price: { $exists: true } } },
    // 2. Keep just the neighborhood and the price, converted from Decimal128 to a number
    { $project: { _id: 0, neighborhood: NEIGHBORHOOD, price: { $toDouble: '$price' } } },
    // 3. One group per neighborhood: average, cheapest, and how many listings
    { $group: {
        _id: '$neighborhood',
        avgPrice: { $avg: '$price' },
        minPrice: { $min: '$price' },
        listings: { $sum: 1 }
    } },
    // 4. Skip neighborhoods with too few listings for a fair average
    { $match: { listings: { $gte: 5 } } },
    // 5. Cheapest neighborhoods first, top 15
    { $sort: { avgPrice: 1 } },
    { $limit: 15 },
    { $project: { _id: 0, neighborhood: '$_id', avgPrice: { $round: ['$avgPrice', 0] }, minPrice: 1, listings: 1 } }
  ];
}

function histogramPipeline(city) {
  return [
    { $match: { 'address.market': city, price: { $exists: true } } },
    { $project: { _id: 0, price: { $toDouble: '$price' } } },
    // Put each listing in a price bucket and count them
    { $bucket: {
        groupBy: '$price',
        boundaries: [0, 50, 100, 150, 200, 300, 500, 1000],
        default: '1000+',
        output: { listings: { $sum: 1 } }
    } }
  ];
}

app.get('/api/insights', route(async (req, res) => {
  const city = String(req.query.city || '');
  if (!city) return res.status(400).json({ error: 'Pick a city' });
  const nPipe = neighborhoodPipeline(city);
  const hPipe = histogramPipeline(city);
  const [neighborhoods, histogram, total] = await Promise.all([
    listings.aggregate(nPipe).toArray(),
    listings.aggregate(hPipe).toArray(),
    listings.countDocuments({ 'address.market': city })
  ]);
  res.json({
    city, total,
    neighborhoods, histogram,
    pipelines: { neighborhoods: nPipe, histogram: hPipe }
  });
}));

// ---------------------------------------------------------------------------
(async () => {
  await client.connect();
  listings = client.db(process.env.MONGODB_DB || 'sample_airbnb').collection('listingsAndReviews');
  trips = client.db(process.env.APP_DB || 'info430_apps').collection(`${TEAM}_trips`);
  await trips.createIndex({ listing_id: 1 }, { unique: true });

  const port = process.env.PORT || 3000;
  const url = process.env.CODESPACE_NAME
    ? `https://${process.env.CODESPACE_NAME}-${port}.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`
    : `http://localhost:${port}`;
  app.listen(port, () => console.log(`CityStay is running. Open it here: ${url}`));
})().catch(err => {
  console.error('Could not start: ' + err.message);
  console.error('Run "npm run check" to test your .env settings.');
  process.exit(1);
});
