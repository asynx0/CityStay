// Shared helpers for every page. The page only talks to our server (/api/...), never to the database.

// Make text safe to put inside HTML (listing names come from real data).
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function money(n) {
  return n == null ? '?' : '$' + Math.round(n).toLocaleString();
}

// Header with nav links and a live count of saved listings.
async function renderHeader(active) {
  const header = document.querySelector('header');
  header.innerHTML = `
    <div class="inner">
      <a class="brand" href="/"><img src="/logo.svg" alt=""><span>City<b>Stay</b></span></a>
      <nav>
        <a href="/" class="${active === 'search' ? 'active' : ''}">Search</a>
        <a href="/trips.html" class="${active === 'trips' ? 'active' : ''}">My trip <span class="count" id="tripCount">0</span></a>
        <a href="/insights.html" class="${active === 'insights' ? 'active' : ''}">Insights</a>
      </nav>
    </div>`;
  await refreshTripCount();
}

async function refreshTripCount() {
  try {
    const ids = await api('/api/trips/ids');
    document.getElementById('tripCount').textContent = ids.length;
    return ids;
  } catch { return []; }
}

// One listing card. extraHtml goes under the price (buttons, notes).
function cardHtml(l, extraHtml) {
  const badge = l.rating == null
    ? '<span class="badge new">New</span>'
    : `<span class="badge">&#9733; ${l.rating}/100</span>`;
  const where = [l.area, l.city].filter(Boolean).map(esc).join(', ');
  const tags = [l.room, l.guests ? l.guests + ' guests' : null].filter(Boolean)
    .map(t => `<span class="tag">${esc(t)}</span>`).join('');
  return `
    <article class="card" data-id="${esc(l.id)}">
      <div class="photo">
        <img src="${esc(l.photo)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        ${badge}
      </div>
      <div class="body">
        <h3><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)}</a></h3>
        <div class="where">${where}</div>
        <div class="tags">${tags}</div>
        <div class="meta">
          <div class="price">${money(l.price)} <small>/ night</small></div>
        </div>
        ${extraHtml || ''}
      </div>
    </article>`;
}
