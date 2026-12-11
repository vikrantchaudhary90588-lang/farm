const DEFAULT_REGIONS = [
  { id: 1, name: 'Uttar Pradesh', keywords: 'uttar pradesh, lucknow, noida, greater noida, ghaziabad, kanpur, agra, varanasi, prayagraj, meerut, jewar', is_all_regions: false, is_active: true },
  { id: 2, name: 'Delhi', keywords: 'new delhi, south delhi, west delhi, north delhi, east delhi, central delhi, dwarka, saket, vasant kunj, chhatarpur, hauz khas', is_all_regions: false, is_active: true },
  { id: 3, name: 'NCR', keywords: 'ncr, noida, greater noida, gurugram, gurgaon, faridabad, ghaziabad, manesar, sohna', is_all_regions: false, is_active: true },
  { id: 4, name: 'Uttarakhand', keywords: 'uttarakhand, dehradun, rishikesh, haridwar, nainital, mussoorie, haldwani', is_all_regions: false, is_active: true },
  { id: 5, name: 'All Over India', keywords: '', is_all_regions: true, is_active: true }
];

const state = {
  route: window.location.pathname || '/',
  properties: [],
  regions: [...DEFAULT_REGIONS],
  settings: {
    whatsapp_number: '917535905819',
    call_number: '+917535905819',
    contact_email: 'contact@farmov.in',
    company_tagline: 'Where lands Meets Opportunity.',
    hero_headline_prefix: 'Where Lands Meets',
    hero_headline_highlight: 'Opportunity',
    hero_show_orbit_animation: 'true',
    categories_heading: 'Select a Property Category',
    categories_subtitle:
      'FARMOV connects serious property buyers, landowners, businesses, and developers. Click any category square to reveal listings, then click Get Info to flip for full specs and interactive 3D Plot Maps.',
    cat_commercial_title: 'Commercial Properties',
    cat_commercial_desc:
      'Grade-A corporate plazas, IT hubs, high-street retail & institutional commercial assets.',
    cat_residential_title: 'Residential Properties',
    cat_residential_desc:
      'Private foothill villas, luxury enclaves, builder floors & flagship residential plots.',
    cat_lands_title: 'Lands (Including Agricultural Land)',
    cat_lands_desc:
      'Contiguous expressway land banks, township parcels & fertile agricultural estates.',
    ai_card_heading: 'Need help picking the best property from our listings?',
    ai_card_sub:
      'Answer 5 quick questions on property category, region, size & connectivity and get instant AI-ranked matches.',
    jv_kicker: 'Strategic Collaborations',
    jv_heading: 'Joint Venture (JV) Opportunities',
    jv_subtitle:
      'FARMOV structures and facilitates high-trust Joint Venture mandates across Uttar Pradesh, Delhi, NCR, Uttarakhand, and pan-India growth corridors.',
    commission_heading: 'WE CHARGE 2%',
    commission_description:
      'FARMOV charges a 2% commission on the total property deal value upon successful completion of the transaction. Commission terms will be discussed and finalized directly with the concerned parties.',
    footer_about:
      'Connecting serious buyers, corporate investors, landowners, builders, and Joint Venture partners across Uttar Pradesh, Delhi, NCR, Uttarakhand & All Over India.',
    social_facebook: 'https://www.facebook.com',
    social_instagram: 'https://www.instagram.com',
    social_x: 'https://x.com',
    social_youtube: 'https://www.youtube.com'
  },
  activeCategory: 'All',
  selectedRegion: 'All Over India',
  selectedCity: 'All',
  searchQuery: '',
  photoIndices: {},
  quiz: {
    step: 0,
    answers: {
      intent: '',
      region: 'All Over India',
      scale: '',
      connectivity: '',
      timeline: ''
    },
    loading: false,
    results: null,
    compareIds: [],
    showCompareTable: false,
    resultFilter: 'all',
    error: ''
  }
};

const appRoot = document.getElementById('appRoot');
const introOverlay = document.getElementById('introOverlay');
const skipIntroBtn = document.getElementById('skipIntroBtn');
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const mobileDrawer = document.getElementById('mobileDrawer');
const mediaModal = document.getElementById('mediaModal');
const mediaModalTitle = document.getElementById('mediaModalTitle');
const mediaModalBody = document.getElementById('mediaModalBody');

document.getElementById('footerYear').textContent = String(new Date().getFullYear());

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeRoute(rawPath) {
  const path = rawPath.replace(/\/+$/, '') || '/';
  const valid = new Set([
    '/',
    '/find-property',
    '/sell-property',
    '/how-we-work',
    '/contact',
    '/ai-quiz',
    '/joint-venture',
    '/commission-policy'
  ]);
  return valid.has(path) ? path : '/';
}

function cleanWhatsappNumber() {
  return String(state.settings.whatsapp_number || '917535905819').replace(/[^0-9]/g, '');
}

function buildWhatsappUrl(message) {
  return `https://wa.me/${cleanWhatsappNumber()}?text=${encodeURIComponent(message)}`;
}

function buildPropertyWhatsappUrl(prop) {
  const msg =
    `Hello FARMOV, I am interested in your property listing. Please share more details about this property.\n\n` +
    `Property Name: ${prop.title}\n` +
    `Location: ${prop.location}\n` +
    `Category: ${prop.category}`;
  return buildWhatsappUrl(msg);
}

function syncContactLinks() {
  const generalMsg = 'Hello FARMOV, I would like to discuss a real estate requirement or opportunity.';
  const waUrl = buildWhatsappUrl(generalMsg);
  const displayNumber = state.settings.call_number || '+917535905819';
  const callClean = String(displayNumber).replace(/\s+/g, '');
  const email = state.settings.contact_email || 'contact@farmov.in';

  const mobileWa = document.getElementById('mobileWhatsappBtn');
  const footerCall = document.getElementById('footerCallLink');
  const footerEmail = document.getElementById('footerEmailLink');
  const footerTagline = document.getElementById('footerTagline');
  const footerAbout = document.getElementById('footerAbout');
  const footerServiceAreas = document.getElementById('footerServiceAreas');

  if (mobileWa) {
    mobileWa.href = waUrl;
    mobileWa.textContent = `WhatsApp: ${displayNumber}`;
  }
  if (footerCall) {
    footerCall.href = `tel:${callClean}`;
    footerCall.textContent = `Call Now: ${displayNumber}`;
  }
  if (footerEmail) {
    footerEmail.href = `mailto:${email}`;
    footerEmail.textContent = email;
  }
  if (footerTagline && state.settings.company_tagline) {
    footerTagline.textContent = state.settings.company_tagline;
  }
  if (footerAbout && state.settings.footer_about) {
    footerAbout.textContent = state.settings.footer_about;
  }
  if (footerServiceAreas && state.regions.length) {
    footerServiceAreas.textContent = `Service Areas: ${state.regions.map((r) => r.name).join(' • ')}`;
  }

  const socialMap = {
    socialFacebook: state.settings.social_facebook,
    socialInstagram: state.settings.social_instagram,
    socialX: state.settings.social_x,
    socialYoutube: state.settings.social_youtube
  };
  for (const [id, url] of Object.entries(socialMap)) {
    const el = document.getElementById(id);
    if (el && url) el.href = url;
  }
}

/* =========================================================
   3D INTRO SPLASH
   ========================================================= */
function hideIntro() {
  introOverlay.classList.add('is-hidden');
  sessionStorage.setItem('farmov_intro_seen', '1');
}

function initIntro() {
  if (sessionStorage.getItem('farmov_intro_seen') === '1') {
    introOverlay.classList.add('is-hidden');
  } else {
    setTimeout(hideIntro, 1650);
  }
  skipIntroBtn.addEventListener('click', hideIntro);
}

/* =========================================================
   STICKY HEADER & ROUTING
   ========================================================= */
window.addEventListener('scroll', () => {
  document.getElementById('siteHeader').classList.toggle('is-scrolled', window.scrollY > 16);
});

mobileMenuBtn.addEventListener('click', () => {
  const isOpen = mobileDrawer.classList.toggle('is-open');
  mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
});

function closeMobileDrawer() {
  mobileDrawer.classList.remove('is-open');
  mobileMenuBtn.setAttribute('aria-expanded', 'false');
}

function navigateTo(route, scrollAnchor = null) {
  const clean = normalizeRoute(route);
  state.route = clean;
  if (window.location.pathname !== clean) {
    window.history.pushState({ route: clean }, '', clean);
  }
  closeMobileDrawer();
  renderCurrentRoute();
  if (scrollAnchor) {
    setTimeout(() => {
      document.getElementById(scrollAnchor)?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

document.addEventListener('click', (e) => {
  const scrollTarget = e.target.closest('[data-scroll]');
  if (scrollTarget) {
    e.preventDefault();
    const id = scrollTarget.getAttribute('data-scroll');
    if (state.route !== '/') {
      navigateTo('/', id);
    } else {
      closeMobileDrawer();
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
    return;
  }

  const routeLink = e.target.closest('[data-route]');
  if (routeLink) {
    e.preventDefault();
    navigateTo(routeLink.getAttribute('data-route'));
  }
});

window.addEventListener('popstate', () => {
  state.route = normalizeRoute(window.location.pathname);
  renderCurrentRoute();
});

function updateActiveNavLinks() {
  document.querySelectorAll('[data-route]').forEach((el) => {
    const r = el.getAttribute('data-route');
    el.classList.toggle('is-active', r === state.route);
  });
}

/* =========================================================
   PROPERTY CARD RENDERING & INTERACTIONS
   ========================================================= */
function getAllRegionsLabel() {
  const allObj = state.regions.find((r) => r.is_all_regions);
  return allObj ? allObj.name : 'All Over India';
}

function matchesRegion(prop, regionName) {
  const regionObj = state.regions.find((r) => r.name === regionName);
  if (!regionName || !regionObj || regionObj.is_all_regions || regionName === 'All Over India') {
    return true;
  }
  const keywords = String(regionObj.keywords || '')
    .split(',')
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  if (keywords.length === 0) {
    const hay = `${prop.state || ''} ${prop.city || ''} ${prop.location || ''}`.toLowerCase();
    return hay.includes(regionName.toLowerCase());
  }
  const hay = `${prop.state || ''} ${prop.city || ''} ${prop.location || ''}`.toLowerCase();
  return keywords.some((kw) => hay.includes(kw));
}

function getCategoryCount(cat) {
  if (!cat || cat === 'All') {
    return state.properties.filter((p) => matchesRegion(p, state.selectedRegion)).length;
  }
  return state.properties.filter((p) => p.category === cat && matchesRegion(p, state.selectedRegion)).length;
}

function getFilteredProperties() {
  return state.properties.filter((prop) => {
    if (!matchesRegion(prop, state.selectedRegion)) return false;
    if (state.activeCategory !== 'All' && prop.category !== state.activeCategory) return false;
    if (state.selectedCity !== 'All' && prop.city.toLowerCase() !== state.selectedCity.toLowerCase()) return false;
    if (state.searchQuery.trim()) {
      const q = state.searchQuery.trim().toLowerCase();
      const hay = `${prop.title} ${prop.location} ${prop.city} ${prop.state} ${prop.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function resolvePlotMapUrl(prop) {
  if (!prop) return '';
  if (prop.plot_map_url && String(prop.plot_map_url).trim()) {
    return String(prop.plot_map_url).trim();
  }
  const hay = `${prop.title || ''} ${prop.slug || ''} ${prop.location || ''} ${prop.city || ''}`.toLowerCase();
  if (hay.includes('chakrata') || hay.includes('dehradun') || hay.includes('prem nagar')) {
    return '/maps/dehradun-20bigha-map.html';
  }
  if (hay.includes('extended') || hay.includes('70')) {
    return '/maps/amausi-70bigha-map.html';
  }
  if (hay.includes('amausi') || hay.includes('40')) {
    return '/maps/amausi-40bigha-map.html';
  }
  return '';
}

function buildPlotMapSrc(prop, isPublic = true) {
  const base = resolvePlotMapUrl(prop);
  if (!base) return '';
  const sep = base.includes('?') ? '&' : '?';
  const wa = cleanWhatsappNumber();
  const mode = isPublic ? 'mode=public' : 'admin=1';
  return `${base}${sep}${mode}&propertyId=${encodeURIComponent(prop.id)}&wa=${encodeURIComponent(wa)}`;
}

function getFallbackPhoto(prop) {
  const hay = `${prop.title || ''} ${prop.city || ''} ${prop.location || ''}`.toLowerCase();
  if (prop.category === 'Residential') {
    return hay.includes('gurgaon') || hay.includes('gurugram') || hay.includes('ncr')
      ? '/assets/properties/residential-gurgaon.jpg'
      : '/assets/properties/residential-dehradun.jpg';
  }
  if (prop.category === 'Lands') {
    return hay.includes('rishikesh') || hay.includes('uttarakhand')
      ? '/assets/properties/land-rishikesh.jpg'
      : '/assets/properties/land-yamuna.jpg';
  }
  return hay.includes('lucknow') || hay.includes('amausi')
    ? '/assets/properties/commercial-lucknow.jpg'
    : '/assets/properties/commercial-noida.jpg';
}

function renderPropertyCardHtml(prop, idx) {
  const photos = prop.photos?.length ? prop.photos : [getFallbackPhoto(prop)];
  const currentIdx = state.photoIndices[prop.id] || 0;
  const activePhoto = photos[currentIdx % photos.length];
  const hasVideos = prop.videos && prop.videos.length > 0;
  const waUrl = buildPropertyWhatsappUrl(prop);
  const plotMapSrc = buildPlotMapSrc(prop, true);

  return `
    <article class="property-card-shell" data-card-id="${prop.id}" style="--stagger:${idx}">
      <div class="property-card-inner">
        <!-- FRONT SIDE -->
        <div class="property-card-face property-card-front">
          <div class="property-media-wrap">
            <img
              src="${escapeHtml(activePhoto)}"
              alt="${escapeHtml(prop.title)}"
              class="property-media-img"
              loading="lazy"
            />
            <div class="property-media-scrim"></div>
            <div class="property-badges-top">
              <span class="cat-badge">${escapeHtml(prop.category === 'Lands' ? 'Lands / Agricultural' : prop.category)}</span>
            </div>
            <div class="media-controls-bar">
              ${
                photos.length > 1
                  ? `<button type="button" class="media-count-chip" data-cycle-photo="${prop.id}" style="cursor:pointer;">
                      Photo ${(currentIdx % photos.length) + 1}/${photos.length} →
                    </button>`
                  : `<span class="media-count-chip">${escapeHtml(prop.city)}${prop.state ? `, ${escapeHtml(prop.state)}` : ''}</span>`
              }
              ${
                hasVideos
                  ? `<button type="button" class="video-tour-btn" data-open-video="${prop.id}">▶ Video Tour</button>`
                  : ''
              }
            </div>
          </div>

          <div class="property-front-body">
            <div>
              <h3 class="property-title">${escapeHtml(prop.title)}</h3>
              <div class="property-location-row">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                </svg>
                <span>${escapeHtml(prop.location)}</span>
              </div>
              <div class="property-quick-meta">
                <span class="quick-meta-chip">${escapeHtml(prop.total_area)}</span>
                ${prop.sub_type ? `<span class="quick-meta-chip">${escapeHtml(prop.sub_type)}</span>` : ''}
              </div>
            </div>

            <div class="property-card-actions">
              <button
                type="button"
                class="btn btn-primary"
                data-flip-card="${prop.id}"
                aria-expanded="false"
              >
                Get Info ↻
              </button>
              <a
                href="${escapeHtml(waUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                class="btn btn-whatsapp"
              >
                WhatsApp
              </a>
            </div>
          </div>
        </div>

        <!-- BACK SIDE -->
        <div class="property-card-face property-card-back">
          <div class="card-back-header">
            <div>
              <span class="card-back-cat">${escapeHtml(prop.category === 'Lands' ? 'Lands / Agricultural' : prop.category)}</span>
              <h3>${escapeHtml(prop.title)}</h3>
            </div>
          </div>

          <div class="card-back-scroll">
            <div class="spec-row">
              <span class="spec-label">Total Property Area</span>
              <span class="spec-value">${escapeHtml(prop.total_area)}</span>
            </div>
            <div class="spec-row">
              <span class="spec-label">Property Dimensions</span>
              <span class="spec-value">${escapeHtml(prop.dimensions)}</span>
            </div>
            <div class="spec-row">
              <span class="spec-label">Road Connectivity</span>
              <span class="spec-value">${escapeHtml(prop.road_connectivity)}</span>
            </div>
            <div class="spec-row">
              <span class="spec-label">Nearby Important Locations</span>
              <span class="spec-value">${escapeHtml(prop.nearby_locations)}</span>
            </div>
            <div class="spec-row">
              <span class="spec-label">Property Description</span>
              <span class="spec-value">${escapeHtml(prop.description)}</span>
            </div>
          </div>

          <div class="card-back-footer">
            ${
              plotMapSrc
                ? `<button
                    type="button"
                    class="btn btn-whatsapp btn-maps-full"
                    data-open-plot-map="${prop.id}"
                  >
                    Open 3D Plot Map ↗
                  </button>`
                : ''
            }
            <button
              type="button"
              class="btn btn-primary btn-back-prominent"
              data-unflip-card="${prop.id}"
            >
              ← Back to Photo
            </button>
          </div>
        </div>
      </div>
    </article>
  `;
}

function syncCategoryAndRegionUI() {
  document.querySelectorAll('[data-select-category]').forEach((btn) => {
    const match = btn.getAttribute('data-select-category') === state.activeCategory;
    btn.classList.toggle('is-active', match);
    if (btn.hasAttribute('aria-selected')) {
      btn.setAttribute('aria-selected', String(match));
    }
  });

  document.querySelectorAll('[data-select-region]').forEach((btn) => {
    const match = btn.getAttribute('data-select-region') === state.selectedRegion;
    btn.classList.toggle('is-active', match);
    btn.setAttribute('aria-pressed', String(match));
  });

  document.querySelectorAll('[data-category-count]').forEach((badge) => {
    const cat = badge.getAttribute('data-category-count');
    badge.textContent = `${getCategoryCount(cat)} Listings`;
  });

  const regionSelect = document.getElementById('regionFilterSelect');
  if (regionSelect) regionSelect.value = state.selectedRegion;

  const citySelect = document.getElementById('cityFilterSelect');
  if (citySelect) {
    const regionProps = state.properties.filter((p) => matchesRegion(p, state.selectedRegion));
    const cities = ['All', ...new Set(regionProps.map((p) => p.city).filter(Boolean))];
    if (!cities.includes(state.selectedCity)) state.selectedCity = 'All';
    citySelect.innerHTML = cities
      .map(
        (city) =>
          `<option value="${escapeHtml(city)}" ${state.selectedCity === city ? 'selected' : ''}>${
            city === 'All' ? 'All Cities' : escapeHtml(city)
          }</option>`
      )
      .join('');
  }
}

function updateListingsGrid(triggerSlideIn = false) {
  syncCategoryAndRegionUI();
  const grid = document.getElementById('propertiesGrid');
  const stageLabel = document.getElementById('activeCategoryHeading');
  if (!grid) return;

  const list = getFilteredProperties();
  if (stageLabel) {
    const labelMap = {
      All: 'All Verified Properties',
      Commercial: 'Commercial Properties',
      Residential: 'Residential Properties',
      Lands: 'Lands (Including Agricultural Land)'
    };
    const regionSuffix = state.selectedRegion !== 'All Over India' ? ` — ${state.selectedRegion}` : '';
    stageLabel.textContent = `${labelMap[state.activeCategory] || state.activeCategory}${regionSuffix} (${list.length})`;
  }

  if (list.length === 0) {
    grid.classList.remove('is-sliding-in');
    grid.innerHTML = `
      <div class="form-card" style="grid-column:1/-1;text-align:center;">
        <h3 style="margin:0 0 0.5rem;font-family:var(--font-display);">No matching listings in this filter</h3>
        <p style="margin:0 0 1.2rem;color:var(--text-muted);">
          Share your exact requirement with our advisory desk and FARMOV will source off-market options across India.
        </p>
        <div style="display:flex;justify-content:center;flex-wrap:wrap;gap:0.65rem;">
          <button type="button" class="btn btn-outline" data-select-region="All Over India">Show All Over India</button>
          <a href="/find-property" data-route="/find-property" class="btn btn-primary">Submit Property Requirement</a>
        </div>
      </div>
    `;
    return;
  }

  grid.innerHTML = list.map((p, idx) => renderPropertyCardHtml(p, idx)).join('');

  if (triggerSlideIn) {
    grid.classList.remove('is-sliding-in');
    void grid.offsetWidth;
    grid.classList.add('is-sliding-in');
  }
}

/* =========================================================
   HOMEPAGE VIEW
   ========================================================= */
function renderHomeView() {
  const cities = ['All', ...new Set(state.properties.map((p) => p.city).filter(Boolean))];
  const waGeneral = buildWhatsappUrl('Hello FARMOV, I would like to connect with your property advisory team.');
  const callHref = `tel:${String(state.settings.call_number || '+917535905819').replace(/\s+/g, '')}`;

  const s = state.settings;
  const regionsList = state.regions.length ? state.regions : DEFAULT_REGIONS;

  appRoot.innerHTML = `
    <div class="page-view">
      <!-- START IMMEDIATELY WITH SELECT PROPERTY CATEGORY -->
      <section id="categoriesSection" class="section-block" style="padding-top:2rem;">
        <div class="container">
          <div class="top-tagline-center">
            <span class="eyebrow-pill top-tagline-pill">
              <span class="eyebrow-dot"></span>
              <span style="color:var(--surface-ink);">${escapeHtml(s.hero_headline_prefix || 'Where Lands Meets')}</span>
              <span style="color:var(--electric-purple);">${escapeHtml(s.hero_headline_highlight || 'Opportunity')}.</span>
            </span>
          </div>

          <div class="section-header" style="margin-bottom:2rem;">
            <div>
              <h1 class="section-title" style="font-size:clamp(2rem,3.6vw,2.85rem);">${escapeHtml(s.categories_heading || 'Select a Property Category')}</h1>
              <p class="section-desc">
                ${escapeHtml(s.categories_subtitle)}
              </p>
            </div>
            <div class="section-header-actions">
              <a href="/ai-quiz" data-route="/ai-quiz" class="btn btn-primary">✦ AI Property Match Quiz</a>
              <a href="/find-property" data-route="/find-property" class="btn btn-dark">Find Property</a>
            </div>
          </div>

          <div class="category-squares-grid" role="tablist" aria-label="Property Categories">
            <!-- Banner 0: All Listings -->
            <button
              type="button"
              class="category-square-btn ${state.activeCategory === 'All' ? 'is-active' : ''}"
              data-select-category="All"
              role="tab"
              aria-selected="${state.activeCategory === 'All'}"
            >
              <div class="category-square-top">
                <div class="category-icon-box">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="7" height="7" rx="1"/>
                    <rect x="14" y="3" width="7" height="7" rx="1"/>
                    <rect x="3" y="14" width="7" height="7" rx="1"/>
                    <rect x="14" y="14" width="7" height="7" rx="1"/>
                  </svg>
                </div>
                <span class="category-count-pill" data-category-count="All">${getCategoryCount('All')} Listings</span>
              </div>
              <div class="category-square-body">
                <h3 class="category-square-title">All Listings</h3>
                <p class="category-square-desc">
                  Browse every verified commercial, residential &amp; land parcel together.
                </p>
                <span class="category-square-cta">Show All →</span>
              </div>
            </button>

            <!-- Banner 1: Commercial -->
            <button
              type="button"
              class="category-square-btn ${state.activeCategory === 'Commercial' ? 'is-active' : ''}"
              data-select-category="Commercial"
              role="tab"
              aria-selected="${state.activeCategory === 'Commercial'}"
            >
              <div class="category-square-top">
                <div class="category-icon-box">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="10" height="18" rx="1"/>
                    <rect x="13" y="9" width="8" height="12" rx="1"/>
                    <path d="M7 7h2M7 11h2M7 15h2M16 13h2M16 17h2"/>
                  </svg>
                </div>
                <span class="category-count-pill" data-category-count="Commercial">${getCategoryCount('Commercial')} Listings</span>
              </div>
              <div class="category-square-body">
                <h3 class="category-square-title">${escapeHtml(s.cat_commercial_title || 'Commercial Properties')}</h3>
                <p class="category-square-desc">
                  ${escapeHtml(s.cat_commercial_desc)}
                </p>
                <span class="category-square-cta">Commercial →</span>
              </div>
            </button>

            <!-- Banner 2: Residential -->
            <button
              type="button"
              class="category-square-btn ${state.activeCategory === 'Residential' ? 'is-active' : ''}"
              data-select-category="Residential"
              role="tab"
              aria-selected="${state.activeCategory === 'Residential'}"
            >
              <div class="category-square-top">
                <div class="category-icon-box">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3 10.5L12 3l9 7.5"/>
                    <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/>
                    <path d="M9 21v-6h6v6"/>
                  </svg>
                </div>
                <span class="category-count-pill" data-category-count="Residential">${getCategoryCount('Residential')} Listings</span>
              </div>
              <div class="category-square-body">
                <h3 class="category-square-title">${escapeHtml(s.cat_residential_title || 'Residential Properties')}</h3>
                <p class="category-square-desc">
                  ${escapeHtml(s.cat_residential_desc)}
                </p>
                <span class="category-square-cta">Residential →</span>
              </div>
            </button>

            <!-- Banner 3: Lands -->
            <button
              type="button"
              class="category-square-btn ${state.activeCategory === 'Lands' ? 'is-active' : ''}"
              data-select-category="Lands"
              role="tab"
              aria-selected="${state.activeCategory === 'Lands'}"
            >
              <div class="category-square-top">
                <div class="category-icon-box">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M2 19c4-3 8-3 12 0s6 3 8 0"/>
                    <path d="M12 16V4"/>
                    <path d="M12 10c-3.5 0-6-2-6-5 3.5 0 6 2 6 5z"/>
                    <path d="M12 12c3.5 0 6-2 6-5-3.5 0-6 2-6 5z"/>
                  </svg>
                </div>
                <span class="category-count-pill" data-category-count="Lands">${getCategoryCount('Lands')} Listings</span>
              </div>
              <div class="category-square-body">
                <h3 class="category-square-title">${escapeHtml(s.cat_lands_title || 'Lands (Including Agricultural Land)')}</h3>
                <p class="category-square-desc">
                  ${escapeHtml(s.cat_lands_desc)}
                </p>
                <span class="category-square-cta">Lands / Agri →</span>
              </div>
            </button>
          </div>

          <div id="listingsToolbar" class="listings-toolbar" style="scroll-margin-top:96px;">
            <div class="toolbar-left-group">
              <div class="toolbar-heading-wrap">
                <span class="toolbar-live-dot" aria-hidden="true"></span>
                <strong id="activeCategoryHeading" style="font-family:var(--font-display);font-size:1.08rem;"></strong>
              </div>
              <div class="toolbar-tabs" role="group" aria-label="Filter properties by location">
                ${[
                  ...regionsList.filter((r) => r.is_all_regions),
                  ...regionsList.filter((r) => !r.is_all_regions)
                ]
                  .map(
                    (reg) => `
                  <button
                    type="button"
                    class="filter-pill ${state.selectedRegion === reg.name ? 'is-active' : ''}"
                    data-select-region="${escapeHtml(reg.name)}"
                    aria-pressed="${state.selectedRegion === reg.name}"
                  >${escapeHtml(reg.is_all_regions ? 'All' : reg.name)}</button>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div class="toolbar-inputs">
              <select id="cityFilterSelect" class="toolbar-select" aria-label="Filter by city">
                ${cities
                  .map(
                    (city) =>
                      `<option value="${escapeHtml(city)}" ${state.selectedCity === city ? 'selected' : ''}>${
                        city === 'All' ? 'All Cities' : escapeHtml(city)
                      }</option>`
                  )
                  .join('')}
              </select>
              <input
                type="search"
                id="propertySearchInput"
                class="toolbar-input"
                placeholder="Search city, highway, title..."
                value="${escapeHtml(state.searchQuery)}"
                aria-label="Search properties"
              />
            </div>
          </div>

          <div class="properties-stage">
            <div id="propertiesGrid" class="properties-grid is-sliding-in"></div>
          </div>

          <div class="hero-ai-card" style="margin-top:2rem;">
            <div class="hero-ai-top-row">
              <div>
                <div class="hero-ai-badge-row">
                  <span class="hero-ai-icon" aria-hidden="true">✦</span>
                  <span class="hero-ai-pill">AI Property Finder</span>
                </div>
                <h3 class="hero-ai-heading">${escapeHtml(s.ai_card_heading || 'Need help picking the best property from our listings?')}</h3>
                <p class="hero-ai-sub">
                  ${escapeHtml(s.ai_card_sub || 'Answer 5 quick questions on property category, region, size & connectivity and get instant AI-ranked matches.')}
                </p>
              </div>
              <a href="/ai-quiz" data-route="/ai-quiz" class="btn btn-primary" style="flex-shrink:0;">
                Start 60s Property Quiz ↗
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- JOINT VENTURE OPPORTUNITIES -->
      <section id="joint-venture" class="section-block jv-section">
        <div class="container jv-grid">
          <div>
            <span class="section-kicker">${escapeHtml(s.jv_kicker || 'Strategic Collaborations')}</span>
            <h2 class="section-title">${escapeHtml(s.jv_heading || 'Joint Venture (JV) Opportunities')}</h2>
            <p class="section-desc">
              ${escapeHtml(s.jv_subtitle)}
            </p>

            <div class="jv-pillar-list">
              <div class="jv-pillar-card">
                <div class="jv-pillar-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                </div>
                <div>
                  <h4>Landowners Looking for JV Opportunities</h4>
                  <p>Unlock development value on strategic urban, highway, or agricultural-convertible land banks.</p>
                </div>
              </div>
              <div class="jv-pillar-card">
                <div class="jv-pillar-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/></svg>
                </div>
                <div>
                  <h4>Builders &amp; Developers Looking for Suitable Land</h4>
                  <p>Access verified, contiguous parcels with clear title checks and road-connectivity briefs.</p>
                </div>
              </div>
              <div class="jv-pillar-card">
                <div class="jv-pillar-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>
                </div>
                <div>
                  <h4>Real Estate Companies &amp; Investors</h4>
                  <p>Structured co-development, plotted townships, commercial hubs, and capital partnerships.</p>
                </div>
              </div>
            </div>
          </div>

          <div class="form-card">
            <h3 style="margin:0 0 0.35rem;font-family:var(--font-display);font-size:1.45rem;">Submit a Joint Venture Enquiry</h3>
            <p style="margin:0 0 1.25rem;font-size:0.9rem;color:var(--text-muted);">
              All JV enquiries are delivered directly to the FARMOV administration desk for confidential evaluation.
            </p>
            <form id="jvForm" class="form-grid">
              <div class="form-field">
                <label class="form-label" for="jvName">Name / Company Name *</label>
                <input id="jvName" name="name_company" class="form-input" required placeholder="e.g. Horizon Infra Pvt. Ltd." />
              </div>
              <div class="form-field">
                <label class="form-label" for="jvContact">Contact Number *</label>
                <input id="jvContact" name="contact_number" class="form-input" required placeholder="+91 98XXXXXXXX" />
              </div>
              <div class="form-field">
                <label class="form-label" for="jvLocation">Location *</label>
                <input id="jvLocation" name="location" class="form-input" required placeholder="City / Expressway / Corridor" />
              </div>
              <div class="form-field">
                <label class="form-label" for="jvArea">Land Area / Requirement *</label>
                <input id="jvArea" name="land_area" class="form-input" required placeholder="e.g. 12 Acres / 50,000 Sq. Ft." />
              </div>
              <div class="form-field is-full">
                <label class="form-label" for="jvType">Type of JV Opportunity *</label>
                <select id="jvType" name="jv_type" class="form-select" required>
                  <option value="">Select JV Structure</option>
                  <option value="Landowner Seeking Developer (JV)">Landowner Seeking Developer (JV)</option>
                  <option value="Developer Seeking Land for Residential Township">Developer Seeking Land for Residential Township</option>
                  <option value="Commercial / IT Park Co-Development">Commercial / IT Park Co-Development</option>
                  <option value="Industrial / Logistics Park JV">Industrial / Logistics Park JV</option>
                  <option value="Institutional / Capital Investor Partnership">Institutional / Capital Investor Partnership</option>
                </select>
              </div>
              <div class="form-field is-full">
                <label class="form-label" for="jvDetails">Additional Details</label>
                <textarea id="jvDetails" name="additional_details" class="form-textarea" placeholder="Share zoning, frontage, revenue-share expectation, or timeline..."></textarea>
              </div>
              <div class="form-field is-full">
                <button type="submit" class="btn btn-primary" style="width:100%;">Submit JV Enquiry</button>
              </div>
            </form>
            <div id="jvFormAlert"></div>
          </div>
        </div>
      </section>

      <!-- FARMOV COMMISSION POLICY -->
      <section id="commission-policy" class="section-block">
        <div class="container">
          <div class="commission-banner">
            <div>
              <span class="section-kicker" style="color:var(--light-green);">FARMOV Commission Policy</span>
              <h2 class="commission-heading">${escapeHtml(s.commission_heading || 'WE CHARGE 2%')}</h2>
              <p class="commission-copy">
                ${escapeHtml(s.commission_description)}
              </p>
              <div style="display:flex;flex-wrap:wrap;gap:0.75rem;">
                <a href="${escapeHtml(waGeneral)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">Discuss Mandate on WhatsApp</a>
                <a href="${escapeHtml(callHref)}" class="btn btn-back-light">Call Now</a>
                <a href="/contact" data-route="/contact" class="btn btn-primary">Contact Us</a>
              </div>
            </div>

            <div class="commission-visual-card">
              <div class="commission-big-num">2%</div>
              <div style="font-weight:700;font-size:1.05rem;margin-bottom:0.4rem;">Success-Based Transaction Fee</div>
              <p style="margin:0;font-size:0.88rem;color:var(--text-on-dark-muted);">
                Transparent, deal-completion structure tailored offline for each transaction with the concerned parties.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;

  updateListingsGrid(true);
  bindJvForm();
}

/* =========================================================
   AI PROPERTY MATCH QUIZ PAGE (/ai-quiz)
   ========================================================= */
function getQuizSteps() {
  const regionsList = state.regions.length ? state.regions : DEFAULT_REGIONS;
  return [
    {
      key: 'intent',
      title: 'What type of property or opportunity are you looking for?',
      subtitle: 'Step 1 of 5 — Select your primary real estate objective.',
      options: [
        { value: 'Commercial', title: 'Commercial Properties', desc: 'Grade-A corporate offices, IT hubs, and high-street retail.' },
        { value: 'Residential', title: 'Residential Properties', desc: 'Luxury foothill villas, gated enclaves, and prime residential plots.' },
        { value: 'Lands', title: 'Lands & Agricultural Estates', desc: 'Expressway land banks, township parcels, and fertile farmland.' },
        { value: 'Joint Venture', title: 'Joint Venture (JV) Partnership', desc: 'Co-development mandates for builders, landowners, and investors.' }
      ]
    },
    {
      key: 'region',
      title: 'Which region do you prefer?',
      subtitle: 'Step 2 of 5 — Choose from FARMOV’s active verified corridors.',
      options: regionsList.map((reg) => ({
        value: reg.name,
        title: reg.name,
        desc: reg.is_all_regions ? 'Evaluate top matches across all regions in India.' : `Verified assets and parcels across ${reg.name}.`
      }))
    },
    {
      key: 'scale',
      title: 'What property size or scale fits your mandate?',
      subtitle: 'Step 3 of 5 — Helps prioritize matching footprint & acreage.',
      options: [
        { value: 'compact', title: 'Boutique / Compact (< 15,000 Sq. Ft.)', desc: 'Independent villas, plots, or boutique retail buildings.' },
        { value: 'mid', title: 'Mid-Size (15,000–50,000 Sq. Ft. / 1–5 Acres)', desc: 'Corporate hubs, mid-scale plazas, and estate plots.' },
        { value: 'large', title: 'Large Contiguous Parcel (5+ Acres)', desc: 'Townships, logistics parks, and institutional land banks.' },
        { value: 'flexible', title: 'Flexible / Open to Best Value', desc: 'Show top opportunities regardless of acreage.' }
      ]
    },
    {
      key: 'connectivity',
      title: 'Which connectivity or use-case matters most?',
      subtitle: 'Step 4 of 5 — Prioritizes road frontage, metro, or scenic profile.',
      options: [
        { value: 'expressway', title: 'Expressway / Highway Frontage', desc: 'Direct service road access for logistics, townships & commercial hubs.' },
        { value: 'metro', title: 'Metro / IT Corridor / Urban Hub', desc: 'High-visibility corporate & high-street retail corridors.' },
        { value: 'scenic', title: 'Foothills / Gated Luxury Living', desc: 'Serene residential villas, eco-retreats & mountain views.' },
        { value: 'agricultural', title: 'Fertile Agricultural / Revenue Title', desc: 'Clear Khatauni farmland, farmhouse & eco-estate holdings.' }
      ]
    },
    {
      key: 'timeline',
      title: 'What is your acquisition or JV timeline?',
      subtitle: 'Step 5 of 5 — We tailor your AI match summary & advisory brief.',
      options: [
        { value: 'immediate', title: 'Immediate Acquisition (0–3 Months)', desc: 'Ready for site inspection, title verification & closure.' },
        { value: 'short', title: 'Short-Term Evaluation (3–6 Months)', desc: 'Comparing shortlisted locations and road connectivity.' },
        { value: 'jv', title: 'Joint Venture Structuring', desc: 'Long-term development or co-investment partnership.' },
        { value: 'exploratory', title: 'Exploratory / Portfolio Research', desc: 'Reviewing top high-growth corridors across India.' }
      ]
    }
  ];
}

function renderAiQuizView() {
  const q = state.quiz;
  const steps = getQuizSteps();
  const totalSteps = steps.length;
  const currentStep = steps[q.step] || steps[0];
  const progressPct = q.results ? 100 : Math.round(((q.step + 1) / totalSteps) * 100);

  appRoot.innerHTML = `
    <div class="page-view">
      <section class="page-hero">
        <div class="container">
          <span class="section-kicker">FARMOV AI Property Finder</span>
          <h1 class="section-title" style="font-size:clamp(2rem,4vw,3rem);">AI Property Match Quiz</h1>
          <p class="section-desc">
            Answer 5 quick questions and FARMOV’s recommendation engine scores every live verified property on our platform to suggest your best matches.
          </p>
        </div>
      </section>

      <section class="section-block">
        <div class="container quiz-shell ${q.results ? 'is-results' : ''}">
          <div class="form-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:0.75rem;flex-wrap:wrap;">
              <strong style="font-family:var(--font-display);color:var(--electric-purple);">
                ${q.results ? 'AI Recommendations Ready' : `Question ${q.step + 1} of ${totalSteps}`}
              </strong>
              <span style="font-size:0.84rem;color:var(--text-muted);font-weight:700;">${progressPct}% Complete</span>
            </div>
            <div class="quiz-progress-track">
              <div class="quiz-progress-fill" style="width:${progressPct}%;"></div>
            </div>

            ${
              q.loading
                ? `<div style="text-align:center;padding:3rem 1rem;">
                    <h3 style="margin:0 0 0.5rem;font-family:var(--font-display);">Analyzing Verified FARMOV Properties...</h3>
                    <p style="margin:0;color:var(--text-muted);">Scoring category, region, acreage, and road connectivity against your answers.</p>
                   </div>`
                : q.results
                ? renderQuizResultsHtml(q.results)
                : `
                  <div>
                    <h2 style="margin:0 0 0.35rem;font-family:var(--font-display);font-size:1.5rem;">${escapeHtml(currentStep.title)}</h2>
                    <p style="margin:0;color:var(--text-muted);font-size:0.92rem;">${escapeHtml(currentStep.subtitle)}</p>

                    <div class="quiz-options-grid">
                      ${currentStep.options
                        .map(
                          (opt) => `
                        <button
                          type="button"
                          class="quiz-option-btn ${q.answers[currentStep.key] === opt.value ? 'is-selected' : ''}"
                          data-quiz-key="${escapeHtml(currentStep.key)}"
                          data-quiz-value="${escapeHtml(opt.value)}"
                        >
                          <span class="quiz-option-title">${escapeHtml(opt.title)}</span>
                          <span class="quiz-option-desc">${escapeHtml(opt.desc)}</span>
                        </button>
                      `
                        )
                        .join('')}
                    </div>

                    ${q.error ? `<div class="alert-banner is-error">${escapeHtml(q.error)}</div>` : ''}

                    <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;margin-top:1.25rem;flex-wrap:wrap;">
                      <button type="button" id="quizPrevBtn" class="btn btn-outline" ${q.step === 0 ? 'disabled style="opacity:0.45;cursor:not-allowed;"' : ''}>
                        ← Previous
                      </button>
                      <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
                        ${
                          q.step < totalSteps - 1
                            ? `<button type="button" id="quizNextBtn" class="btn btn-primary">Next Question →</button>`
                            : `<button type="button" id="quizSubmitBtn" class="btn btn-primary">Find Best Matching Properties ✦</button>`
                        }
                      </div>
                    </div>
                  </div>
                `
            }
          </div>
        </div>
      </section>
    </div>
  `;

  bindQuizEvents();
}

function renderQuizComparisonHtml(selectedProps) {
  return `
    <div class="quiz-compare-table-wrap">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;padding:0.9rem 1.1rem;background:var(--surface-ink);color:#fff;">
        <strong style="font-family:var(--font-display);">Side-by-Side Comparison (${selectedProps.length} Suggested Properties)</strong>
        <button type="button" id="hideCompareTableBtn" class="btn btn-back-light" style="min-height:36px;padding:0.35rem 0.9rem;font-size:0.82rem;">Hide Comparison</button>
      </div>
      <table class="quiz-compare-table">
        <thead>
          <tr>
            <th class="quiz-compare-label-col">Property</th>
            ${selectedProps
              .map((prop) => {
                const thumb = prop.photos?.[0] || '/assets/properties/commercial-noida.jpg';
                return `
              <th class="quiz-compare-prop-head">
                <img src="${escapeHtml(thumb)}" alt="${escapeHtml(prop.title)}" class="quiz-compare-thumb" />
                <div style="font-family:var(--font-display);font-size:1rem;line-height:1.25;margin-bottom:0.25rem;">${escapeHtml(prop.title)}</div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;flex-wrap:wrap;">
                  <span class="quick-meta-chip">${escapeHtml(prop.category === 'Lands' ? 'Lands / Agricultural' : prop.category)}</span>
                  <button type="button" data-quiz-compare-toggle="${prop.id}" style="background:none;border:none;color:#b91c1c;font-size:0.78rem;font-weight:700;cursor:pointer;padding:0;">Remove ✕</button>
                </div>
              </th>
            `;
              })
              .join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th class="quiz-compare-label-col">AI Match Score</th>
            ${selectedProps
              .map(
                (prop) => `
              <td>
                <span class="ai-score-pill" style="margin-bottom:0.35rem;">✦ ${prop.matchScore}% Match</span>
                <div style="font-size:0.8rem;color:var(--text-muted);">${(prop.matchReasons || []).map((r) => escapeHtml(r)).join(' • ')}</div>
              </td>
            `
              )
              .join('')}
          </tr>
          <tr>
            <th class="quiz-compare-label-col">Location</th>
            ${selectedProps.map((prop) => `<td><strong>${escapeHtml(prop.city)}</strong><br />${escapeHtml(prop.location)}</td>`).join('')}
          </tr>
          <tr>
            <th class="quiz-compare-label-col">Total Area</th>
            ${selectedProps.map((prop) => `<td>${escapeHtml(prop.total_area)}</td>`).join('')}
          </tr>
          <tr>
            <th class="quiz-compare-label-col">Dimensions</th>
            ${selectedProps.map((prop) => `<td>${escapeHtml(prop.dimensions)}</td>`).join('')}
          </tr>
          <tr>
            <th class="quiz-compare-label-col">Road Connectivity</th>
            ${selectedProps.map((prop) => `<td>${escapeHtml(prop.road_connectivity)}</td>`).join('')}
          </tr>
          <tr>
            <th class="quiz-compare-label-col">Nearby Locations</th>
            ${selectedProps.map((prop) => `<td>${escapeHtml(prop.nearby_locations)}</td>`).join('')}
          </tr>
          <tr>
            <th class="quiz-compare-label-col">Quick Actions</th>
            ${selectedProps
              .map((prop) => {
                const plotMapSrc = buildPlotMapSrc(prop, true);
                const waUrl = buildPropertyWhatsappUrl(prop);
                return `
                <td>
                  <div style="display:grid;gap:0.45rem;">
                    ${
                      plotMapSrc
                        ? `<button type="button" data-open-plot-map="${prop.id}" class="btn btn-dark" style="min-height:38px;padding:0.4rem 0.75rem;font-size:0.8rem;">Open Plot Map ↗</button>`
                        : ''
                    }
                    <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp" style="min-height:38px;padding:0.4rem 0.75rem;font-size:0.8rem;">WhatsApp</a>
                  </div>
                </td>
              `;
              })
              .join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderQuizResultsHtml(resData) {
  const matches = resData.matches || [];
  const c = resData.criteria || {};
  const q = state.quiz;
  const compareIds = q.compareIds || [];
  const strongCount = matches.filter((p) => p.matchScore >= 85).length;
  const selectedProps = matches.filter((p) => compareIds.includes(p.id));

  let visibleMatches = matches;
  if (q.resultFilter === 'top85') {
    visibleMatches = matches.filter((p) => p.matchScore >= 85);
  } else if (q.resultFilter === 'selected') {
    visibleMatches = selectedProps;
  }

  return `
    <div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;margin-bottom:1.25rem;">
        <div>
          <h2 style="margin:0 0 0.35rem;font-family:var(--font-display);">Top AI-Recommended Properties (${matches.length})</h2>
          <p style="margin:0;color:var(--text-muted);font-size:0.9rem;">
            Evaluated ${resData.totalEvaluated || 0} live verified properties for <strong>${escapeHtml(c.intent)}</strong> in <strong>${escapeHtml(c.region)}</strong>.
          </p>
        </div>
        <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
          <button type="button" id="quizRetakeBtn" class="btn btn-outline">↻ Retake Quiz</button>
          <a href="/find-property" data-route="/find-property" class="btn btn-primary">Send Custom Brief</a>
        </div>
      </div>

      ${
        matches.length > 0
          ? `
        <div class="quiz-compare-bar">
          <div class="toolbar-tabs" role="group" aria-label="Filter AI suggested results">
            <button type="button" class="filter-pill ${q.resultFilter === 'all' ? 'is-active' : ''}" data-quiz-filter="all">
              All Suggested (${matches.length})
            </button>
            <button type="button" class="filter-pill ${q.resultFilter === 'top85' ? 'is-active' : ''}" data-quiz-filter="top85">
              85%+ Match (${strongCount})
            </button>
            ${
              selectedProps.length > 0
                ? `<button type="button" class="filter-pill ${q.resultFilter === 'selected' ? 'is-active' : ''}" data-quiz-filter="selected">
                    Selected to Compare (${selectedProps.length})
                   </button>`
                : ''
            }
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:0.55rem;align-items:center;">
            ${
              matches.length >= 2
                ? `<button type="button" id="quizCompareTop2Btn" class="btn btn-outline" style="min-height:38px;padding:0.4rem 0.9rem;font-size:0.82rem;">
                    Compare Top 2
                   </button>`
                : ''
            }
            <button
              type="button"
              id="quizToggleCompareBtn"
              class="btn btn-primary"
              style="min-height:38px;padding:0.4rem 0.95rem;font-size:0.82rem;${selectedProps.length < 2 ? 'opacity:0.55;cursor:not-allowed;' : ''}"
              ${selectedProps.length < 2 ? 'disabled' : ''}
            >
              ${q.showCompareTable ? 'Hide Comparison' : `Compare Selected (${selectedProps.length})`}
            </button>
            ${
              selectedProps.length > 0
                ? `<button type="button" id="quizClearCompareBtn" class="btn btn-outline" style="min-height:38px;padding:0.4rem 0.8rem;font-size:0.8rem;">Clear</button>`
                : ''
            }
          </div>
        </div>
      `
          : ''
      }

      ${q.showCompareTable && selectedProps.length >= 2 ? renderQuizComparisonHtml(selectedProps) : ''}

      ${
        visibleMatches.length === 0
          ? `<div class="alert-banner is-error">No properties in this filter view. Switch back to "All Suggested" to review all matches.</div>`
          : `<div class="properties-grid" style="margin-top:1rem;">
              ${visibleMatches
                .map((prop, idx) => {
                  const isSelected = compareIds.includes(prop.id);
                  return `
                <div class="ai-match-card-wrap">
                  <div class="ai-match-reason-box">
                    <div class="ai-match-header-row">
                      <span class="ai-score-pill">✦ ${prop.matchScore}% AI Match</span>
                      <button
                        type="button"
                        class="quiz-compare-toggle ${isSelected ? 'is-selected' : ''}"
                        data-quiz-compare-toggle="${prop.id}"
                        aria-pressed="${isSelected}"
                      >
                        ${isSelected ? '✓ In Compare' : '+ Compare'}
                      </button>
                    </div>
                    <ul style="margin:0;padding-left:1.1rem;font-size:0.84rem;color:var(--text-muted);display:grid;gap:0.2rem;">
                      ${(prop.matchReasons || []).map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
                    </ul>
                  </div>
                  ${renderPropertyCardHtml(prop, idx)}
                </div>
              `;
                })
                .join('')}
            </div>`
      }
    </div>
  `;
}

function bindQuizEvents() {
  const steps = getQuizSteps();
  const q = state.quiz;

  appRoot.querySelectorAll('[data-quiz-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-quiz-key');
      const val = btn.getAttribute('data-quiz-value');
      q.answers[key] = val;
      q.error = '';

      if (q.step < steps.length - 1) {
        q.step += 1;
        renderAiQuizView();
      } else {
        submitAiQuiz();
      }
    });
  });

  document.getElementById('quizPrevBtn')?.addEventListener('click', () => {
    if (q.step > 0) {
      q.step -= 1;
      renderAiQuizView();
    }
  });

  document.getElementById('quizNextBtn')?.addEventListener('click', () => {
    const key = steps[q.step].key;
    if (!q.answers[key]) {
      q.error = 'Please choose an option to continue.';
      renderAiQuizView();
      return;
    }
    q.error = '';
    q.step += 1;
    renderAiQuizView();
  });

  document.getElementById('quizSubmitBtn')?.addEventListener('click', () => {
    const key = steps[q.step].key;
    if (!q.answers[key]) {
      q.error = 'Please select your timeline to view AI matches.';
      renderAiQuizView();
      return;
    }
    submitAiQuiz();
  });

  document.getElementById('quizRetakeBtn')?.addEventListener('click', () => {
    state.quiz = {
      step: 0,
      answers: {
        intent: '',
        region: getAllRegionsLabel(),
        scale: '',
        connectivity: '',
        timeline: ''
      },
      loading: false,
      results: null,
      compareIds: [],
      showCompareTable: false,
      resultFilter: 'all',
      error: ''
    };
    renderAiQuizView();
  });

  appRoot.querySelectorAll('[data-quiz-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      q.resultFilter = btn.getAttribute('data-quiz-filter');
      renderAiQuizView();
    });
  });

  appRoot.querySelectorAll('[data-quiz-compare-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-quiz-compare-toggle'));
      const idx = q.compareIds.indexOf(id);
      if (idx === -1) {
        if (q.compareIds.length >= 4) q.compareIds.shift();
        q.compareIds.push(id);
      } else {
        q.compareIds.splice(idx, 1);
      }
      if (q.compareIds.length < 2) {
        q.showCompareTable = false;
        if (q.resultFilter === 'selected' && q.compareIds.length === 0) {
          q.resultFilter = 'all';
        }
      }
      renderAiQuizView();
    });
  });

  document.getElementById('quizCompareTop2Btn')?.addEventListener('click', () => {
    const matches = q.results?.matches || [];
    q.compareIds = matches.slice(0, 2).map((p) => p.id);
    q.showCompareTable = q.compareIds.length >= 2;
    renderAiQuizView();
  });

  document.getElementById('quizToggleCompareBtn')?.addEventListener('click', () => {
    if (q.compareIds.length >= 2) {
      q.showCompareTable = !q.showCompareTable;
      renderAiQuizView();
    }
  });

  document.getElementById('hideCompareTableBtn')?.addEventListener('click', () => {
    q.showCompareTable = false;
    renderAiQuizView();
  });

  document.getElementById('quizClearCompareBtn')?.addEventListener('click', () => {
    q.compareIds = [];
    q.showCompareTable = false;
    if (q.resultFilter === 'selected') q.resultFilter = 'all';
    renderAiQuizView();
  });
}

async function submitAiQuiz() {
  state.quiz.loading = true;
  state.quiz.error = '';
  state.quiz.compareIds = [];
  state.quiz.showCompareTable = false;
  state.quiz.resultFilter = 'all';
  renderAiQuizView();
  try {
    const res = await fetch('/api/ai-match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state.quiz.answers)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'AI matching failed.');
    state.quiz.results = data;
  } catch (err) {
    state.quiz.error = err.message;
  } finally {
    state.quiz.loading = false;
    renderAiQuizView();
  }
}

/* =========================================================
   FIND PROPERTY PAGE
   ========================================================= */
function renderFindPropertyView() {
  appRoot.innerHTML = `
    <div class="page-view">
      <section class="page-hero">
        <div class="container">
          <span class="section-kicker">Serious Buyers, Investors &amp; Businesses</span>
          <h1 class="section-title" style="font-size:clamp(2rem,4vw,3rem);">Find Property</h1>
          <p class="section-desc">
            Tell FARMOV your exact land, commercial, or residential mandate. Our advisory team matches your requirement with verified off-market and listed assets across Uttar Pradesh, Delhi, NCR, Uttarakhand, and All Over India.
          </p>
        </div>
      </section>

      <section class="section-block">
        <div class="container contact-grid">
          <div class="contact-info-stack">
            <div class="contact-channel-card">
              <h3 style="margin:0 0 0.5rem;font-family:var(--font-display);">Dedicated Acquisition Desk</h3>
              <p style="margin:0 0 1rem;color:var(--text-muted);font-size:0.93rem;">
                Every requirement submitted here is routed directly to FARMOV administrators for confidential curation and site-visit coordination.
              </p>
              <div style="display:flex;flex-wrap:wrap;gap:0.6rem;">
                <a href="${escapeHtml(buildWhatsappUrl('Hello FARMOV, I want to share a property purchase requirement.'))}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">WhatsApp Advisory</a>
                <a href="tel:${escapeHtml(String(state.settings.call_number).replace(/\s+/g, ''))}" class="btn btn-dark">Call Now</a>
              </div>
            </div>
            <div class="contact-channel-card">
              <h4 style="margin:0 0 0.45rem;">Who Uses Find Property?</h4>
              <ul style="margin:0;padding-left:1.1rem;color:var(--text-muted);font-size:0.9rem;display:grid;gap:0.35rem;">
                <li>Major real estate companies &amp; township developers</li>
                <li>Corporate &amp; institutional investors</li>
                <li>Commercial office &amp; retail space buyers</li>
                <li>Agricultural &amp; highway land buyers</li>
                <li>End-user residential villa &amp; plot buyers</li>
              </ul>
            </div>
          </div>

          <div class="form-card">
            <h2 style="margin:0 0 0.4rem;font-family:var(--font-display);">Property Requirement Form</h2>
            <p style="margin:0 0 1.4rem;color:var(--text-muted);font-size:0.9rem;">
              Submit your acquisition criteria below and receive a confirmation reference immediately.
            </p>
            <form id="findPropertyForm" class="form-grid">
              <div class="form-field is-full">
                <label class="form-label" for="findBuyerName">Buyer Name / Company Name *</label>
                <input id="findBuyerName" name="buyer_name" class="form-input" required placeholder="e.g. Aarav Verma / Meridian Developers" />
              </div>
              <div class="form-field">
                <label class="form-label" for="findArea">Required Area / Size *</label>
                <input id="findArea" name="required_area" class="form-input" required placeholder="e.g. 5 Acres / 15,000 Sq. Ft." />
              </div>
              <div class="form-field">
                <label class="form-label" for="findLocation">Preferred Location *</label>
                <input id="findLocation" name="preferred_location" class="form-input" required placeholder="e.g. Noida Expressway, Lucknow, Dehradun" />
              </div>
              <div class="form-field">
                <label class="form-label" for="findType">Property Type *</label>
                <select id="findType" name="property_type" class="form-select" required>
                  <option value="">Select Property Type</option>
                  <option value="Commercial">Commercial</option>
                  <option value="Residential">Residential</option>
                  <option value="Agricultural">Agricultural</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label" for="findWhatsapp">WhatsApp Number *</label>
                <input id="findWhatsapp" name="whatsapp_number" class="form-input" required placeholder="+91 98XXXXXXXX" />
              </div>
              <div class="form-field is-full">
                <label class="form-label" for="findReq">Additional Requirements</label>
                <textarea id="findReq" name="additional_requirements" class="form-textarea" placeholder="Road frontage width, budget range, timeline, zoning or connectivity preferences..."></textarea>
              </div>
              <div class="form-field is-full">
                <button type="submit" class="btn btn-primary" style="width:100%;">Submit Property Requirement</button>
              </div>
            </form>
            <div id="findFormAlert"></div>
          </div>
        </div>
      </section>
    </div>
  `;

  const form = document.getElementById('findPropertyForm');
  const alertBox = document.getElementById('findFormAlert');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(form).entries());
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Submitting...';
    alertBox.innerHTML = '';

    try {
      const res = await fetch('/api/enquiries/find', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed.');
      form.reset();
      alertBox.innerHTML = `
        <div class="alert-banner is-success">
          <strong>Requirement Received (${escapeHtml(data.reference)})!</strong><br />
          ${escapeHtml(data.message)}
        </div>
      `;
    } catch (err) {
      alertBox.innerHTML = `<div class="alert-banner is-error">${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Submit Property Requirement';
    }
  });
}

/* =========================================================
   SELL PROPERTY PAGE
   ========================================================= */
function renderSellPropertyView() {
  appRoot.innerHTML = `
    <div class="page-view">
      <section class="page-hero">
        <div class="container">
          <span class="section-kicker">For Landowners &amp; Property Sellers</span>
          <h1 class="section-title" style="font-size:clamp(2rem,4vw,3rem);">Sell Property</h1>
          <p class="section-desc">
            Submit your commercial, residential, or agricultural land details to FARMOV. We connect verified properties directly with serious buyers, developers, and institutional investors.
          </p>
        </div>
      </section>

      <section class="section-block">
        <div class="container contact-grid">
          <div class="contact-info-stack">
            <div class="notice-verification">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="flex-shrink:0;" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>
              </svg>
              <span>
                Verification Policy: Submitted properties are never auto-published. Only authorized FARMOV administrators verify and approve listings before publication.
              </span>
            </div>

            <div class="contact-channel-card">
              <h3 style="margin:0 0 0.5rem;font-family:var(--font-display);">Direct Seller Assistance</h3>
              <p style="margin:0 0 1rem;color:var(--text-muted);font-size:0.9rem;">
                Need help sharing site coordinates, Khatauni/title details, or valuation guidance? Connect with our desk directly.
              </p>
              <div style="display:flex;flex-wrap:wrap;gap:0.6rem;">
                <a href="${escapeHtml(buildWhatsappUrl('Hello FARMOV, I want to sell a property and need verification assistance.'))}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">WhatsApp Seller Desk</a>
                <a href="tel:${escapeHtml(String(state.settings.call_number).replace(/\s+/g, ''))}" class="btn btn-dark">Call Now</a>
              </div>
            </div>
          </div>

          <div class="form-card">
            <h2 style="margin:0 0 0.4rem;font-family:var(--font-display);">Submit Your Property for Verification</h2>
            <p style="margin:0 0 1.4rem;color:var(--text-muted);font-size:0.9rem;">
              Provide accurate property measurements, dispute status, and photographs for our verification team.
            </p>
            <form id="sellPropertyForm" class="form-grid">
              <div class="form-field">
                <label class="form-label" for="sellName">Seller Name *</label>
                <input id="sellName" name="seller_name" class="form-input" required placeholder="Full Name / Owner Representative" />
              </div>
              <div class="form-field">
                <label class="form-label" for="sellArea">Property Area / Size *</label>
                <input id="sellArea" name="property_area" class="form-input" required placeholder="e.g. 8.5 Acres / 4,500 Sq. Ft." />
              </div>
              <div class="form-field">
                <label class="form-label" for="sellLocation">Property Location *</label>
                <input id="sellLocation" name="property_location" class="form-input" required placeholder="Locality, City, State" />
              </div>
              <div class="form-field">
                <label class="form-label" for="sellType">Property Type *</label>
                <select id="sellType" name="property_type" class="form-select" required>
                  <option value="">Select Property Type</option>
                  <option value="Commercial">Commercial</option>
                  <option value="Residential">Residential</option>
                  <option value="Agricultural">Agricultural</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label" for="sellDispute">Property Dispute Status *</label>
                <select id="sellDispute" name="dispute_status" class="form-select" required>
                  <option value="">Select Dispute Status</option>
                  <option value="Clear Title / No Dispute">Clear Title / No Dispute</option>
                  <option value="Minor Documentation Pending">Minor Documentation Pending</option>
                  <option value="Under Resolution / Litigation">Under Resolution / Litigation</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label" for="sellWhatsapp">WhatsApp Number *</label>
                <input id="sellWhatsapp" name="whatsapp_number" class="form-input" required placeholder="+91 98XXXXXXXX" />
              </div>
              <div class="form-field is-full">
                <label class="form-label" for="sellPhotos">Property Photos (JPG, PNG, WEBP — multiple supported)</label>
                <label for="sellPhotos" class="upload-dropzone" style="display:block;">
                  <strong>Click to upload property photographs</strong>
                  <div style="font-size:0.83rem;color:var(--text-muted);margin-top:0.25rem;">
                    Select one or more site, road-frontage, or building photos
                  </div>
                  <input id="sellPhotos" name="photos" type="file" accept="image/*" multiple style="display:none;" />
                </label>
                <div id="sellPhotosPreview" class="upload-preview-grid"></div>
              </div>
              <div class="form-field is-full">
                <label class="form-label" for="sellDetails">Additional Details</label>
                <textarea id="sellDetails" name="additional_details" class="form-textarea" placeholder="Expected price, road width, dimensions, nearby landmarks, or Google Maps link..."></textarea>
              </div>
              <div class="form-field is-full">
                <button type="submit" class="btn btn-primary" style="width:100%;">Submit Property for Admin Verification</button>
              </div>
            </form>
            <div id="sellFormAlert"></div>
          </div>
        </div>
      </section>
    </div>
  `;

  const photosInput = document.getElementById('sellPhotos');
  const previewGrid = document.getElementById('sellPhotosPreview');
  photosInput.addEventListener('change', () => {
    previewGrid.innerHTML = '';
    for (const file of Array.from(photosInput.files || []).slice(0, 12)) {
      const img = document.createElement('img');
      img.className = 'upload-thumb';
      img.alt = file.name;
      img.src = URL.createObjectURL(file);
      previewGrid.appendChild(img);
    }
  });

  const form = document.getElementById('sellPropertyForm');
  const alertBox = document.getElementById('sellFormAlert');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Uploading & Submitting...';
    alertBox.innerHTML = '';

    try {
      const res = await fetch('/api/enquiries/sell', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed.');
      form.reset();
      previewGrid.innerHTML = '';
      alertBox.innerHTML = `
        <div class="alert-banner is-success">
          <strong>Submitted for Verification (${escapeHtml(data.reference)})!</strong><br />
          ${escapeHtml(data.message)}
        </div>
      `;
    } catch (err) {
      alertBox.innerHTML = `<div class="alert-banner is-error">${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Submit Property for Admin Verification';
    }
  });
}

/* =========================================================
   HOW WE WORK PAGE
   ========================================================= */
function renderHowWeWorkView() {
  const steps = [
    {
      num: '01',
      title: 'Property Discovery',
      desc: 'Buyers explore available commercial, residential and land opportunities.',
      icon: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>'
    },
    {
      num: '02',
      title: 'Buyer Connection',
      desc: 'Buyers contact FARMOV directly through WhatsApp or enquiry forms.',
      icon: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
    },
    {
      num: '03',
      title: 'Property Verification',
      desc: 'FARMOV reviews property details before publishing listings.',
      icon: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>'
    },
    {
      num: '04',
      title: 'Seller Connection',
      desc: 'Property owners submit their property information to FARMOV.',
      icon: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg>'
    },
    {
      num: '05',
      title: 'JV Facilitation',
      desc: 'FARMOV connects landowners with suitable builders, developers and investors.',
      icon: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
    },
    {
      num: '06',
      title: 'Successful Deal',
      desc: 'FARMOV facilitates the transaction and charges its 2% commission.',
      icon: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
    }
  ];

  appRoot.innerHTML = `
    <div class="page-view">
      <section class="page-hero">
        <div class="container">
          <span class="section-kicker">Transparent Deal Lifecycle</span>
          <h1 class="section-title" style="font-size:clamp(2rem,4vw,3rem);">How We Work</h1>
          <p class="section-desc">
            From curated property discovery and seller verification to Joint Venture structuring and deal closure, every step is guided by FARMOV’s dedicated real estate team.
          </p>
        </div>
      </section>

      <section class="section-block">
        <div class="container">
          <div class="steps-grid">
            ${steps
              .map(
                (s) => `
              <article class="step-card">
                <div class="step-header-row">
                  <span class="step-number">${s.num}</span>
                  <div class="step-icon-wrap" aria-hidden="true">${s.icon}</div>
                </div>
                <h3>${escapeHtml(s.title)}</h3>
                <p>${escapeHtml(s.desc)}</p>
              </article>
            `
              )
              .join('')}
          </div>

          <div class="commission-banner" style="margin-top:3rem;">
            <div>
              <span class="section-kicker" style="color:var(--light-green);">Commission Transparency</span>
              <h2 class="commission-heading">WE CHARGE 2%</h2>
              <p class="commission-copy">
                FARMOV charges a 2% commission on the total property deal value upon successful completion of the transaction. Commission terms will be discussed and finalized directly with the concerned parties.
              </p>
            </div>
            <div style="display:flex;flex-direction:column;gap:0.75rem;">
              <a href="/find-property" data-route="/find-property" class="btn btn-whatsapp">Find a Property</a>
              <a href="/sell-property" data-route="/sell-property" class="btn btn-primary">Sell Your Property</a>
              <a href="/#joint-venture" data-scroll="joint-venture" class="btn btn-back-light">Explore JV Desk</a>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
}

/* =========================================================
   CONTACT US PAGE
   ========================================================= */
function renderContactView() {
  const email = state.settings.contact_email || 'contact@farmov.in';
  const callNum = state.settings.call_number || '+917535905819';
  const waUrl = buildWhatsappUrl('Hello FARMOV, I would like to speak with your real estate advisory team.');

  appRoot.innerHTML = `
    <div class="page-view">
      <section class="page-hero">
        <div class="container">
          <span class="section-kicker">Direct Advisory Desk</span>
          <h1 class="section-title" style="font-size:clamp(2rem,4vw,3rem);">Contact Us</h1>
          <p class="section-desc">
            Reach FARMOV directly for property acquisitions, verified seller onboarding, or Joint Venture mandates across Uttar Pradesh, Delhi, NCR, Uttarakhand, and All Over India.
          </p>
        </div>
      </section>

      <section class="section-block">
        <div class="container contact-grid">
          <div class="contact-info-stack">
            <div class="contact-channel-card">
              <span class="section-kicker">Email Address</span>
              <h3 style="margin:0 0 0.45rem;font-family:var(--font-display);">
                <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>
              </h3>
              <p style="margin:0;color:var(--text-muted);font-size:0.9rem;">Official corporate, investor &amp; landowner desk.</p>
            </div>

            <div class="contact-channel-card">
              <span class="section-kicker">Instant Channels</span>
              <h3 style="margin:0 0 0.75rem;font-family:var(--font-display);">${escapeHtml(callNum)}</h3>
              <div style="display:flex;flex-wrap:wrap;gap:0.65rem;">
                <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">WhatsApp Business</a>
                <a href="tel:${escapeHtml(callNum.replace(/\s+/g, ''))}" class="btn btn-dark">Call Now</a>
              </div>
            </div>

            <div class="contact-channel-card">
              <span class="section-kicker">Service Areas</span>
              <div class="region-chips" style="margin:0.5rem 0 0;">
                <span class="region-chip">Uttar Pradesh</span>
                <span class="region-chip">Delhi</span>
                <span class="region-chip">NCR</span>
                <span class="region-chip">Uttarakhand</span>
                <span class="region-chip">All Over India</span>
              </div>
            </div>
          </div>

          <div class="form-card">
            <h2 style="margin:0 0 0.4rem;font-family:var(--font-display);">Send a Direct Message</h2>
            <p style="margin:0 0 1.4rem;color:var(--text-muted);font-size:0.9rem;">
              Our team responds promptly to all buyer, seller, and JV inquiries.
            </p>
            <form id="contactForm" class="form-grid">
              <div class="form-field">
                <label class="form-label" for="cntName">Your Name / Organization *</label>
                <input id="cntName" name="name" class="form-input" required placeholder="Full Name" />
              </div>
              <div class="form-field">
                <label class="form-label" for="cntPhone">WhatsApp / Phone Number *</label>
                <input id="cntPhone" name="phone_or_whatsapp" class="form-input" required placeholder="+91 98XXXXXXXX" />
              </div>
              <div class="form-field">
                <label class="form-label" for="cntEmail">Email</label>
                <input id="cntEmail" name="email" type="email" class="form-input" placeholder="you@company.com" />
              </div>
              <div class="form-field">
                <label class="form-label" for="cntSubject">Topic</label>
                <select id="cntSubject" name="subject" class="form-select">
                  <option value="Property Buying Enquiry">Property Buying Enquiry</option>
                  <option value="Property Selling Mandate">Property Selling Mandate</option>
                  <option value="Joint Venture Partnership">Joint Venture Partnership</option>
                  <option value="General Enquiry">General Enquiry</option>
                </select>
              </div>
              <div class="form-field is-full">
                <label class="form-label" for="cntMessage">Message *</label>
                <textarea id="cntMessage" name="message" class="form-textarea" required placeholder="How can FARMOV assist you?"></textarea>
              </div>
              <div class="form-field is-full">
                <button type="submit" class="btn btn-primary" style="width:100%;">Send Message to FARMOV</button>
              </div>
            </form>
            <div id="contactFormAlert"></div>
          </div>
        </div>
      </section>
    </div>
  `;

  const form = document.getElementById('contactForm');
  const alertBox = document.getElementById('contactFormAlert');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(form).entries());
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Sending...';
    alertBox.innerHTML = '';

    try {
      const res = await fetch('/api/enquiries/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send message.');
      form.reset();
      alertBox.innerHTML = `
        <div class="alert-banner is-success">
          <strong>Message Delivered (${escapeHtml(data.reference)})!</strong><br />
          ${escapeHtml(data.message)}
        </div>
      `;
    } catch (err) {
      alertBox.innerHTML = `<div class="alert-banner is-error">${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send Message to FARMOV';
    }
  });
}

function bindJvForm() {
  const form = document.getElementById('jvForm');
  const alertBox = document.getElementById('jvFormAlert');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(form).entries());
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Submitting JV Enquiry...';
    alertBox.innerHTML = '';

    try {
      const res = await fetch('/api/enquiries/jv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'JV submission failed.');
      form.reset();
      alertBox.innerHTML = `
        <div class="alert-banner is-success">
          <strong>JV Enquiry Received (${escapeHtml(data.reference)})!</strong><br />
          ${escapeHtml(data.message)}
        </div>
      `;
    } catch (err) {
      alertBox.innerHTML = `<div class="alert-banner is-error">${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Submit JV Enquiry';
    }
  });
}

/* =========================================================
   GLOBAL CARD & FILTER EVENT DELEGATION
   ========================================================= */
appRoot.addEventListener('click', (e) => {
  const focusBtn = e.target.closest('[data-focus-property]');
  if (focusBtn) {
    const propId = Number(focusBtn.getAttribute('data-focus-property'));
    const prop = state.properties.find((p) => p.id === propId);
    if (prop) {
      state.selectedRegion = getAllRegionsLabel();
      state.selectedCity = 'All';
      state.activeCategory = prop.category;
      updateListingsGrid(true);
      setTimeout(() => {
        const card = appRoot.querySelector(`.property-card-shell[data-card-id="${propId}"]`);
        card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card?.classList.add('is-flipped');
      }, 120);
    }
    return;
  }

  const regionBtn = e.target.closest('[data-select-region]');
  if (regionBtn) {
    const nextRegion = regionBtn.getAttribute('data-select-region');
    state.selectedRegion = nextRegion;
    state.selectedCity = 'All';
    updateListingsGrid(true);
    return;
  }

  const catBtn = e.target.closest('[data-select-category]');
  if (catBtn) {
    const nextCat = catBtn.getAttribute('data-select-category');
    state.activeCategory = nextCat === 'All' ? 'All' : nextCat;
    updateListingsGrid(true);
    return;
  }

  const flipBtn = e.target.closest('[data-flip-card]');
  if (flipBtn) {
    const id = flipBtn.getAttribute('data-flip-card');
    const shell = appRoot.querySelector(`.property-card-shell[data-card-id="${id}"]`);
    if (shell) {
      shell.classList.add('is-flipped');
      flipBtn.setAttribute('aria-expanded', 'true');
    }
    return;
  }

  const unflipBtn = e.target.closest('[data-unflip-card]');
  if (unflipBtn) {
    const id = unflipBtn.getAttribute('data-unflip-card');
    const shell = appRoot.querySelector(`.property-card-shell[data-card-id="${id}"]`);
    if (shell) {
      shell.classList.remove('is-flipped');
      const getInfoBtn = shell.querySelector('[data-flip-card]');
      if (getInfoBtn) getInfoBtn.setAttribute('aria-expanded', 'false');
    }
    return;
  }

  const cycleBtn = e.target.closest('[data-cycle-photo]');
  if (cycleBtn) {
    const id = Number(cycleBtn.getAttribute('data-cycle-photo'));
    const prop = state.properties.find((p) => p.id === id);
    if (prop && prop.photos.length > 1) {
      state.photoIndices[id] = ((state.photoIndices[id] || 0) + 1) % prop.photos.length;
      const shell = appRoot.querySelector(`.property-card-shell[data-card-id="${id}"]`);
      const img = shell?.querySelector('.property-media-img');
      if (img) img.src = prop.photos[state.photoIndices[id]];
      cycleBtn.textContent = `Photo ${state.photoIndices[id] + 1}/${prop.photos.length} →`;
    }
    return;
  }

  const videoBtn = e.target.closest('[data-open-video]');
  if (videoBtn) {
    const id = Number(videoBtn.getAttribute('data-open-video'));
    const prop = state.properties.find((p) => p.id === id);
    if (prop && prop.videos?.length) {
      mediaModal.querySelector('.modal-panel')?.classList.remove('is-plot-map');
      mediaModalTitle.textContent = `${prop.title} — Video Tour`;
      mediaModalBody.innerHTML = prop.videos
        .map(
          (src) => `
          <video controls autoplay style="width:100%;max-height:70vh;border-radius:14px;background:#000;margin-bottom:0.75rem;">
            <source src="${escapeHtml(src)}" />
          </video>
        `
        )
        .join('');
      mediaModal.classList.add('is-open');
    }
    return;
  }

  const plotMapBtn = e.target.closest('[data-open-plot-map]');
  if (plotMapBtn) {
    const id = Number(plotMapBtn.getAttribute('data-open-plot-map'));
    const prop = state.properties.find((p) => p.id === id);
    const mapSrc = buildPlotMapSrc(prop, true);
    if (prop && mapSrc) {
      mediaModal.querySelector('.modal-panel')?.classList.add('is-plot-map');
      mediaModalTitle.innerHTML = `${escapeHtml(prop.title)} — Interactive 3D Plot Map &nbsp;<a href="${escapeHtml(mapSrc)}" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem;color:var(--light-green);text-decoration:underline;">Open Full Screen ↗</a>`;
      mediaModalBody.innerHTML = `
        <iframe src="${escapeHtml(mapSrc)}" title="${escapeHtml(prop.title)} 3D Plot Map" class="plot-map-frame" loading="eager"></iframe>
      `;
      mediaModal.classList.add('is-open');
    }
  }
});

appRoot.addEventListener('change', (e) => {
  if (e.target.id === 'regionFilterSelect') {
    state.selectedRegion = e.target.value;
    state.selectedCity = 'All';
    state.activeCategory = 'All';
    updateListingsGrid(true);
  } else if (e.target.id === 'cityFilterSelect') {
    state.selectedCity = e.target.value;
    updateListingsGrid(true);
  }
});

appRoot.addEventListener('input', (e) => {
  if (e.target.id === 'propertySearchInput') {
    state.searchQuery = e.target.value;
    updateListingsGrid(false);
  }
});

document.getElementById('closeMediaModal').addEventListener('click', () => {
  mediaModal.classList.remove('is-open');
  mediaModal.querySelector('.modal-panel')?.classList.remove('is-plot-map');
  mediaModalBody.innerHTML = '';
});

mediaModal.addEventListener('click', (e) => {
  if (e.target === mediaModal) {
    mediaModal.classList.remove('is-open');
    mediaModal.querySelector('.modal-panel')?.classList.remove('is-plot-map');
    mediaModalBody.innerHTML = '';
  }
});

function renderCurrentRoute() {
  updateActiveNavLinks();
  switch (state.route) {
    case '/find-property':
      renderFindPropertyView();
      break;
    case '/sell-property':
      renderSellPropertyView();
      break;
    case '/how-we-work':
      renderHowWeWorkView();
      break;
    case '/contact':
      renderContactView();
      break;
    case '/ai-quiz':
      renderAiQuizView();
      break;
    case '/joint-venture':
      renderHomeView();
      setTimeout(() => document.getElementById('joint-venture')?.scrollIntoView({ behavior: 'smooth' }), 80);
      break;
    case '/commission-policy':
      renderHomeView();
      setTimeout(() => document.getElementById('commission-policy')?.scrollIntoView({ behavior: 'smooth' }), 80);
      break;
    default:
      renderHomeView();
      break;
  }
}

async function bootstrap() {
  initIntro();
  try {
    const res = await fetch('/api/public/bootstrap');
    const data = await res.json();
    if (data.settings) state.settings = { ...state.settings, ...data.settings };
    if (Array.isArray(data.properties)) state.properties = data.properties;
    if (Array.isArray(data.regions) && data.regions.length > 0) {
      state.regions = data.regions;
      if (!state.regions.some((r) => r.name === state.selectedRegion)) {
        state.selectedRegion = getAllRegionsLabel();
      }
    }
  } catch (err) {
    console.error('Bootstrap error:', err);
  }
  syncContactLinks();
  state.route = normalizeRoute(window.location.pathname);
  renderCurrentRoute();
}

bootstrap();
