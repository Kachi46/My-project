// ============================================================
// VeriEstate SPA — vanilla JS router + API client
// ============================================================
const API = "/api";
let STATE = { user: null, route: window.location.pathname || "/" };

async function api(path, opts = {}) {
  const res = await fetch(API + path, {
    method: opts.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: "include"
  });
  let data = {};
  try { data = await res.json(); } catch(e) {}
  if (!res.ok) throw { status: res.status, ...data };
  return data;
}

function fmtPrice(n) {
  return "₦" + Number(n).toLocaleString("en-NG");
}

function navigate(path) {
  window.history.pushState({}, "", path);
  STATE.route = path;
  render();
}
window.onpopstate = () => { STATE.route = window.location.pathname; render(); };

function toast(msg) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

// ---------- bootstrap ----------
async function bootstrap() {
  try {
    STATE.user = await api("/auth/me");
  } catch (e) {
    STATE.user = null;
  }
  render();
}

async function logout() {
  await api("/auth/logout", { method: "POST" });
  STATE.user = null;
  navigate("/");
}

// ============================================================
// Layout shell
// ============================================================
function shell(content) {
  const u = STATE.user;
  const commonLinks = `
      <a href="/insights" data-link class="${STATE.route.startsWith('/insights')?'active':''}">Insights</a>
      <a href="/about" data-link class="${STATE.route==='/about'?'active':''}">About</a>
      <a href="/contact" data-link class="${STATE.route==='/contact'?'active':''}">Contact</a>`;
  let links = "";
  if (!u) {
    links = `
      ${commonLinks}
      <a href="/login" data-link>Log in</a>
      <a href="/register" data-link><button class="btn btn-primary btn-sm">Get started</button></a>`;
  } else if (u.role === "admin") {
    links = `
      ${commonLinks}
      <a href="/admin" data-link class="${STATE.route.startsWith('/admin')?'active':''}">Admin</a>
      <span class="mono" style="font-size:12px;color:var(--muted)">${u.full_name}</span>
      <button onclick="logout()">Log out</button>`;
  } else if (u.role === "owner") {
    links = `
      ${commonLinks}
      <a href="/dashboard/owner" data-link class="${STATE.route.startsWith('/dashboard/owner')?'active':''}">My listings</a>
      <a href="/dashboard/owner/new" data-link class="${STATE.route==='/dashboard/owner/new'?'active':''}">Upload property</a>
      <span class="mono" style="font-size:12px;color:var(--muted)">${u.full_name}</span>
      <button onclick="logout()">Log out</button>`;
  } else {
    links = `
      ${commonLinks}
      <a href="/map" data-link class="${STATE.route.startsWith('/map')?'active':''}">Browse map</a>
      <a href="/dashboard/seeker/requests" data-link class="${STATE.route.includes('requests')?'active':''}">My requests</a>
      <span class="mono" style="font-size:12px;color:var(--muted)">${u.full_name}</span>
      <button onclick="logout()">Log out</button>`;
  }

  return `
  <div class="nav">
    <div class="nav-left">
      <a href="/" data-link class="logo"><span class="seal">VE</span> VeriEstate</a>
    </div>
    <div class="nav-links">${links}</div>
  </div>
  ${content}
  <div class="footer">
    <div class="footer-links">
      <a href="/about" data-link>About Us</a>
      <a href="/insights" data-link>Property Law Insights</a>
      <a href="/contact" data-link>Contact</a>
    </div>
    <div>VeriEstate &mdash; Verified listings, mediated by admins, built for Lagos &amp; beyond.</div>
  </div>
  `;
}

// ============================================================
// Pages
// ============================================================

function pageHome() {
  return `
  <div class="hero">
    <div>
      <div class="hero-eyebrow">Lagos &middot; Verified Marketplace</div>
      <h1>Every listing here<br>has been <span class="accent">checked</span>,<br>not just posted.</h1>
      <p>VeriEstate connects property seekers with owners through an admin-mediated verification process. No fake listings. No guesswork. Just verified properties and mediated inspections.</p>
      <div class="hero-cta">
        <a href="/map" data-link><button class="btn btn-primary">Browse verified properties</button></a>
        <a href="/register" data-link><button class="btn btn-outline">List your property</button></a>
      </div>
    </div>
    <div class="certificate">
      <div class="cert-header">
        <span class="cert-eyebrow">Certificate of Listing</span>
        <span class="cert-id">No. VE-2026-0114</span>
      </div>
      <img class="cert-photo" src="https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800" alt="">
      <div class="cert-title">3-Bedroom Flat, Lekki Phase 1</div>
      <div class="cert-meta">Lekki Phase 1, Lagos &middot; Apartment</div>
      <div class="cert-price">${fmtPrice(45000000)}</div>
      <div class="cert-perf">
        <span>Reviewed by Admin</span>
        <span>01 Jun 2026</span>
      </div>
      <div class="cert-stamp">
        <div class="check">&#10003;</div>
        <div class="word">Verified</div>
      </div>
    </div>
  </div>
  <div class="stats-strip" id="home-stats">
    <div class="stat-cell"><div class="num">—</div><div class="label">Verified listings</div></div>
    <div class="stat-cell"><div class="num">—</div><div class="label">Inspection requests mediated</div></div>
    <div class="stat-cell"><div class="num">—</div><div class="label">Registered users</div></div>
  </div>
  <div class="page">
    <h2>How it works</h2>
    <p class="page-sub">Three roles, one trusted process</p>
    <div class="process-row">
      <div class="process-cell">
        <div class="process-num">01 &mdash; Owner</div>
        <h3>Submit your listing</h3>
        <p>Upload photos, location, price and a legal proof document for admin review.</p>
      </div>
      <div class="process-cell">
        <div class="process-num">02 &mdash; Admin</div>
        <h3>Verification review</h3>
        <p>Our admins review proof of ownership and photo quality before anything goes live.</p>
      </div>
      <div class="process-cell">
        <div class="process-num">03 &mdash; Seeker</div>
        <h3>Browse &amp; request inspection</h3>
        <p>Only verified properties appear on the map. Request a mediated inspection in one click.</p>
      </div>
    </div>
  </div>
  `;
}

async function loadHomeStats() {
  try {
    const props = await api("/properties/approved");
    document.querySelectorAll("#home-stats .num")[0].textContent = props.results.length;
  } catch(e) {}
}

// ============================================================
// Insights — Property Law & Market Updates
// ============================================================
const INSIGHTS = [
  {
    id: "title-documents-lagos",
    tag: "Legal",
    date: "08 Jun 2026",
    title: "The Documents Every Property Buyer in Lagos Should Verify",
    excerpt: "Before you pay a kobo, here's what 'title' actually means in Lagos — and the documents that prove an owner can legally sell.",
    body: `
      <p>In Lagos, a property's "title" is the legal evidence that someone has the right to sell, lease, or develop a piece of land. The most common documents you'll encounter are the Certificate of Occupancy (C of O), Deed of Assignment, Governor's Consent, and Survey Plan.</p>
      <p>A <strong>Certificate of Occupancy</strong> is issued by the state government and is widely treated as the strongest evidence of title, though it is technically a grant of occupancy rights rather than absolute ownership (all land in Nigeria is vested in the state under the Land Use Act).</p>
      <p>A <strong>Deed of Assignment</strong> records the transfer of interest from a seller to a buyer. For this transfer to be valid against third parties, it typically requires the <strong>Governor's Consent</strong> under Section 22 of the Land Use Act &mdash; a step many informal transactions skip, creating future disputes.</p>
      <p>On VeriEstate, every listing's legal proof document is reviewed by an admin before the listing goes live. While this internal review adds a layer of trust, it does not replace independent legal due diligence such as a search at the Lands Registry. We strongly recommend engaging a qualified lawyer to conduct a title search before any payment changes hands.</p>
    `
  },
  {
    id: "governors-consent-explained",
    tag: "Legal",
    date: "29 May 2026",
    title: "Governor's Consent: Why It Matters and How Long It Takes",
    excerpt: "Many land disputes in Lagos trace back to one missing step: Governor's Consent. Here's what it is and why skipping it is risky.",
    body: `
      <p>Under the Land Use Act 1978, any alienation of land held under a statutory right of occupancy &mdash; by sale, mortgage, transfer, or sublease &mdash; requires the consent of the Governor of the state where the land is located. Without this consent, the transaction can be void.</p>
      <p>In practice, many buyers and sellers in Lagos complete a Deed of Assignment and exchange payment without applying for Governor's Consent, often because of the cost and processing time involved. This leaves the buyer's interest legally vulnerable: a previous owner (or their heirs) could later challenge the transaction.</p>
      <p>Processing times for consent vary, and the Lagos State government has periodically introduced electronic platforms aimed at making the process faster and more transparent. If you are buying property, ask the seller directly whether Governor's Consent has been obtained for their own acquisition &mdash; and budget time and fees for obtaining it for your own transaction.</p>
      <p><em>This article is for general information only and is not legal advice. Property law details and government processes change; always confirm current requirements with a licensed Nigerian property lawyer or the relevant Lands Bureau.</em></p>
    `
  },
  {
    id: "avoiding-fake-listings",
    tag: "Buyer Tips",
    date: "14 May 2026",
    title: "Five Red Flags of a Fake or Fraudulent Property Listing",
    excerpt: "Fake listings cost Nigerian property seekers real money every year. Here's what to watch for before you send an inspection fee.",
    body: `
      <p><strong>1. Pressure to pay before viewing.</strong> Genuine agents and owners on VeriEstate cannot request payment through the platform &mdash; all inspections are mediated, and you should never wire money to "secure" a viewing slot.</p>
      <p><strong>2. Prices significantly below market rate.</strong> If a 3-bedroom flat in a prime Lekki estate is listed at a fraction of comparable properties, treat it as a warning sign rather than a bargain.</p>
      <p><strong>3. No verifiable legal documents.</strong> Ask to see the Certificate of Occupancy or Deed of Assignment, and verify the names on the document match the person you're dealing with.</p>
      <p><strong>4. Reluctance to meet in person or show the property.</strong> Photos can be reused from other listings online. Always insist on a physical inspection before any commitment.</p>
      <p><strong>5. Urgency and secrecy.</strong> "Many people are interested, you must decide today" is a classic pressure tactic. A legitimate transaction can withstand a short delay for due diligence.</p>
      <p>On VeriEstate, every listing passes through an admin verification queue, and inspection requests are mediated rather than handled through direct, unsupervised contact &mdash; reducing (though never fully eliminating) these risks.</p>
    `
  },
  {
    id: "tenancy-rights-lagos",
    tag: "Tenants",
    date: "02 May 2026",
    title: "What Lagos Tenants Should Know About Rent and Eviction Rules",
    excerpt: "An overview of how Lagos tenancy law approaches rent payment, notice periods, and eviction &mdash; and where to get help if a dispute arises.",
    body: `
      <p>The Lagos State Tenancy Law governs the relationship between landlords and tenants within Lagos State (it does not apply uniformly across Nigeria &mdash; other states have their own tenancy laws or rely on general common law principles).</p>
      <p>Generally, a landlord seeking to recover possession of a property must serve the appropriate statutory notice before initiating court proceedings; the length of notice can depend on the type of tenancy (e.g. monthly, yearly) and the terms agreed. Self-help remedies &mdash; such as a landlord forcibly ejecting a tenant or removing their belongings without a court order &mdash; are generally unlawful, regardless of whether rent is owed.</p>
      <p>Disputes over rent, deposits, or repairs are typically handled by designated Rent Tribunals or Magistrate Courts in Lagos, depending on the nature and value of the claim.</p>
      <p>If you're a tenant facing a dispute, document all communications and payments in writing, and consider seeking advice from a lawyer or a recognised tenants' rights organisation. Laws and procedures can be updated, so always confirm the current position before relying on any summary like this one.</p>
    `
  },
  {
    id: "due-diligence-checklist",
    tag: "Buyer Tips",
    date: "20 Apr 2026",
    title: "A Practical Due-Diligence Checklist Before You Pay",
    excerpt: "A short, practical checklist to work through before committing funds to any property purchase in Nigeria.",
    body: `
      <p>1. <strong>Confirm the seller's identity</strong> matches the name on the title document, and ask for valid government-issued ID.</p>
      <p>2. <strong>Request copies of the title documents</strong> (Certificate of Occupancy, Deed of Assignment, Survey Plan) and, where possible, have a lawyer conduct a search at the relevant Lands Registry to confirm there are no competing claims, government acquisition notices, or encumbrances.</p>
      <p>3. <strong>Visit the property in person</strong> and, ideally, speak with neighbours or the local community/landlord association &mdash; they often know if a property is genuinely for sale or already occupied/disputed.</p>
      <p>4. <strong>Use an escrow arrangement or lawyer's client account</strong> for payments rather than paying an individual directly where possible, and get receipts for every payment.</p>
      <p>5. <strong>Budget for statutory fees</strong> such as Governor's Consent, stamp duty, and registration &mdash; these are often underestimated but are important for protecting your interest long-term.</p>
      <p>VeriEstate's admin verification step is designed to filter out obviously fraudulent listings before they reach seekers, but it is not a substitute for your own independent due diligence on any transaction you choose to pursue.</p>
    `
  }
];

function pageInsights() {
  return `
  <div class="page">
    <div class="hero-eyebrow">Property Law &amp; Market Updates</div>
    <h2>Insights</h2>
    <p class="page-sub">Plain-language explainers on Nigerian property law, buyer protection, and tenancy rights &mdash; updated regularly so you know what to check before you commit.</p>
    <div class="grid">
      ${INSIGHTS.map(post => `
        <div class="card">
          <div class="card-body">
            <span class="badge badge-pending">${post.tag}</span>
            <div class="card-title">${post.title}</div>
            <p style="font-size:13px;color:var(--muted);line-height:1.6">${post.excerpt}</p>
            <div class="card-foot">
              <span>${post.date}</span>
              <a href="/insights/${post.id}" data-link style="font-weight:700;color:var(--stamp)">Read &rarr;</a>
            </div>
          </div>
        </div>
      `).join("")}
    </div>
  </div>`;
}

function pageInsightDetail(id) {
  const post = INSIGHTS.find(p => p.id === id);
  if (!post) {
    return `<div class="page"><div class="empty-state"><div class="icon">&#10060;</div>Article not found.<br><a href="/insights" data-link><button class="btn btn-outline" style="margin-top:14px">Back to Insights</button></a></div></div>`;
  }
  return `
  <div class="page">
    <div style="max-width:720px;margin:0 auto">
      <a href="/insights" data-link class="muted-link" style="text-align:left;display:inline-block;margin-bottom:18px">&larr; Back to Insights</a>
      <span class="badge badge-pending" style="margin-bottom:10px">${post.tag}</span>
      <h2 style="margin-top:10px">${post.title}</h2>
      <p class="page-sub">${post.date}</p>
      <div style="line-height:1.8;font-size:15.5px">${post.body}</div>
      <div class="error-msg" style="margin-top:28px;border-color:var(--line-strong);background:var(--paper-deep);color:var(--muted)">
        This article is provided for general information only and does not constitute legal advice.
        Property laws and government procedures can change &mdash; always confirm current requirements
        with a licensed Nigerian property lawyer or the relevant government office.
      </div>
    </div>
  </div>`;
}

// ============================================================
// About Us
// ============================================================
function pageAbout() {
  return `
  <div class="page">
    <div class="hero-eyebrow">Our Story</div>
    <h2>About VeriEstate</h2>
    <p class="page-sub" style="max-width:680px">
      VeriEstate exists because too many property seekers in Lagos and beyond have been
      burned by fake listings, missing documents, and unsafe direct contacts. We built a
      platform where every listing is reviewed by a human admin before a seeker ever sees it.
    </p>
    <div class="process-row" style="margin-bottom:40px">
      <div class="process-cell">
        <div class="process-num">Our Mission</div>
        <h3>Trust, by design</h3>
        <p>We mediate every connection between owners and seekers so that verification &mdash; not luck &mdash; determines what gets seen.</p>
      </div>
      <div class="process-cell">
        <div class="process-num">Our Approach</div>
        <h3>Admin-reviewed, always</h3>
        <p>No listing goes live without a review of photos, location data, and a legal proof document submitted by the owner.</p>
      </div>
      <div class="process-cell">
        <div class="process-num">Our Focus</div>
        <h3>Lagos first, expanding</h3>
        <p>We started in Lagos to deeply understand local property law and market dynamics before expanding to other Nigerian cities.</p>
      </div>
    </div>

    <h2>How verification works</h2>
    <p class="page-sub">A quick look at the process behind every "Verified" stamp</p>
    <div class="grid">
      <div class="card"><div class="card-body">
        <span class="badge badge-pending">Step 1</span>
        <div class="card-title">Owner submits listing</div>
        <p style="font-size:13px;color:var(--muted)">Title, description, price, location, photos, and a legal proof document (e.g. Deed of Assignment or C of O).</p>
      </div></div>
      <div class="card"><div class="card-body">
        <span class="badge badge-new">Step 2</span>
        <div class="card-title">Admin reviews submission</div>
        <p style="font-size:13px;color:var(--muted)">Our team checks photo quality, location consistency, and the supplied documentation before approving or rejecting with notes.</p>
      </div></div>
      <div class="card"><div class="card-body">
        <span class="badge badge-approved">Step 3</span>
        <div class="card-title">Listing goes live</div>
        <p style="font-size:13px;color:var(--muted)">Only approved listings appear on the map for seekers. Inspection requests remain mediated by admins throughout.</p>
      </div></div>
    </div>

    <div class="error-msg" style="margin-top:32px;border-color:var(--line-strong);background:var(--paper-deep);color:var(--muted);max-width:760px">
      Admin verification reduces the risk of obviously fraudulent listings reaching seekers,
      but it is not a substitute for independent legal due diligence. See our
      <a href="/insights" data-link style="color:var(--stamp);font-weight:700">Insights</a> section for guidance on what to check before any transaction.
    </div>
  </div>`;
}

// ============================================================
// Contact
// ============================================================
function pageContact() {
  return `
  <div class="page">
    <div class="hero-eyebrow">Get in Touch</div>
    <h2>Contact us</h2>
    <p class="page-sub" style="max-width:680px">
      Questions about a listing, a verification decision, or how VeriEstate works?
      Send us a message and our team will get back to you. For urgent safety
      concerns about a specific inspection, please contact us directly rather
      than through the listing's owner.
    </p>
    <div class="detail-grid">
      <div>
        <div id="contact-feedback"></div>
        <form id="contact-form">
          <div class="field"><label>Full name</label><input type="text" name="name" required></div>
          <div class="field"><label>Email</label><input type="email" name="email" required></div>
          <div class="field"><label>Subject</label>
            <select name="subject">
              <option value="general">General enquiry</option>
              <option value="listing">Question about a listing</option>
              <option value="verification">Verification / approval issue</option>
              <option value="report">Report suspicious activity</option>
              <option value="partnership">Partnership / press</option>
            </select>
          </div>
          <div class="field"><label>Message</label><textarea name="message" rows="5" required placeholder="How can we help?"></textarea></div>
          <button class="btn btn-primary" type="submit">Send message</button>
        </form>
      </div>
      <div class="detail-side">
        <h3 style="margin-bottom:14px">Other ways to reach us</h3>
        <p style="font-size:14px;line-height:1.8;color:var(--muted)">
          <strong style="color:var(--ink)">Email</strong><br>support@veriestate.com<br><br>
          <strong style="color:var(--ink)">Phone</strong><br>+234 (0) 1 234 5678<br><br>
          <strong style="color:var(--ink)">Office</strong><br>Lekki Phase 1, Lagos, Nigeria<br><br>
          <strong style="color:var(--ink)">Hours</strong><br>Mon &ndash; Fri, 9:00 &ndash; 17:00 WAT
        </p>
        <div class="cert-perf" style="margin-top:18px">
          <span>Avg. response time</span>
          <span>&lt; 24 hours</span>
        </div>
      </div>
    </div>
  </div>`;
}

function submitContactForm(form) {
  const fd = new FormData(form);
  document.getElementById("contact-feedback").innerHTML =
    `<div class="success-msg">Thanks, ${fd.get("name")||'there'}! Your message about "${fd.get("subject")}" has been received. Our team will get back to you at ${fd.get("email")} within 24 hours.</div>`;
  form.reset();
}

function pageLogin(error) {
  return `
  <div class="page">
    <div class="auth-wrap">
      <h2>Log in</h2>
      <p class="page-sub">Welcome back to VeriEstate</p>
      ${error ? `<div class="error-msg">${error}</div>` : ""}
      <form id="login-form">
        <div class="field"><label>Email</label><input type="email" name="email" required value="seeker@veriestate.com"></div>
        <div class="field"><label>Password</label><input type="password" name="password" required value="seeker123"></div>
        <button class="btn btn-primary" style="width:100%" type="submit">Log in</button>
      </form>
      <div class="muted-link">No account? <a href="/register" data-link>Create one</a></div>
      <div class="muted-link" style="margin-top:8px">
        Demo: admin@veriestate.com / admin123 · owner@veriestate.com / owner123 · seeker@veriestate.com / seeker123
      </div>
    </div>
  </div>`;
}

function pageRegister(error) {
  return `
  <div class="page">
    <div class="auth-wrap">
      <h2>Create your account</h2>
      <p class="page-sub">Join as a seeker or property owner</p>
      ${error ? `<div class="error-msg">${error}</div>` : ""}
      <form id="register-form">
        <div class="field"><label>Full name</label><input type="text" name="full_name" required></div>
        <div class="field"><label>Email</label><input type="email" name="email" required></div>
        <div class="field"><label>Password</label><input type="password" name="password" required minlength="6"></div>
        <div class="field">
          <label>I am a...</label>
          <div class="role-toggle">
            <label><input type="radio" name="role" value="seeker" checked><span>Property seeker</span></label>
            <label><input type="radio" name="role" value="owner"><span>Property owner</span></label>
          </div>
        </div>
        <button class="btn btn-primary" style="width:100%" type="submit">Create account</button>
      </form>
      <div class="muted-link">Already have an account? <a href="/login" data-link>Log in</a></div>
    </div>
  </div>`;
}

// ---------- Map / discovery (seeker) ----------
let mapPropertiesCache = [];
let activePropId = null;

async function pageMap() {
  return `
  <div class="page">
    <h2>Browse verified properties</h2>
    <p class="page-sub">Only admin-approved listings appear here</p>
    <div class="filters">
      <input type="text" id="f-location" placeholder="Location (e.g. Lekki)">
      <select id="f-type">
        <option value="">All types</option>
        <option value="apartment">Apartment</option>
        <option value="studio">Studio</option>
        <option value="duplex">Duplex</option>
        <option value="bungalow">Bungalow</option>
        <option value="land">Land</option>
      </select>
      <input type="number" id="f-min" placeholder="Min price (₦)">
      <input type="number" id="f-max" placeholder="Max price (₦)">
      <button class="btn btn-primary btn-sm" onclick="loadMapProperties()">Filter</button>
    </div>
    <div class="map-view">
      <div class="map-canvas" id="map-canvas"><div class="grid-lines"></div></div>
      <div class="map-list" id="map-list"></div>
    </div>
  </div>`;
}

async function loadMapProperties() {
  const loc = document.getElementById("f-location")?.value;
  const type = document.getElementById("f-type")?.value;
  const min = document.getElementById("f-min")?.value;
  const max = document.getElementById("f-max")?.value;
  const params = new URLSearchParams();
  if (loc) params.set("location", loc);
  if (type) params.set("type", type);
  if (min) params.set("min_price", min);
  if (max) params.set("max_price", max);
  const data = await api("/properties/approved?" + params.toString());
  mapPropertiesCache = data.results;
  renderMap();
}

function renderMap() {
  const canvas = document.getElementById("map-canvas");
  const list = document.getElementById("map-list");
  if (!canvas || !list) return;

  // normalize lat/lng to canvas positions (Lagos bounding box approx)
  const lats = mapPropertiesCache.map(p => p.latitude).filter(Boolean);
  const lngs = mapPropertiesCache.map(p => p.longitude).filter(Boolean);
  const minLat = Math.min(...lats, 6.40), maxLat = Math.max(...lats, 6.55);
  const minLng = Math.min(...lngs, 3.30), maxLng = Math.max(...lngs, 3.65);

  let pins = `<div class="grid-lines"></div>`;
  mapPropertiesCache.forEach((p, i) => {
    if (p.latitude == null) return;
    const x = ((p.longitude - minLng) / (maxLng - minLng || 1)) * 85 + 5;
    const y = (1 - (p.latitude - minLat) / (maxLat - minLat || 1)) * 85 + 5;
    pins += `<div class="map-pin ${activePropId===p.id?'active':''}" style="left:${x}%;top:${y}%" onclick="selectMapProp(${p.id})" title="${p.title}"><span>${i+1}</span></div>`;
  });
  canvas.innerHTML = pins;

  if (mapPropertiesCache.length === 0) {
    list.innerHTML = `<div class="empty-state"><div class="icon">&#127968;</div>No properties match your filters.<br>Try widening your search.</div>`;
    return;
  }

  list.innerHTML = mapPropertiesCache.map((p, i) => `
    <div class="map-list-item ${activePropId===p.id?'active':''}" onclick="navigate('/properties/${p.id}')">
      <img src="${(p.photos && p.photos[0]) || ''}" onerror="this.style.background='var(--line)'">
      <div>
        <span class="badge badge-approved" style="margin-bottom:4px">#${i+1} Verified</span>
        <div class="card-title" style="font-size:14px">${p.title}</div>
        <div class="card-price" style="font-size:14px">${fmtPrice(p.price)}</div>
        <div class="card-loc">${p.address || ''}</div>
      </div>
    </div>
  `).join("");
}

function selectMapProp(id) {
  activePropId = id;
  renderMap();
}

// ---------- Property detail ----------
async function pagePropertyDetail(id) {
  let prop;
  try {
    prop = await api(`/properties/${id}`);
  } catch (e) {
    return `<div class="page"><div class="empty-state"><div class="icon">&#10060;</div>Property not found.</div></div>`;
  }

  const photo = (prop.photos && prop.photos[0]) || '';
  const u = STATE.user;
  let actionPanel = "";

  if (!u) {
    actionPanel = `<p class="page-sub">Log in as a seeker to request an inspection.</p>
      <a href="/login" data-link><button class="btn btn-primary" style="width:100%">Log in to request inspection</button></a>`;
  } else if (u.role === "seeker") {
    actionPanel = `
      <div class="field"><label>Note for the admin (optional)</label>
        <textarea id="req-note" rows="3" placeholder="e.g. I'm available weekday afternoons"></textarea></div>
      <button class="btn btn-green" style="width:100%" onclick="requestInspection(${prop.id})">Request inspection</button>
      <p class="muted-link">An admin will review and assign your inspection.</p>`;
  } else {
    actionPanel = `<p class="page-sub">Only seekers can request inspections.</p>`;
  }

  return `
  <div class="page">
    <div class="detail-grid">
      <div>
        <div class="card-img-wrap" style="margin-bottom:18px">
          <img class="detail-img" style="margin-bottom:0" src="${photo}" onerror="this.style.background='var(--paper-deep)'">
          <div class="card-stamp" style="width:72px;height:72px"><div class="check" style="font-size:20px">&#10003;</div><div class="word" style="font-size:8px">Verified</div></div>
        </div>
        <h2>${prop.title}</h2>
        <div class="card-price" style="font-size:26px;margin:10px 0">${fmtPrice(prop.price)}</div>
        <div class="card-loc" style="margin-bottom:18px">&#128205; ${prop.address || 'Location not specified'}</div>
        <p style="line-height:1.7;color:var(--ink)">${prop.description || 'No description provided.'}</p>
        <p class="muted-link" style="margin-top:18px;text-align:left">Listed by ${prop.owner_name} &middot; Type: ${prop.property_type}</p>
      </div>
      <div class="detail-side">
        <h3 style="margin-bottom:12px">Request a mediated inspection</h3>
        ${actionPanel}
      </div>
    </div>
  </div>`;
}

async function requestInspection(propertyId) {
  const notes = document.getElementById("req-note")?.value || "";
  try {
    await api("/requests", { method: "POST", body: { property_id: propertyId, notes } });
    toast("Inspection request sent! An admin will review it.");
    navigate("/dashboard/seeker/requests");
  } catch (e) {
    toast(e.detail || "Could not create request");
  }
}

// ---------- Owner: My Listings ----------
async function pageOwnerListings() {
  const data = await api("/properties");
  const props = data.results;
  const statusCounts = { pending:0, approved:0, rejected:0, sold:0 };
  props.forEach(p => statusCounts[p.status] = (statusCounts[p.status]||0)+1);

  return `
  <div class="dash-layout">
    ${ownerSidebar('listings')}
    <div class="dash-main">
      <h2>My listings</h2>
      <p class="page-sub">Track the status of your submitted properties</p>
      <div class="stat-cards">
        <div class="stat-card"><div class="num">${statusCounts.pending}</div><div class="label">Pending review</div></div>
        <div class="stat-card"><div class="num">${statusCounts.approved}</div><div class="label">Approved &amp; live</div></div>
        <div class="stat-card"><div class="num">${statusCounts.rejected}</div><div class="label">Needs changes</div></div>
        <div class="stat-card"><div class="num">${statusCounts.sold}</div><div class="label">Sold</div></div>
      </div>
      ${props.length === 0 ? `
        <div class="empty-state"><div class="icon">&#127970;</div>No listings yet.<br><a href="/dashboard/owner/new" data-link><button class="btn btn-primary" style="margin-top:14px">Upload your first property</button></a></div>
      ` : `
      <div class="grid">
        ${props.map(p => `
          <div class="card">
            <div class="card-img-wrap">
              <img class="card-img" src="${(p.photos&&p.photos[0])||''}" onerror="this.style.background='var(--paper-deep)'">
              ${p.status==='approved' ? `<div class="card-stamp"><div class="check">&#10003;</div><div class="word">Verified</div></div>` : ''}
            </div>
            <div class="card-body">
              <span class="badge badge-${p.status}">${p.status}</span>
              <div class="card-title">${p.title}</div>
              <div class="card-price">${fmtPrice(p.price)}</div>
              <div class="card-loc">${p.address||''}</div>
              ${p.status==='rejected' && p.admin_note ? `<div class="error-msg" style="margin:0">Admin note: ${p.admin_note}</div>` : ''}
              ${p.status==='approved' ? `<button class="btn btn-outline btn-sm" onclick="markSold(${p.id})">Mark as sold</button>` : ''}
              <div class="card-foot"><span>${p.property_type}</span><span>${p.created_at ? p.created_at.split(' ')[0] : ''}</span></div>
            </div>
          </div>
        `).join("")}
      </div>`}
    </div>
  </div>`;
}

async function markSold(id) {
  await api(`/properties/${id}/sold`, { method: "PATCH" });
  toast("Marked as sold");
  render();
}

function ownerSidebar(active) {
  return `
  <div class="sidebar">
    <div class="group-label">Owner</div>
    <a href="/dashboard/owner" data-link class="${active==='listings'?'active':''}">My listings</a>
    <a href="/dashboard/owner/new" data-link class="${active==='new'?'active':''}">Upload property</a>
    <a href="/dashboard/owner/requests" data-link class="${active==='requests'?'active':''}">Inspection requests</a>
  </div>`;
}

// ---------- Owner: Upload property ----------
let uploadedPhotos = [];

function pageOwnerUpload() {
  uploadedPhotos = [];
  return `
  <div class="dash-layout">
    ${ownerSidebar('new')}
    <div class="dash-main">
      <h2>Upload a property</h2>
      <p class="page-sub">Submitted listings go to the admin verification queue before going live.</p>
      <div id="upload-error"></div>
      <form id="upload-form" style="max-width:640px">
        <div class="field"><label>Title</label><input type="text" name="title" required placeholder="e.g. 3-Bedroom Flat in Lekki Phase 1"></div>
        <div class="field"><label>Description</label><textarea name="description" rows="4" placeholder="Describe the property, amenities, condition..."></textarea></div>
        <div class="flex gap-8">
          <div class="field" style="flex:1"><label>Price (₦)</label><input type="number" name="price" required placeholder="45000000"></div>
          <div class="field" style="flex:1"><label>Property type</label>
            <select name="property_type">
              <option value="apartment">Apartment</option>
              <option value="studio">Studio</option>
              <option value="duplex">Duplex</option>
              <option value="bungalow">Bungalow</option>
              <option value="land">Land</option>
            </select>
          </div>
        </div>
        <div class="field"><label>Address</label><input type="text" name="address" placeholder="e.g. Lekki Phase 1, Lagos"></div>
        <div class="flex gap-8">
          <div class="field" style="flex:1"><label>Latitude</label><input type="number" step="any" name="latitude" placeholder="6.4474"></div>
          <div class="field" style="flex:1"><label>Longitude</label><input type="number" step="any" name="longitude" placeholder="3.4734"></div>
        </div>
        <div class="field">
          <label>Photo URL(s) — comma separated</label>
          <input type="text" name="photo_url" placeholder="https://example.com/photo1.jpg, https://example.com/photo2.jpg">
          <p class="muted-link" style="text-align:left;margin-top:6px">In production, photos and legal proof documents are uploaded to S3/Cloudinary via the Django backend (max 10MB per file).</p>
        </div>
        <div class="field"><label>Legal proof document URL (optional)</label><input type="text" name="proof_url" placeholder="https://example.com/title-deed.pdf"></div>
        <button class="btn btn-primary" type="submit">Submit for verification</button>
      </form>
    </div>
  </div>`;
}

async function submitUpload(form) {
  const fd = new FormData(form);
  const photoUrls = (fd.get("photo_url") || "").split(",").map(s=>s.trim()).filter(Boolean);
  const body = {
    title: fd.get("title"),
    description: fd.get("description"),
    price: parseFloat(fd.get("price")),
    property_type: fd.get("property_type"),
    address: fd.get("address"),
    latitude: fd.get("latitude") ? parseFloat(fd.get("latitude")) : null,
    longitude: fd.get("longitude") ? parseFloat(fd.get("longitude")) : null,
    photos: photoUrls,
    proof_url: fd.get("proof_url")
  };
  try {
    await api("/properties", { method: "POST", body });
    toast("Listing submitted for verification!");
    navigate("/dashboard/owner");
  } catch (e) {
    document.getElementById("upload-error").innerHTML = `<div class="error-msg">${e.detail || "Could not submit listing"}</div>`;
  }
}

// ---------- Inspection requests (owner & seeker) ----------
async function pageRequests(forRole) {
  const data = await api("/requests");
  const reqs = data.results;
  const sidebar = forRole === 'owner' ? ownerSidebar('requests') : seekerSidebar('requests');

  return `
  <div class="dash-layout">
    ${sidebar}
    <div class="dash-main">
      <h2>Inspection requests</h2>
      <p class="page-sub">${forRole==='owner' ? 'Requests submitted for your properties' : 'Requests you have submitted'}</p>
      ${reqs.length === 0 ? `<div class="empty-state"><div class="icon">&#128197;</div>No inspection requests yet.</div>` : `
      <table>
        <tr><th>Property</th><th>${forRole==='owner'?'Seeker':'Owner'}</th><th>Status</th><th>Notes</th><th>Date</th>${forRole==='owner'?'<th>Action</th>':''}</tr>
        ${reqs.map(r => `
          <tr>
            <td>${r.property_title}</td>
            <td>${forRole==='owner'?r.seeker_name:r.owner_name}</td>
            <td><span class="badge badge-${r.status}">${r.status}</span></td>
            <td>${r.notes || '—'}</td>
            <td>${r.created_at}</td>
            ${forRole==='owner' ? `<td>
              ${r.status==='new' ? `<button class="btn btn-sm btn-green" onclick="updateRequestStatus(${r.id},'assigned')">Assign</button>` : ''}
              ${r.status==='assigned' ? `<button class="btn btn-sm btn-primary" onclick="updateRequestStatus(${r.id},'completed')">Mark complete</button>` : ''}
            </td>` : ''}
          </tr>
        `).join("")}
      </table>`}
    </div>
  </div>`;
}

async function updateRequestStatus(id, status) {
  await api(`/requests/${id}`, { method: "PATCH", body: { status } });
  toast("Request updated");
  render();
}

function seekerSidebar(active) {
  return `
  <div class="sidebar">
    <div class="group-label">Seeker</div>
    <a href="/map" data-link class="${active==='map'?'active':''}">Browse map</a>
    <a href="/dashboard/seeker/requests" data-link class="${active==='requests'?'active':''}">My requests</a>
  </div>`;
}

// ---------- Admin dashboard ----------
function adminSidebar(active) {
  return `
  <div class="sidebar">
    <div class="group-label">Admin</div>
    <a href="/admin" data-link class="${active==='overview'?'active':''}">Overview</a>
    <a href="/admin/approvals" data-link class="${active==='approvals'?'active':''}">Approval queue</a>
    <a href="/admin/requests" data-link class="${active==='requests'?'active':''}">Inspection requests</a>
    <a href="/admin/users" data-link class="${active==='users'?'active':''}">Users</a>
  </div>`;
}

async function pageAdminOverview() {
  const stats = await api("/admin/stats");
  const max = Math.max(...stats.by_status.map(s=>s.value), 1);
  return `
  <div class="dash-layout">
    ${adminSidebar('overview')}
    <div class="dash-main">
      <h2>Overview</h2>
      <p class="page-sub">Platform-wide statistics</p>
      <div class="stat-cards">
        <div class="stat-card"><div class="num">${stats.total_listings}</div><div class="label">Total listings</div></div>
        <div class="stat-card"><div class="num">${stats.pending}</div><div class="label">Pending approval</div></div>
        <div class="stat-card"><div class="num">${stats.approved}</div><div class="label">Approved</div></div>
        <div class="stat-card"><div class="num">${stats.sold}</div><div class="label">Sold</div></div>
        <div class="stat-card"><div class="num">${stats.requests_total}</div><div class="label">Inspection requests</div></div>
        <div class="stat-card"><div class="num">${stats.users_total}</div><div class="label">Registered users</div></div>
      </div>
      <h3 style="margin-bottom:12px">Listings by status</h3>
      <div style="display:flex;flex-direction:column;gap:10px;max-width:500px">
        ${stats.by_status.map(s => `
          <div>
            <div class="flex between" style="font-size:13px;margin-bottom:4px"><span>${s.name}</span><span class="mono">${s.value}</span></div>
            <div style="background:var(--line);border-radius:4px;height:8px;overflow:hidden">
              <div style="background:var(--blue);height:100%;width:${(s.value/max*100)}%"></div>
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  </div>`;
}

async function pageAdminApprovals() {
  const data = await api("/admin/approvals");
  const props = data.results;
  return `
  <div class="dash-layout">
    ${adminSidebar('approvals')}
    <div class="dash-main">
      <h2>Approval queue</h2>
      <p class="page-sub">${props.length} listing(s) awaiting review</p>
      ${props.length===0 ? `<div class="empty-state"><div class="icon">&#9989;</div>Queue is clear. Nothing pending review.</div>` :
      props.map(p => `
        <div class="approval-card">
          <img src="${(p.photos&&p.photos[0])||''}" onerror="this.style.background='var(--line)'">
          <div>
            <span class="badge badge-pending">Pending</span>
            <h3 style="margin:6px 0">${p.title}</h3>
            <div class="card-price">${fmtPrice(p.price)}</div>
            <div class="card-loc" style="margin:4px 0">${p.address||''} · ${p.property_type}</div>
            <p style="font-size:13px;color:var(--muted);margin-bottom:6px">${p.description||''}</p>
            <p class="mono" style="font-size:12px;color:var(--muted)">Owner: ${p.owner_name} (${p.owner_email})</p>
            ${p.proof_url ? `<p class="mono" style="font-size:12px;margin-top:4px"><a href="${p.proof_url}" target="_blank" style="color:var(--blue)">View legal proof document &rarr;</a></p>` : `<p class="mono" style="font-size:12px;color:var(--muted)">No legal proof document attached</p>`}
            <div class="approval-actions">
              <textarea id="note-${p.id}" rows="1" placeholder="Note (required for rejection)"></textarea>
              <button class="btn btn-green btn-sm" onclick="approveProperty(${p.id},'approve')">Approve</button>
              <button class="btn btn-danger btn-sm" onclick="approveProperty(${p.id},'reject')">Reject</button>
            </div>
          </div>
        </div>
      `).join("")}
    </div>
  </div>`;
}

async function approveProperty(id, action) {
  const note = document.getElementById(`note-${id}`)?.value || "";
  if (action === 'reject' && !note.trim()) {
    toast("Please add a note explaining the rejection");
    return;
  }
  await api(`/properties/${id}/${action}`, { method: "PATCH", body: { admin_note: note } });
  toast(action === 'approve' ? "Listing approved" : "Listing rejected");
  render();
}

async function pageAdminRequests() {
  const data = await api("/requests");
  const reqs = data.results;
  return `
  <div class="dash-layout">
    ${adminSidebar('requests')}
    <div class="dash-main">
      <h2>Inspection requests</h2>
      <p class="page-sub">All mediated inspection requests across the platform</p>
      ${reqs.length===0 ? `<div class="empty-state"><div class="icon">&#128197;</div>No inspection requests yet.</div>` : `
      <table>
        <tr><th>Property</th><th>Seeker</th><th>Owner</th><th>Status</th><th>Notes</th><th>Date</th><th>Action</th></tr>
        ${reqs.map(r => `
          <tr>
            <td>${r.property_title}</td>
            <td>${r.seeker_name}</td>
            <td>${r.owner_name}</td>
            <td><span class="badge badge-${r.status}">${r.status}</span></td>
            <td>${r.notes||'—'}</td>
            <td>${r.created_at}</td>
            <td>
              ${r.status==='new' ? `<button class="btn btn-sm btn-green" onclick="updateRequestStatus(${r.id},'assigned')">Assign</button>` : ''}
              ${r.status==='assigned' ? `<button class="btn btn-sm btn-primary" onclick="updateRequestStatus(${r.id},'completed')">Complete</button>` : ''}
              ${(r.status==='new'||r.status==='assigned') ? `<button class="btn btn-sm btn-outline" onclick="updateRequestStatus(${r.id},'cancelled')">Cancel</button>` : ''}
            </td>
          </tr>
        `).join("")}
      </table>`}
    </div>
  </div>`;
}

async function pageAdminUsers() {
  const data = await api("/admin/users");
  const users = data.results;
  return `
  <div class="dash-layout">
    ${adminSidebar('users')}
    <div class="dash-main">
      <h2>User management</h2>
      <p class="page-sub">${users.length} registered users</p>
      <table>
        <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr>
        ${users.map(u => `
          <tr>
            <td>${u.full_name}</td>
            <td>${u.email}</td>
            <td>
              <select onchange="changeUserRole(${u.id}, this.value)" ${u.role==='admin'?'disabled':''}>
                <option value="seeker" ${u.role==='seeker'?'selected':''}>Seeker</option>
                <option value="owner" ${u.role==='owner'?'selected':''}>Owner</option>
                <option value="admin" ${u.role==='admin'?'selected':''}>Admin</option>
              </select>
            </td>
            <td><span class="badge ${u.is_active?'badge-approved':'badge-rejected'}">${u.is_active?'active':'deactivated'}</span></td>
            <td>${u.date_joined}</td>
            <td>
              ${u.role!=='admin' ? `<button class="btn btn-sm btn-outline" onclick="toggleUserActive(${u.id}, ${u.is_active?0:1})">${u.is_active?'Deactivate':'Activate'}</button>` : ''}
            </td>
          </tr>
        `).join("")}
      </table>
    </div>
  </div>`;
}

async function changeUserRole(id, role) {
  await api(`/admin/users/${id}`, { method: "PATCH", body: { role } });
  toast("Role updated");
  render();
}
async function toggleUserActive(id, active) {
  await api(`/admin/users/${id}`, { method: "PATCH", body: { is_active: !!active } });
  toast("User updated");
  render();
}

// ============================================================
// Router
// ============================================================
async function render() {
  const route = STATE.route;
  const app = document.getElementById("app");
  app.innerHTML = shell(`<div class="page"><div class="empty-state">Loading...</div></div>`);

  // route guards
  const u = STATE.user;
  let content = "";

  try {
    if (route === "/") content = pageHome();
    else if (route === "/login") content = pageLogin();
    else if (route === "/register") content = pageRegister();
    else if (route === "/map") content = await pageMap();
    else if (route === "/about") content = pageAbout();
    else if (route === "/contact") content = pageContact();
    else if (route === "/insights") content = pageInsights();
    else if (route.startsWith("/insights/")) content = pageInsightDetail(route.split("/")[2]);
    else if (route.startsWith("/properties/")) content = await pagePropertyDetail(route.split("/")[2]);
    else if (route === "/dashboard/owner") {
      if (!u || u.role !== 'owner') return navigate('/login');
      content = await pageOwnerListings();
    }
    else if (route === "/dashboard/owner/new") {
      if (!u || u.role !== 'owner') return navigate('/login');
      content = pageOwnerUpload();
    }
    else if (route === "/dashboard/owner/requests") {
      if (!u || u.role !== 'owner') return navigate('/login');
      content = await pageRequests('owner');
    }
    else if (route === "/dashboard/seeker/requests") {
      if (!u || u.role !== 'seeker') return navigate('/login');
      content = await pageRequests('seeker');
    }
    else if (route === "/admin") {
      if (!u || u.role !== 'admin') return navigate('/login');
      content = await pageAdminOverview();
    }
    else if (route === "/admin/approvals") {
      if (!u || u.role !== 'admin') return navigate('/login');
      content = await pageAdminApprovals();
    }
    else if (route === "/admin/requests") {
      if (!u || u.role !== 'admin') return navigate('/login');
      content = await pageAdminRequests();
    }
    else if (route === "/admin/users") {
      if (!u || u.role !== 'admin') return navigate('/login');
      content = await pageAdminUsers();
    }
    else if (route === "/dashboard") {
      // role-based redirect
      if (!u) return navigate('/login');
      if (u.role === 'owner') return navigate('/dashboard/owner');
      if (u.role === 'seeker') return navigate('/dashboard/seeker/requests');
      if (u.role === 'admin') return navigate('/admin');
    }
    else content = `<div class="page"><div class="empty-state"><div class="icon">404</div>Page not found.</div></div>`;
  } catch (e) {
    if (e.status === 401) return navigate('/login');
    content = `<div class="page"><div class="empty-state"><div class="icon">&#9888;</div>Something went wrong: ${e.detail || 'Unknown error'}</div></div>`;
  }

  app.innerHTML = shell(content);
  attachHandlers();
  if (route === "/") loadHomeStats();
  if (route === "/map") loadMapProperties();
}

function attachHandlers() {
  // SPA links
  document.querySelectorAll("[data-link]").forEach(el => {
    el.addEventListener("click", e => {
      e.preventDefault();
      navigate(el.getAttribute("href"));
    });
  });

  // login form
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(loginForm);
      try {
        STATE.user = await api("/auth/login", { method: "POST", body: { email: fd.get("email"), password: fd.get("password") } });
        navigate("/dashboard");
      } catch (err) {
        document.getElementById("app").innerHTML = shell(pageLogin(err.detail || "Login failed"));
        attachHandlers();
      }
    });
  }

  // register form
  const regForm = document.getElementById("register-form");
  if (regForm) {
    regForm.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(regForm);
      try {
        STATE.user = await api("/auth/register", { method: "POST", body: {
          full_name: fd.get("full_name"), email: fd.get("email"),
          password: fd.get("password"), role: fd.get("role")
        }});
        navigate("/dashboard");
      } catch (err) {
        document.getElementById("app").innerHTML = shell(pageRegister(err.detail || "Registration failed"));
        attachHandlers();
      }
    });
  }

  // upload form
  const uploadForm = document.getElementById("upload-form");
  if (uploadForm) {
    uploadForm.addEventListener("submit", e => {
      e.preventDefault();
      submitUpload(uploadForm);
    });
  }

  // contact form
  const contactForm = document.getElementById("contact-form");
  if (contactForm) {
    contactForm.addEventListener("submit", e => {
      e.preventDefault();
      submitContactForm(contactForm);
    });
  }
}

bootstrap();
