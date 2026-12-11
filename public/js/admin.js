const adminRoot = document.getElementById('adminRoot');
const logoutBtn = document.getElementById('adminLogoutBtn');

const adminState = {
  authenticated: false,
  admin: null,
  activeTab: 'properties',
  inquirySubTab: 'contact',
  showCreateInquiry: false,
  propSearch: '',
  propCatFilter: 'All',
  propStatusFilter: 'All',
  editingId: null,
  managingPlotsPropId: null,
  editingRegionId: null,
  existingPhotos: [],
  existingVideos: [],
  existingPhotosLoadedForId: null,
  data: {
    stats: {},
    settings: {},
    properties: [],
    regions: [],
    findEnquiries: [],
    sellSubmissions: [],
    jvEnquiries: [],
    contactEnquiries: []
  }
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(targetId, message, isError = false) {
  const el = document.getElementById(targetId);
  if (!el) return;
  el.innerHTML = `<div class="alert-banner ${isError ? 'is-error' : 'is-success'}">${escapeHtml(message)}</div>`;
}

async function checkSession() {
  const res = await fetch('/api/admin/session');
  const data = await res.json();
  adminState.authenticated = Boolean(data.authenticated);
  adminState.admin = data.admin || null;
  logoutBtn.style.display = adminState.authenticated ? 'inline-flex' : 'none';

  if (adminState.authenticated) {
    await loadDashboard();
  } else {
    renderLoginView();
  }
}

async function loadDashboard() {
  const res = await fetch('/api/admin/dashboard');
  if (res.status === 401) {
    adminState.authenticated = false;
    logoutBtn.style.display = 'none';
    renderLoginView();
    return;
  }
  const data = await res.json();
  adminState.data = data;
  adminState.admin = data.admin;
  renderDashboard();
}

function renderLoginView() {
  adminRoot.innerHTML = `
    <div class="admin-login-wrap">
      <div class="admin-login-card">
        <span class="section-kicker">Restricted Access</span>
        <h1 style="margin:0 0 0.45rem;font-family:var(--font-display);font-size:1.75rem;">FARMOV Admin Access</h1>
        <p style="margin:0 0 1.4rem;color:var(--text-muted);font-size:0.9rem;">
          Enter your administrator password to manage property listings, location filters, AI quiz &amp; site content, and inquiries.
        </p>
        <form id="adminLoginForm" class="form-grid" style="grid-template-columns:1fr;">
          <div class="form-field">
            <label class="form-label" for="loginPass">Administrator Password</label>
            <input id="loginPass" name="password" type="password" class="form-input" required placeholder="Enter administrator password" autocomplete="current-password" autofocus />
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;margin-top:0.35rem;">Unlock Admin Panel</button>
        </form>
        <div id="loginAlert"></div>
      </div>
    </div>
  `;

  document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = e.target.password.value;
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed.');
      adminState.authenticated = true;
      logoutBtn.style.display = 'inline-flex';
      await loadDashboard();
    } catch (err) {
      showToast('loginAlert', err.message, true);
    }
  });
}

logoutBtn.addEventListener('click', async () => {
  await fetch('/api/admin/logout', { method: 'POST' });
  adminState.authenticated = false;
  logoutBtn.style.display = 'none';
  renderLoginView();
});

function renderDashboard() {
  const { stats } = adminState.data;
  const totalInquiries =
    (stats.contactCount ?? 0) + (stats.findCount ?? 0) + (stats.sellCount ?? 0) + (stats.jvCount ?? 0);

  adminRoot.innerHTML = `
    <div class="admin-stats-grid">
      <div class="admin-stat-box">
        <strong>${stats.totalProperties ?? 0}</strong>
        <span>Property Listings (${stats.publishedProperties ?? 0} Live)</span>
      </div>
      <div class="admin-stat-box">
        <strong>${stats.activeRegions ?? 0} / ${(adminState.data.regions || []).length}</strong>
        <span>Active Location Filters</span>
      </div>
      <div class="admin-stat-box">
        <strong>${stats.contactCount ?? 0}</strong>
        <span>Contact Inquiries</span>
      </div>
      <div class="admin-stat-box">
        <strong>${stats.findCount ?? 0}</strong>
        <span>Buyer Requirements</span>
      </div>
      <div class="admin-stat-box">
        <strong>${stats.sellCount ?? 0}</strong>
        <span>Seller Submissions</span>
      </div>
      <div class="admin-stat-box">
        <strong>${stats.jvCount ?? 0}</strong>
        <span>Joint Venture Leads</span>
      </div>
    </div>

    <div class="admin-tabs" role="tablist">
      <button type="button" class="admin-tab-btn ${adminState.activeTab === 'properties' ? 'is-active' : ''}" data-tab="properties">
        Properties (${stats.totalProperties ?? 0})
      </button>
      <button type="button" class="admin-tab-btn ${adminState.activeTab === 'maps' ? 'is-active' : ''}" data-tab="maps">
        3D Plot Maps (${(adminState.data.properties || []).filter((p) => Boolean(resolveAdminPlotMapUrl(p))).length})
      </button>
      <button type="button" class="admin-tab-btn ${adminState.activeTab === 'regions' ? 'is-active' : ''}" data-tab="regions">
        Location Filters (${(adminState.data.regions || []).length})
      </button>
      <button type="button" class="admin-tab-btn ${adminState.activeTab === 'content' ? 'is-active' : ''}" data-tab="content">
        Site Content &amp; Tagline
      </button>
      <button type="button" class="admin-tab-btn ${adminState.activeTab === 'inquiries' ? 'is-active' : ''}" data-tab="inquiries">
        Contact &amp; Inquiries (${totalInquiries})
      </button>
      <button type="button" class="admin-tab-btn ${adminState.activeTab === 'settings' ? 'is-active' : ''}" data-tab="settings">
        WhatsApp &amp; Security
      </button>
    </div>

    <div id="adminTabPanel"></div>
  `;

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      adminState.activeTab = btn.getAttribute('data-tab');
      renderDashboard();
    });
  });

  const panel = document.getElementById('adminTabPanel');
  if (adminState.activeTab === 'properties') renderPropertiesTab(panel);
  else if (adminState.activeTab === 'maps') renderMapsTab(panel);
  else if (adminState.activeTab === 'regions') renderRegionsTab(panel);
  else if (adminState.activeTab === 'content') renderContentTab(panel);
  else if (adminState.activeTab === 'inquiries') renderInquiriesHubTab(panel);
  else if (adminState.activeTab === 'settings') renderSettingsTab(panel);
}

/* =========================================================
   TAB 1: PROPERTIES CRUD
   ========================================================= */
const PLOT_MAP_PRESETS = [
  { label: 'None (No 3D Plot Map)', url: '' },
  { label: 'Amausi Commercial Land — 3D Plot Map', url: '/maps/amausi-40bigha-map.html' },
  { label: 'Amausi Extended Commercial Plot — 3D Plot Map', url: '/maps/amausi-70bigha-map.html' },
  { label: 'Dehradun Chakrata Road — 3D Plot Map', url: '/maps/dehradun-20bigha-map.html' }
];

function resolveAdminPlotMapUrl(prop) {
  if (!prop) return '';
  if (prop.plot_map_url && String(prop.plot_map_url).trim()) return String(prop.plot_map_url).trim();
  const hay = `${prop.title || ''} ${prop.slug || ''} ${prop.location || ''} ${prop.city || ''}`.toLowerCase();
  if (hay.includes('chakrata') || hay.includes('dehradun') || hay.includes('prem nagar')) return '/maps/dehradun-20bigha-map.html';
  if (hay.includes('extended') || hay.includes('70')) return '/maps/amausi-70bigha-map.html';
  if (hay.includes('amausi') || hay.includes('40')) return '/maps/amausi-40bigha-map.html';
  return '';
}

function summarizePlotStates(prop) {
  const plots = prop?.plot_states?.plots;
  if (!plots || typeof plots !== 'object') return { count: 0, booked: 0, sold: 0, available: 0 };
  const vals = Object.values(plots);
  return {
    count: vals.length,
    available: vals.filter((v) => v?.status === 'available').length,
    booked: vals.filter((v) => v?.status === 'booked').length,
    sold: vals.filter((v) => v?.status === 'sold').length
  };
}

function renderPropertiesTab(panel) {
  const editingProp = adminState.editingId
    ? adminState.data.properties.find((p) => p.id === adminState.editingId)
    : null;
  const currentEditingPlotUrl = resolveAdminPlotMapUrl(editingProp);
  const hasPresetMatch = PLOT_MAP_PRESETS.some((m) => m.url === currentEditingPlotUrl);

  if (editingProp && adminState.existingPhotosLoadedForId !== editingProp.id) {
    adminState.existingPhotos = [...(editingProp.photos || [])];
    adminState.existingVideos = [...(editingProp.videos || [])];
    adminState.existingPhotosLoadedForId = editingProp.id;
  } else if (!editingProp) {
    adminState.existingPhotos = [];
    adminState.existingVideos = [];
    adminState.existingPhotosLoadedForId = null;
  }

  const filteredProps = (adminState.data.properties || []).filter((p) => {
    if (adminState.propCatFilter !== 'All' && p.category !== adminState.propCatFilter) return false;
    if (adminState.propStatusFilter === 'Live' && !p.is_published) return false;
    if (adminState.propStatusFilter === 'Draft' && p.is_published) return false;
    if (adminState.propSearch.trim()) {
      const q = adminState.propSearch.trim().toLowerCase();
      const hay = `${p.title} ${p.city} ${p.state} ${p.location} ${p.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  panel.innerHTML = `
    <div style="display:grid;gap:2rem;">
      <div class="form-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:1.25rem;">
          <div>
            <h2 style="margin:0;font-family:var(--font-display);">${editingProp ? `Edit Property #${editingProp.id}` : 'Add New Property Listing'}</h2>
            <p style="margin:0.25rem 0 0;color:var(--text-muted);font-size:0.88rem;">
              Published properties appear immediately in their respective homepage categories and regional filters.
            </p>
          </div>
          ${editingProp ? `<button type="button" id="cancelEditPropBtn" class="btn btn-outline">Cancel Edit</button>` : ''}
        </div>

        <form id="propertyForm" class="form-grid">
          <div class="form-field">
            <label class="form-label" for="propTitle">Property Title *</label>
            <input id="propTitle" name="title" class="form-input" required value="${escapeHtml(editingProp?.title || '')}" placeholder="e.g. Apex Corporate Plaza" />
          </div>
          <div class="form-field">
            <label class="form-label" for="propCategory">Category *</label>
            <select id="propCategory" name="category" class="form-select" required>
              <option value="Commercial" ${editingProp?.category === 'Commercial' ? 'selected' : ''}>Commercial</option>
              <option value="Residential" ${editingProp?.category === 'Residential' ? 'selected' : ''}>Residential</option>
              <option value="Lands" ${editingProp?.category === 'Lands' ? 'selected' : ''}>Lands / Agricultural</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="propSubType">Sub-Type / Tag</label>
            <input id="propSubType" name="sub_type" class="form-input" value="${escapeHtml(editingProp?.sub_type || '')}" placeholder="e.g. Grade-A Corporate / Agricultural Land" />
          </div>
          <div class="form-field">
            <label class="form-label" for="propPrice">Internal Admin Price (hidden on public cards) *</label>
            <input id="propPrice" name="price" class="form-input" required value="${escapeHtml(editingProp?.price || '')}" placeholder="e.g. ₹24.0 Cr (Admin-only reference)" />
          </div>
          <div class="form-field">
            <label class="form-label" for="propCity">City *</label>
            <input id="propCity" name="city" class="form-input" required value="${escapeHtml(editingProp?.city || '')}" placeholder="e.g. Noida, Lucknow, Dehradun" />
          </div>
          <div class="form-field">
            <label class="form-label" for="propState">State / Region</label>
            <input id="propState" name="state" class="form-input" value="${escapeHtml(editingProp?.state || '')}" placeholder="e.g. Uttar Pradesh, Delhi, NCR, Uttarakhand" />
          </div>
          <div class="form-field is-full">
            <label class="form-label" for="propLocation">Full Property Location *</label>
            <input id="propLocation" name="location" class="form-input" required value="${escapeHtml(editingProp?.location || '')}" placeholder="Sector / Corridor / City / State" />
          </div>
          <div class="form-field">
            <label class="form-label" for="propArea">Total Property Area *</label>
            <input id="propArea" name="total_area" class="form-input" required value="${escapeHtml(editingProp?.total_area || '')}" placeholder="e.g. 18.5 Acres / 48,500 Sq. Ft." />
          </div>
          <div class="form-field">
            <label class="form-label" for="propDim">Property Dimensions *</label>
            <input id="propDim" name="dimensions" class="form-input" required value="${escapeHtml(editingProp?.dimensions || '')}" placeholder="e.g. 220 ft Frontage × 220 ft Depth" />
          </div>
          <div class="form-field is-full">
            <label class="form-label" for="propRoad">Road Connectivity *</label>
            <input id="propRoad" name="road_connectivity" class="form-input" required value="${escapeHtml(editingProp?.road_connectivity || '')}" placeholder="e.g. Direct 45m Expressway Service Road, 300m from Metro" />
          </div>
          <div class="form-field is-full">
            <label class="form-label" for="propNearby">Nearby Important Locations *</label>
            <input id="propNearby" name="nearby_locations" class="form-input" required value="${escapeHtml(editingProp?.nearby_locations || '')}" placeholder="Airport, Metro, Highway Interchange, Hospitals, Malls..." />
          </div>
          <div class="form-field">
            <label class="form-label" for="propPlotMap">Interactive 3D Plot Map</label>
            <select id="propPlotMap" name="plot_map_url" class="form-select">
              ${PLOT_MAP_PRESETS.map(
                (m) =>
                  `<option value="${escapeHtml(m.url)}" ${currentEditingPlotUrl === m.url ? 'selected' : ''}>${escapeHtml(m.label)}</option>`
              ).join('')}
              ${
                !hasPresetMatch && currentEditingPlotUrl
                  ? `<option value="${escapeHtml(currentEditingPlotUrl)}" selected>Custom Uploaded Map (${escapeHtml(currentEditingPlotUrl)})</option>`
                  : ''
              }
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="propPlotMapFile">Or Upload New 3D Map HTML Bundle (optional)</label>
            <input id="propPlotMapFile" name="plot_map_file" type="file" accept=".html,.htm,text/html" class="form-input" style="padding:0.55rem;" />
          </div>
          <div class="form-field is-full">
            <label class="form-label" for="propDesc">Property Description *</label>
            <textarea id="propDesc" name="description" class="form-textarea" required placeholder="Detailed architectural, legal, and investment summary...">${escapeHtml(editingProp?.description || '')}</textarea>
          </div>

          <div class="form-field">
            <label class="form-label" for="propPhotos">Upload Property Photographs (Multiple)</label>
            <input id="propPhotos" name="photos" type="file" accept="image/*" multiple class="form-input" style="padding:0.55rem;" />
            <div id="existingPhotosList" class="media-chip-list">
              ${adminState.existingPhotos
                .map(
                  (url, i) => `
                <div class="media-chip-item">
                  <img src="${escapeHtml(url)}" alt="Property photo" />
                  <button type="button" class="media-chip-remove" data-remove-photo="${i}" title="Remove photo">✕</button>
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="form-field">
            <label class="form-label" for="propVideos">Upload Property Videos (MP4 / WebM / MOV)</label>
            <input id="propVideos" name="videos" type="file" accept="video/*" multiple class="form-input" style="padding:0.55rem;" />
            <div id="existingVideosList" class="media-chip-list">
              ${adminState.existingVideos
                .map(
                  (url, i) => `
                <div class="media-chip-item">
                  <video src="${escapeHtml(url)}" muted></video>
                  <button type="button" class="media-chip-remove" data-remove-video="${i}" title="Remove video">✕</button>
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="form-field is-full" style="flex-direction:row;gap:1.5rem;flex-wrap:wrap;align-items:center;">
            <label style="display:inline-flex;align-items:center;gap:0.45rem;font-weight:700;cursor:pointer;">
              <input type="checkbox" name="is_published" ${editingProp ? (editingProp.is_published ? 'checked' : '') : 'checked'} />
              Published on Live Website
            </label>
            <label style="display:inline-flex;align-items:center;gap:0.45rem;font-weight:700;cursor:pointer;">
              <input type="checkbox" name="featured" ${editingProp?.featured ? 'checked' : ''} />
              Featured Listing
            </label>
          </div>

          <div class="form-field is-full">
            <button type="submit" class="btn btn-primary" style="width:100%;">
              ${editingProp ? 'Save Property Changes' : 'Create Property Listing'}
            </button>
          </div>
        </form>
        <div id="propertyFormAlert"></div>
      </div>

      <div>
        <div class="admin-subbar">
          <h2 style="font-family:var(--font-display);margin:0;font-size:1.25rem;">All Property Listings (${filteredProps.length})</h2>
          <div style="display:flex;flex-wrap:wrap;gap:0.55rem;">
            <select id="adminPropCatFilter" class="toolbar-select" aria-label="Filter listings by category">
              <option value="All" ${adminState.propCatFilter === 'All' ? 'selected' : ''}>All Categories</option>
              <option value="Commercial" ${adminState.propCatFilter === 'Commercial' ? 'selected' : ''}>Commercial</option>
              <option value="Residential" ${adminState.propCatFilter === 'Residential' ? 'selected' : ''}>Residential</option>
              <option value="Lands" ${adminState.propCatFilter === 'Lands' ? 'selected' : ''}>Lands</option>
            </select>
            <select id="adminPropStatusFilter" class="toolbar-select" aria-label="Filter listings by publish status">
              <option value="All" ${adminState.propStatusFilter === 'All' ? 'selected' : ''}>All Statuses</option>
              <option value="Live" ${adminState.propStatusFilter === 'Live' ? 'selected' : ''}>Published Live</option>
              <option value="Draft" ${adminState.propStatusFilter === 'Draft' ? 'selected' : ''}>Unpublished Draft</option>
            </select>
            <input id="adminPropSearch" type="search" class="toolbar-input" placeholder="Search title, city..." value="${escapeHtml(adminState.propSearch)}" />
          </div>
        </div>

        <div class="admin-list-grid">
          ${
            filteredProps.length === 0
              ? `<div class="admin-item-card">No properties match the current filter.</div>`
              : filteredProps
                  .map((p) => {
                    const thumb = p.photos?.[0] || '/assets/properties/commercial-noida.jpg';
                    const propMapUrl = resolveAdminPlotMapUrl(p);
                    const pStats = summarizePlotStates(p);
                    return `
              <article class="admin-item-card">
                <div class="admin-prop-row">
                  <img src="${escapeHtml(thumb)}" alt="${escapeHtml(p.title)}" class="admin-prop-thumb" />
                  <div>
                    <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;margin-bottom:0.35rem;">
                      <span class="status-pill ${p.is_published ? 'is-live' : 'is-draft'}">${p.is_published ? 'Published Live' : 'Unpublished Draft'}</span>
                      <span class="quick-meta-chip">${escapeHtml(p.category)}</span>
                      <span class="quick-meta-chip">${escapeHtml(p.price)}</span>
                      <span class="quick-meta-chip">${p.photos?.length || 0} Photos • ${p.videos?.length || 0} Videos</span>
                      ${propMapUrl ? `<span class="quick-meta-chip" style="background:var(--light-green-soft);color:var(--green-deep);">3D Plot Map Active${pStats.count ? ` (${pStats.booked} Blue • ${pStats.sold} Red • ${pStats.available} Green saved)` : ''}</span>` : ''}
                    </div>
                    <h3 style="margin:0 0 0.25rem;font-family:var(--font-display);">${escapeHtml(p.title)}</h3>
                    <div style="font-size:0.88rem;color:var(--text-muted);margin-bottom:0.35rem;">
                      ${escapeHtml(p.location)} • <strong>${escapeHtml(p.total_area)}</strong>
                    </div>
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:0.5rem;justify-content:flex-end;">
                    ${
                      propMapUrl
                        ? `<button type="button" class="btn btn-primary" data-manage-plots="${p.id}" style="min-height:38px;padding:0.4rem 0.9rem;font-size:0.82rem;">Manage Plot Colors</button>`
                        : ''
                    }
                    <button type="button" class="btn ${p.is_published ? 'btn-outline' : 'btn-whatsapp'}" data-toggle-publish="${p.id}" data-next-state="${!p.is_published}" style="min-height:38px;padding:0.4rem 0.9rem;font-size:0.82rem;">
                      ${p.is_published ? 'Unpublish' : 'Publish Live'}
                    </button>
                    <button type="button" class="btn btn-dark" data-edit-prop="${p.id}" style="min-height:38px;padding:0.4rem 0.9rem;font-size:0.82rem;">Edit</button>
                    <button type="button" class="btn btn-outline" data-delete-prop="${p.id}" style="min-height:38px;padding:0.4rem 0.9rem;font-size:0.82rem;color:#b91c1c;border-color:#fca5a5;">Delete</button>
                  </div>
                </div>
              </article>
            `;
                  })
                  .join('')
          }
        </div>
      </div>
    </div>
  `;

  document.getElementById('adminPropCatFilter')?.addEventListener('change', (e) => {
    adminState.propCatFilter = e.target.value;
    renderPropertiesTab(panel);
  });
  document.getElementById('adminPropStatusFilter')?.addEventListener('change', (e) => {
    adminState.propStatusFilter = e.target.value;
    renderPropertiesTab(panel);
  });
  document.getElementById('adminPropSearch')?.addEventListener('input', (e) => {
    adminState.propSearch = e.target.value;
    renderPropertiesTab(panel);
  });

  document.getElementById('cancelEditPropBtn')?.addEventListener('click', () => {
    adminState.editingId = null;
    adminState.existingPhotosLoadedForId = null;
    renderPropertiesTab(panel);
  });

  panel.querySelectorAll('[data-remove-photo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-remove-photo'));
      adminState.existingPhotos.splice(idx, 1);
      btn.closest('.media-chip-item')?.remove();
    });
  });

  panel.querySelectorAll('[data-remove-video]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-remove-video'));
      adminState.existingVideos.splice(idx, 1);
      btn.closest('.media-chip-item')?.remove();
    });
  });

  document.getElementById('propertyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    fd.set('is_published', form.is_published.checked ? 'true' : 'false');
    fd.set('featured', form.featured.checked ? 'true' : 'false');
    fd.set('existing_photos', JSON.stringify(adminState.existingPhotos));
    fd.set('existing_videos', JSON.stringify(adminState.existingVideos));

    const url = editingProp ? `/api/admin/properties/${editingProp.id}` : '/api/admin/properties';
    const method = editingProp ? 'PUT' : 'POST';

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
      const res = await fetch(url, { method, body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save listing.');
      adminState.editingId = null;
      adminState.existingPhotosLoadedForId = null;
      await loadDashboard();
    } catch (err) {
      showToast('propertyFormAlert', err.message, true);
      btn.disabled = false;
      btn.textContent = editingProp ? 'Save Property Changes' : 'Create Property Listing';
    }
  });

  panel.querySelectorAll('[data-toggle-publish]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-toggle-publish');
      const is_published = btn.getAttribute('data-next-state') === 'true';
      await fetch(`/api/admin/properties/${id}/publish`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_published })
      });
      await loadDashboard();
    });
  });

  panel.querySelectorAll('[data-edit-prop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      adminState.editingId = Number(btn.getAttribute('data-edit-prop'));
      adminState.existingPhotosLoadedForId = null;
      renderPropertiesTab(panel);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  panel.querySelectorAll('[data-manage-plots]').forEach((btn) => {
    btn.addEventListener('click', () => {
      adminState.managingPlotsPropId = Number(btn.getAttribute('data-manage-plots'));
      adminState.activeTab = 'maps';
      renderDashboard();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  panel.querySelectorAll('[data-delete-prop]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-delete-prop');
      if (!confirm('Delete this property listing permanently?')) return;
      await fetch(`/api/admin/properties/${id}`, { method: 'DELETE' });
      await loadDashboard();
    });
  });
}

/* =========================================================
   DEDICATED TAB: ALL 3D PLOT MAPS (STATUS COLORS ONLY)
   ========================================================= */
function renderMapsTab(panel) {
  const mappedProps = (adminState.data.properties || []).filter((p) => Boolean(resolveAdminPlotMapUrl(p)));
  const activeProp =
    mappedProps.find((p) => p.id === adminState.managingPlotsPropId) || mappedProps[0] || null;
  if (activeProp) {
    adminState.managingPlotsPropId = activeProp.id;
  }
  const activeMapUrl = resolveAdminPlotMapUrl(activeProp);

  panel.innerHTML = `
    <div style="display:grid;gap:1.5rem;">
      <div class="form-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:1rem;">
          <div>
            <h2 style="margin:0;font-family:var(--font-display);">All 3D Plot Maps (${mappedProps.length})</h2>
            <p style="margin:0.25rem 0 0;color:var(--text-muted);font-size:0.88rem;">
              किसी भी मैप को चुनें और प्लॉट नंबर पर क्लिक करके उसका रंग/स्टेटस बदलें (Green: Available • Blue: Booked • Red: Sold)।
            </p>
          </div>
          <button type="button" id="refreshMapsStateBtn" class="btn btn-outline" style="min-height:38px;padding:0.45rem 0.9rem;font-size:0.84rem;">Refresh Status ✓</button>
        </div>

        ${
          mappedProps.length === 0
            ? `<div class="admin-item-card">No properties have a 3D Plot Map assigned yet. Go to <strong>Properties</strong> and assign or upload an HTML map bundle.</div>`
            : `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:0.9rem;">
            ${mappedProps
              .map((p) => {
                const isSelected = activeProp && p.id === activeProp.id;
                const pStats = summarizePlotStates(p);
                return `
                  <button
                    type="button"
                    data-select-admin-map="${p.id}"
                    class="admin-item-card"
                    style="text-align:left;cursor:pointer;border:${isSelected ? '2px solid var(--electric-purple)' : '1px solid var(--border-subtle)'};background:${isSelected ? 'rgba(124, 58, 237, 0.06)' : 'var(--surface-white)'};"
                  >
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.35rem;">
                      <span class="status-pill ${p.is_published ? 'is-live' : 'is-draft'}">${p.is_published ? 'Live' : 'Draft'}</span>
                      ${isSelected ? `<span class="quick-meta-chip" style="background:var(--electric-purple);color:#fff;">Active Map</span>` : ''}
                    </div>
                    <strong style="display:block;font-family:var(--font-display);font-size:1.02rem;color:var(--surface-ink);margin-bottom:0.2rem;">${escapeHtml(p.title)}</strong>
                    <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:0.45rem;">${escapeHtml(p.city || p.location)}</div>
                    <div style="display:flex;flex-wrap:wrap;gap:0.35rem;font-size:0.76rem;">
                      <span class="quick-meta-chip" style="background:rgba(34,197,94,0.14);color:#15803d;">${pStats.booked || pStats.sold ? `${pStats.booked} Blue • ${pStats.sold} Red` : 'All Green (Available)'}</span>
                    </div>
                  </button>
                `;
              })
              .join('')}
          </div>
        `
        }
      </div>

      ${
        activeProp && activeMapUrl
          ? `
        <div class="form-card" style="border:2px solid var(--electric-purple);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:0.9rem;">
            <div>
              <span class="quick-meta-chip" style="background:var(--light-green-soft);color:var(--green-deep);">Live Supabase Plot Sync ✓</span>
              <h2 style="margin:0.35rem 0 0;font-family:var(--font-display);">${escapeHtml(activeProp.title)}</h2>
              <p style="margin:0.25rem 0 0;color:var(--text-muted);font-size:0.86rem;">
                सिर्फ़ प्लॉट नंबर पर क्लिक करें और उसका रंग बदलें — <strong>Green: Available</strong>, <strong>Blue: Booked</strong>, या <strong>Red: Sold</strong>।
              </p>
            </div>
          </div>
          <iframe
            src="${escapeHtml(`${activeMapUrl}${activeMapUrl.includes('?') ? '&' : '?'}admin=1&propertyId=${encodeURIComponent(activeProp.id)}`)}"
            title="Admin 3D Plot Color Manager"
            style="width:100%;height:760px;border:1px solid var(--border-subtle);border-radius:14px;background:#0f172a;display:block;"
          ></iframe>
        </div>
      `
          : ''
      }
    </div>
  `;

  panel.querySelectorAll('[data-select-admin-map]').forEach((btn) => {
    btn.addEventListener('click', () => {
      adminState.managingPlotsPropId = Number(btn.getAttribute('data-select-admin-map'));
      renderMapsTab(panel);
    });
  });

  document.getElementById('refreshMapsStateBtn')?.addEventListener('click', async () => {
    await loadDashboard();
  });
}

/* =========================================================
   TAB 2: LOCATION FILTERS CRUD
   ========================================================= */
function countMatchesForRegion(region) {
  const props = adminState.data.properties || [];
  if (region.is_all_regions) return props.filter((p) => p.is_published).length;
  const keywords = String(region.keywords || '')
    .split(',')
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  return props.filter((p) => {
    if (!p.is_published) return false;
    const hay = `${p.state || ''} ${p.city || ''} ${p.location || ''}`.toLowerCase();
    return keywords.length ? keywords.some((kw) => hay.includes(kw)) : hay.includes(region.name.toLowerCase());
  }).length;
}

function renderRegionsTab(panel) {
  const regions = adminState.data.regions || [];
  const editingReg = adminState.editingRegionId
    ? regions.find((r) => r.id === adminState.editingRegionId)
    : null;

  panel.innerHTML = `
    <div style="display:grid;gap:2rem;">
      <div class="form-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:1.25rem;">
          <div>
            <h2 style="margin:0;font-family:var(--font-display);">${editingReg ? `Edit Location Filter: ${escapeHtml(editingReg.name)}` : 'Add New Location Filter'}</h2>
            <p style="margin:0.25rem 0 0;color:var(--text-muted);font-size:0.88rem;">
              Location filters power the pill buttons inside the <strong>All Verified Properties</strong> toolbar and Step 2 of the <strong>AI Property Match Quiz</strong>. Comma-separated keywords match each property's city, state, or location.
            </p>
          </div>
          ${editingReg ? `<button type="button" id="cancelEditRegionBtn" class="btn btn-outline">Cancel Edit</button>` : ''}
        </div>

        <form id="regionForm" class="form-grid">
          <div class="form-field">
            <label class="form-label" for="regName">Location Tag Name *</label>
            <input id="regName" name="name" class="form-input" required value="${escapeHtml(editingReg?.name || '')}" placeholder="e.g. Rajasthan, Maharashtra, Uttar Pradesh" />
          </div>
          <div class="form-field">
            <label class="form-label" for="regOrder">Display Order</label>
            <input id="regOrder" name="display_order" type="number" class="form-input" value="${escapeHtml(String(editingReg?.display_order ?? regions.length + 1))}" />
          </div>
          <div class="form-field is-full">
            <label class="form-label" for="regKeywords">Matching Cities / Keywords (comma-separated)</label>
            <input id="regKeywords" name="keywords" class="form-input" value="${escapeHtml(editingReg?.keywords || '')}" placeholder="e.g. jaipur, udaipur, jodhpur, rajasthan (leave blank if 'Show All Regions' is checked)" />
          </div>
          <div class="form-field is-full" style="flex-direction:row;gap:1.5rem;flex-wrap:wrap;align-items:center;">
            <label style="display:inline-flex;align-items:center;gap:0.45rem;font-weight:700;cursor:pointer;">
              <input type="checkbox" name="is_active" ${editingReg ? (editingReg.is_active ? 'checked' : '') : 'checked'} />
              Active on Live Website
            </label>
            <label style="display:inline-flex;align-items:center;gap:0.45rem;font-weight:700;cursor:pointer;">
              <input type="checkbox" name="is_all_regions" ${editingReg?.is_all_regions ? 'checked' : ''} />
              Acts as "All Regions" Filter (shows all listings)
            </label>
          </div>
          <div class="form-field is-full">
            <button type="submit" class="btn btn-primary" style="width:100%;">
              ${editingReg ? 'Save Location Filter' : 'Create Location Filter'}
            </button>
          </div>
        </form>
        <div id="regionFormAlert"></div>
      </div>

      <div>
        <h2 style="font-family:var(--font-display);margin:0 0 1rem;">Configured Location Filters (${regions.length})</h2>
        <div class="admin-list-grid">
          ${
            regions.length === 0
              ? `<div class="admin-item-card">No location filters configured yet.</div>`
              : regions
                  .map(
                    (r) => `
              <article class="admin-item-card">
                <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;align-items:center;">
                  <div>
                    <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;margin-bottom:0.35rem;">
                      <span class="status-pill ${r.is_active ? 'is-live' : 'is-draft'}">${r.is_active ? 'Active' : 'Hidden'}</span>
                      <span class="quick-meta-chip">Order #${r.display_order}</span>
                      <span class="quick-meta-chip">Matches ${countMatchesForRegion(r)} Live Listings</span>
                      ${r.is_all_regions ? `<span class="quick-meta-chip">All-India ("All" Pill)</span>` : ''}
                    </div>
                    <h3 style="margin:0 0 0.25rem;font-family:var(--font-display);">${escapeHtml(r.name)}</h3>
                    <div style="font-size:0.86rem;color:var(--text-muted);">
                      ${r.is_all_regions ? 'Matches all published properties across India.' : `Keywords: ${escapeHtml(r.keywords || r.name)}`}
                    </div>
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                    <button type="button" class="btn ${r.is_active ? 'btn-outline' : 'btn-whatsapp'}" data-toggle-region="${r.id}" data-next-active="${!r.is_active}" style="min-height:38px;padding:0.4rem 0.9rem;font-size:0.82rem;">
                      ${r.is_active ? 'Hide' : 'Activate'}
                    </button>
                    <button type="button" class="btn btn-dark" data-edit-region="${r.id}" style="min-height:38px;padding:0.4rem 0.9rem;font-size:0.82rem;">Edit</button>
                    <button type="button" class="btn btn-outline" data-delete-region="${r.id}" style="min-height:38px;padding:0.4rem 0.9rem;font-size:0.82rem;color:#b91c1c;border-color:#fca5a5;">Delete</button>
                  </div>
                </div>
              </article>
            `
                  )
                  .join('')
          }
        </div>
      </div>
    </div>
  `;

  document.getElementById('cancelEditRegionBtn')?.addEventListener('click', () => {
    adminState.editingRegionId = null;
    renderRegionsTab(panel);
  });

  document.getElementById('regionForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const payload = {
      name: form.name.value,
      display_order: Number(form.display_order.value || 1),
      keywords: form.keywords.value,
      is_active: form.is_active.checked,
      is_all_regions: form.is_all_regions.checked
    };
    const url = editingReg ? `/api/admin/regions/${editingReg.id}` : '/api/admin/regions';
    const method = editingReg ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save location filter.');
      adminState.editingRegionId = null;
      await loadDashboard();
    } catch (err) {
      showToast('regionFormAlert', err.message, true);
    }
  });

  panel.querySelectorAll('[data-toggle-region]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-toggle-region');
      const is_active = btn.getAttribute('data-next-active') === 'true';
      await fetch(`/api/admin/regions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active })
      });
      await loadDashboard();
    });
  });

  panel.querySelectorAll('[data-edit-region]').forEach((btn) => {
    btn.addEventListener('click', () => {
      adminState.editingRegionId = Number(btn.getAttribute('data-edit-region'));
      renderRegionsTab(panel);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  panel.querySelectorAll('[data-delete-region]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-delete-region');
      if (!confirm('Delete this location filter?')) return;
      await fetch(`/api/admin/regions/${id}`, { method: 'DELETE' });
      await loadDashboard();
    });
  });
}

/* =========================================================
   TAB 3: SITE CONTENT & TOP TAGLINE CMS
   ========================================================= */
function renderContentTab(panel) {
  const s = adminState.data.settings || {};

  panel.innerHTML = `
    <div class="form-card">
      <div style="margin-bottom:1.25rem;">
        <h2 style="margin:0;font-family:var(--font-display);">Top Tagline &amp; Dynamic Website Content</h2>
        <p style="margin:0.25rem 0 0;color:var(--text-muted);font-size:0.9rem;">
          Customize the centered top tagline badge, category squares copy, AI Property Finder banner, Joint Venture messaging, Commission policy, and footer/social links in real time.
        </p>
      </div>

      <form id="contentCmsForm" class="form-grid">
        <div class="form-field is-full">
          <h3 style="margin:0;font-family:var(--font-display);font-size:1.1rem;color:var(--electric-purple);">1. Centered Top Tagline Badge</h3>
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsHeroPrefix">Tagline Black Prefix *</label>
          <input id="cmsHeroPrefix" name="hero_headline_prefix" class="form-input" required value="${escapeHtml(s.hero_headline_prefix || 'Where Lands Meets')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsHeroHighlight">Tagline Electric Purple Word *</label>
          <input id="cmsHeroHighlight" name="hero_headline_highlight" class="form-input" required value="${escapeHtml(s.hero_headline_highlight || 'Opportunity')}" />
        </div>

        <hr class="cms-section-divider form-field is-full" />

        <div class="form-field is-full">
          <h3 style="margin:0;font-family:var(--font-display);font-size:1.1rem;color:var(--electric-purple);">2. Select a Property Category Section</h3>
        </div>
        <div class="form-field is-full">
          <label class="form-label" for="cmsCatHeading">Categories Section Heading</label>
          <input id="cmsCatHeading" name="categories_heading" class="form-input" value="${escapeHtml(s.categories_heading || 'Select a Property Category')}" />
        </div>
        <div class="form-field is-full">
          <label class="form-label" for="cmsCatSub">Categories Section Subtitle</label>
          <textarea id="cmsCatSub" name="categories_subtitle" class="form-textarea" style="min-height:80px;">${escapeHtml(s.categories_subtitle || '')}</textarea>
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsComTitle">Commercial Square Title</label>
          <input id="cmsComTitle" name="cat_commercial_title" class="form-input" value="${escapeHtml(s.cat_commercial_title || 'Commercial Properties')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsComDesc">Commercial Square Description</label>
          <input id="cmsComDesc" name="cat_commercial_desc" class="form-input" value="${escapeHtml(s.cat_commercial_desc || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsResTitle">Residential Square Title</label>
          <input id="cmsResTitle" name="cat_residential_title" class="form-input" value="${escapeHtml(s.cat_residential_title || 'Residential Properties')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsResDesc">Residential Square Description</label>
          <input id="cmsResDesc" name="cat_residential_desc" class="form-input" value="${escapeHtml(s.cat_residential_desc || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsLandTitle">Lands Square Title</label>
          <input id="cmsLandTitle" name="cat_lands_title" class="form-input" value="${escapeHtml(s.cat_lands_title || 'Lands (Including Agricultural Land)')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsLandDesc">Lands Square Description</label>
          <input id="cmsLandDesc" name="cat_lands_desc" class="form-input" value="${escapeHtml(s.cat_lands_desc || '')}" />
        </div>

        <hr class="cms-section-divider form-field is-full" />

        <div class="form-field is-full">
          <h3 style="margin:0;font-family:var(--font-display);font-size:1.1rem;color:var(--electric-purple);">3. AI Property Finder Banner</h3>
        </div>
        <div class="form-field is-full">
          <label class="form-label" for="cmsAiHeading">AI Finder Banner Heading</label>
          <input id="cmsAiHeading" name="ai_card_heading" class="form-input" value="${escapeHtml(s.ai_card_heading || 'Need help picking the best property from our listings?')}" />
        </div>
        <div class="form-field is-full">
          <label class="form-label" for="cmsAiSub">AI Finder Banner Subtitle</label>
          <textarea id="cmsAiSub" name="ai_card_sub" class="form-textarea" style="min-height:72px;">${escapeHtml(s.ai_card_sub || 'Answer 5 quick questions on property category, region, size & connectivity and get instant AI-ranked matches.')}</textarea>
        </div>

        <hr class="cms-section-divider form-field is-full" />

        <div class="form-field is-full">
          <h3 style="margin:0;font-family:var(--font-display);font-size:1.1rem;color:var(--electric-purple);">4. Joint Venture &amp; Commission Policy</h3>
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsJvKicker">JV Kicker</label>
          <input id="cmsJvKicker" name="jv_kicker" class="form-input" value="${escapeHtml(s.jv_kicker || 'Strategic Collaborations')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsJvHeading">JV Section Heading</label>
          <input id="cmsJvHeading" name="jv_heading" class="form-input" value="${escapeHtml(s.jv_heading || 'Joint Venture (JV) Opportunities')}" />
        </div>
        <div class="form-field is-full">
          <label class="form-label" for="cmsJvSub">JV Section Subtitle</label>
          <textarea id="cmsJvSub" name="jv_subtitle" class="form-textarea" style="min-height:76px;">${escapeHtml(s.jv_subtitle || '')}</textarea>
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsCommHeading">Commission Heading</label>
          <input id="cmsCommHeading" name="commission_heading" class="form-input" value="${escapeHtml(s.commission_heading || 'WE CHARGE 2%')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsTagline">Brand Tagline (Footer)</label>
          <input id="cmsTagline" name="company_tagline" class="form-input" value="${escapeHtml(s.company_tagline || 'Where lands Meets Opportunity.')}" />
        </div>
        <div class="form-field is-full">
          <label class="form-label" for="cmsCommDesc">Commission Policy Description</label>
          <textarea id="cmsCommDesc" name="commission_description" class="form-textarea" style="min-height:80px;">${escapeHtml(s.commission_description || '')}</textarea>
        </div>

        <hr class="cms-section-divider form-field is-full" />

        <div class="form-field is-full">
          <h3 style="margin:0;font-family:var(--font-display);font-size:1.1rem;color:var(--electric-purple);">5. Footer &amp; Social Media Links</h3>
        </div>
        <div class="form-field is-full">
          <label class="form-label" for="cmsFooterAbout">Footer About Copy</label>
          <textarea id="cmsFooterAbout" name="footer_about" class="form-textarea" style="min-height:76px;">${escapeHtml(s.footer_about || '')}</textarea>
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsFacebook">Facebook URL</label>
          <input id="cmsFacebook" name="social_facebook" class="form-input" value="${escapeHtml(s.social_facebook || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsInstagram">Instagram URL</label>
          <input id="cmsInstagram" name="social_instagram" class="form-input" value="${escapeHtml(s.social_instagram || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsX">X (Twitter) URL</label>
          <input id="cmsX" name="social_x" class="form-input" value="${escapeHtml(s.social_x || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="cmsYoutube">YouTube URL</label>
          <input id="cmsYoutube" name="social_youtube" class="form-input" value="${escapeHtml(s.social_youtube || '')}" />
        </div>

        <div class="form-field is-full">
          <button type="submit" class="btn btn-primary" style="width:100%;">Publish Content Updates to Live Website</button>
        </div>
      </form>
      <div id="contentCmsAlert"></div>
    </div>
  `;

  document.getElementById('contentCmsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const payload = Object.fromEntries(new FormData(form).entries());

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update site content.');
      adminState.data.settings = data.settings;
      showToast('contentCmsAlert', 'All site content updates are now live!');
    } catch (err) {
      showToast('contentCmsAlert', err.message, true);
    }
  });
}

/* =========================================================
   TAB 4: CONTACT & ALL INQUIRIES HUB (FULL CRUD)
   ========================================================= */
function renderInquiriesHubTab(panel) {
  const sub = adminState.inquirySubTab;
  const { contactEnquiries = [], findEnquiries = [], sellSubmissions = [], jvEnquiries = [] } = adminState.data;

  panel.innerHTML = `
    <div>
      <div class="admin-subbar">
        <div class="toolbar-tabs">
          <button type="button" class="filter-pill ${sub === 'contact' ? 'is-active' : ''}" data-inq-sub="contact">Contact Messages (${contactEnquiries.length})</button>
          <button type="button" class="filter-pill ${sub === 'find' ? 'is-active' : ''}" data-inq-sub="find">Find Property (${findEnquiries.length})</button>
          <button type="button" class="filter-pill ${sub === 'sell' ? 'is-active' : ''}" data-inq-sub="sell">Sell Property (${sellSubmissions.length})</button>
          <button type="button" class="filter-pill ${sub === 'jv' ? 'is-active' : ''}" data-inq-sub="jv">JV Enquiries (${jvEnquiries.length})</button>
        </div>
        <button type="button" id="toggleCreateInquiryBtn" class="btn btn-primary" style="min-height:40px;padding:0.45rem 1rem;font-size:0.84rem;">
          ${adminState.showCreateInquiry ? 'Close Log Form' : '+ Log New Inquiry'}
        </button>
      </div>

      ${adminState.showCreateInquiry ? renderCreateInquiryForm(sub) : ''}
      <div id="inquiriesSubPanel"></div>
    </div>
  `;

  panel.querySelectorAll('[data-inq-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      adminState.inquirySubTab = btn.getAttribute('data-inq-sub');
      adminState.showCreateInquiry = false;
      renderInquiriesHubTab(panel);
    });
  });

  document.getElementById('toggleCreateInquiryBtn')?.addEventListener('click', () => {
    adminState.showCreateInquiry = !adminState.showCreateInquiry;
    renderInquiriesHubTab(panel);
  });

  bindCreateInquiryForm(sub);

  const subPanel = document.getElementById('inquiriesSubPanel');
  if (sub === 'sell') renderSellSubmissionsList(subPanel);
  else renderGenericEnquiriesList(subPanel, sub);
}

function renderCreateInquiryForm(type) {
  if (type === 'contact') {
    return `
      <div class="form-card" style="margin-bottom:1.25rem;">
        <h3 style="margin:0 0 0.85rem;font-family:var(--font-display);">Log New Contact Inquiry</h3>
        <form id="createInquiryForm" class="form-grid">
          <div class="form-field"><label class="form-label">Name *</label><input name="name" class="form-input" required /></div>
          <div class="form-field"><label class="form-label">Phone / WhatsApp *</label><input name="phone_or_whatsapp" class="form-input" required /></div>
          <div class="form-field"><label class="form-label">Email</label><input name="email" type="email" class="form-input" /></div>
          <div class="form-field"><label class="form-label">Subject</label><input name="subject" class="form-input" value="Inbound Call / WhatsApp" /></div>
          <div class="form-field is-full"><label class="form-label">Message *</label><textarea name="message" class="form-textarea" style="min-height:80px;" required></textarea></div>
          <div class="form-field is-full"><button type="submit" class="btn btn-primary">Save Contact Inquiry</button></div>
        </form>
        <div id="createInqAlert"></div>
      </div>
    `;
  }
  if (type === 'find') {
    return `
      <div class="form-card" style="margin-bottom:1.25rem;">
        <h3 style="margin:0 0 0.85rem;font-family:var(--font-display);">Log New Buyer Requirement</h3>
        <form id="createInquiryForm" class="form-grid">
          <div class="form-field"><label class="form-label">Buyer / Company Name *</label><input name="buyer_name" class="form-input" required /></div>
          <div class="form-field"><label class="form-label">Required Area *</label><input name="required_area" class="form-input" required /></div>
          <div class="form-field"><label class="form-label">Preferred Location *</label><input name="preferred_location" class="form-input" required /></div>
          <div class="form-field"><label class="form-label">Property Type *</label>
            <select name="property_type" class="form-select"><option>Commercial</option><option>Residential</option><option>Agricultural</option></select>
          </div>
          <div class="form-field"><label class="form-label">WhatsApp Number *</label><input name="whatsapp_number" class="form-input" required /></div>
          <div class="form-field"><label class="form-label">Admin Notes</label><input name="admin_notes" class="form-input" /></div>
          <div class="form-field is-full"><label class="form-label">Additional Requirements</label><textarea name="additional_requirements" class="form-textarea" style="min-height:76px;"></textarea></div>
          <div class="form-field is-full"><button type="submit" class="btn btn-primary">Save Buyer Requirement</button></div>
        </form>
        <div id="createInqAlert"></div>
      </div>
    `;
  }
  if (type === 'sell') {
    return `
      <div class="form-card" style="margin-bottom:1.25rem;">
        <h3 style="margin:0 0 0.85rem;font-family:var(--font-display);">Log New Seller Submission</h3>
        <form id="createInquiryForm" class="form-grid">
          <div class="form-field"><label class="form-label">Seller Name *</label><input name="seller_name" class="form-input" required /></div>
          <div class="form-field"><label class="form-label">Property Area *</label><input name="property_area" class="form-input" required /></div>
          <div class="form-field"><label class="form-label">Property Location *</label><input name="property_location" class="form-input" required /></div>
          <div class="form-field"><label class="form-label">Property Type *</label>
            <select name="property_type" class="form-select"><option>Commercial</option><option>Residential</option><option>Agricultural</option></select>
          </div>
          <div class="form-field"><label class="form-label">Dispute Status *</label>
            <select name="dispute_status" class="form-select"><option>Clear Title / No Dispute</option><option>Minor Documentation Pending</option><option>Under Resolution / Litigation</option></select>
          </div>
          <div class="form-field"><label class="form-label">WhatsApp Number *</label><input name="whatsapp_number" class="form-input" required /></div>
          <div class="form-field is-full"><label class="form-label">Additional Details</label><textarea name="additional_details" class="form-textarea" style="min-height:76px;"></textarea></div>
          <div class="form-field is-full"><button type="submit" class="btn btn-primary">Save Seller Submission</button></div>
        </form>
        <div id="createInqAlert"></div>
      </div>
    `;
  }
  return `
    <div class="form-card" style="margin-bottom:1.25rem;">
      <h3 style="margin:0 0 0.85rem;font-family:var(--font-display);">Log New Joint Venture Inquiry</h3>
      <form id="createInquiryForm" class="form-grid">
        <div class="form-field"><label class="form-label">Name / Company *</label><input name="name_company" class="form-input" required /></div>
        <div class="form-field"><label class="form-label">Contact Number *</label><input name="contact_number" class="form-input" required /></div>
        <div class="form-field"><label class="form-label">Location *</label><input name="location" class="form-input" required /></div>
        <div class="form-field"><label class="form-label">Land Area *</label><input name="land_area" class="form-input" required /></div>
        <div class="form-field is-full"><label class="form-label">Type of JV Opportunity</label>
          <select name="jv_type" class="form-select">
            <option>Landowner Seeking Developer (JV)</option>
            <option>Developer Seeking Land for Residential Township</option>
            <option>Commercial / IT Park Co-Development</option>
            <option>Industrial / Logistics Park JV</option>
            <option>Institutional / Capital Investor Partnership</option>
          </select>
        </div>
        <div class="form-field is-full"><label class="form-label">Additional Details</label><textarea name="additional_details" class="form-textarea" style="min-height:76px;"></textarea></div>
        <div class="form-field is-full"><button type="submit" class="btn btn-primary">Save JV Inquiry</button></div>
      </form>
      <div id="createInqAlert"></div>
    </div>
  `;
}

function bindCreateInquiryForm(type) {
  const form = document.getElementById('createInquiryForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(form).entries());
    try {
      const res = await fetch(`/api/admin/enquiries/${type}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to log inquiry.');
      adminState.showCreateInquiry = false;
      await loadDashboard();
    } catch (err) {
      showToast('createInqAlert', err.message, true);
    }
  });
}

function renderSellSubmissionsList(panel) {
  const list = adminState.data.sellSubmissions || [];
  const statuses = ['Pending Verification', 'Under Review', 'Verified', 'Listed', 'Declined'];

  panel.innerHTML = `
    <div class="admin-list-grid">
      ${
        list.length === 0
          ? `<div class="admin-item-card">No seller property submissions yet.</div>`
          : list
              .map(
                (item) => `
        <article class="admin-item-card" data-enq-card="sell-${item.id}">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;align-items:center;">
            <div>
              <span class="quick-meta-chip">FMV-SELL-${String(item.id).padStart(4, '0')}</span>
              <strong style="font-size:1.08rem;margin-left:0.4rem;">${escapeHtml(item.seller_name)}</strong>
              <span style="color:var(--text-muted);font-size:0.84rem;margin-left:0.5rem;">${escapeHtml(item.created_at)}</span>
            </div>
            <span class="status-pill ${item.status === 'Verified' || item.status === 'Listed' ? 'is-live' : 'is-draft'}">${escapeHtml(item.status)}</span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0.6rem;font-size:0.88rem;">
            <div><strong>Type:</strong> ${escapeHtml(item.property_type)}</div>
            <div><strong>Area:</strong> ${escapeHtml(item.property_area)}</div>
            <div><strong>Location:</strong> ${escapeHtml(item.property_location)}</div>
            <div><strong>Dispute Status:</strong> ${escapeHtml(item.dispute_status)}</div>
            <div><strong>WhatsApp:</strong> ${escapeHtml(item.whatsapp_number)}</div>
          </div>

          ${item.additional_details ? `<div style="font-size:0.88rem;color:var(--text-muted);background:var(--bg-cream);padding:0.7rem;border-radius:10px;">${escapeHtml(item.additional_details)}</div>` : ''}

          ${
            item.photos?.length
              ? `<div class="media-chip-list">
                  ${item.photos
                    .map(
                      (src) => `<a href="${escapeHtml(src)}" target="_blank" rel="noopener noreferrer" class="media-chip-item"><img src="${escapeHtml(src)}" alt="Seller upload" /></a>`
                    )
                    .join('')}
                 </div>`
              : ''
          }

          <div style="display:flex;flex-wrap:wrap;gap:0.65rem;align-items:center;padding-top:0.5rem;border-top:1px solid var(--border-subtle);">
            <select class="toolbar-select" data-enq-status="sell-${item.id}">
              ${statuses.map((s) => `<option value="${s}" ${item.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
            <input class="toolbar-input" style="flex:1;min-width:180px;" placeholder="Admin verification notes..." value="${escapeHtml(item.admin_notes || '')}" data-enq-notes="sell-${item.id}" />
            <button type="button" class="btn btn-dark" data-save-enq="sell" data-enq-id="${item.id}" style="min-height:40px;padding:0.45rem 0.95rem;font-size:0.83rem;">Save Status</button>
            <button type="button" class="btn btn-primary" data-convert-sell="${item.id}" style="min-height:40px;padding:0.45rem 0.95rem;font-size:0.83rem;">Create Draft Listing</button>
            <button type="button" class="btn btn-outline" data-del-enq="sell" data-enq-id="${item.id}" style="min-height:40px;padding:0.45rem 0.9rem;font-size:0.83rem;color:#b91c1c;">Delete</button>
          </div>
        </article>
      `
              )
              .join('')
      }
    </div>
  `;

  bindEnquiryActions(panel);

  panel.querySelectorAll('[data-convert-sell]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-convert-sell');
      btn.disabled = true;
      btn.textContent = 'Creating Draft...';
      const res = await fetch(`/api/admin/sell-to-property/${id}`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.property) {
        adminState.activeTab = 'properties';
        adminState.editingId = data.property.id;
        adminState.existingPhotosLoadedForId = null;
        await loadDashboard();
      }
    });
  });
}

function renderGenericEnquiriesList(panel, type) {
  const configs = {
    find: {
      items: adminState.data.findEnquiries || [],
      statuses: ['New', 'In Review', 'Matched', 'Contacted', 'Closed'],
      renderFields: (it) => `
        <div><strong>Buyer / Company:</strong> ${escapeHtml(it.buyer_name)}</div>
        <div><strong>Property Type:</strong> ${escapeHtml(it.property_type)}</div>
        <div><strong>Required Area:</strong> ${escapeHtml(it.required_area)}</div>
        <div><strong>Preferred Location:</strong> ${escapeHtml(it.preferred_location)}</div>
        <div><strong>WhatsApp:</strong> ${escapeHtml(it.whatsapp_number)}</div>
      `,
      noteText: (it) => it.additional_requirements
    },
    jv: {
      items: adminState.data.jvEnquiries || [],
      statuses: ['New', 'In Discussion', 'Site Evaluation', 'Closed'],
      renderFields: (it) => `
        <div><strong>Name / Company:</strong> ${escapeHtml(it.name_company)}</div>
        <div><strong>Contact:</strong> ${escapeHtml(it.contact_number)}</div>
        <div><strong>Location:</strong> ${escapeHtml(it.location)}</div>
        <div><strong>Land Area / Req:</strong> ${escapeHtml(it.land_area)}</div>
        <div><strong>JV Opportunity:</strong> ${escapeHtml(it.jv_type)}</div>
      `,
      noteText: (it) => it.additional_details
    },
    contact: {
      items: adminState.data.contactEnquiries || [],
      statuses: ['New', 'Replied', 'Closed'],
      renderFields: (it) => `
        <div><strong>Name:</strong> ${escapeHtml(it.name)}</div>
        <div><strong>Phone / WhatsApp:</strong> ${escapeHtml(it.phone_or_whatsapp)}</div>
        <div><strong>Email:</strong> ${escapeHtml(it.email || '—')}</div>
        <div><strong>Subject:</strong> ${escapeHtml(it.subject)}</div>
      `,
      noteText: (it) => it.message
    }
  };

  const cfg = configs[type];
  panel.innerHTML = `
    <div class="admin-list-grid">
      ${
        cfg.items.length === 0
          ? `<div class="admin-item-card">No entries recorded yet.</div>`
          : cfg.items
              .map(
                (it) => `
        <article class="admin-item-card">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;align-items:center;">
            <div>
              <span class="quick-meta-chip">FMV-${type.toUpperCase()}-${String(it.id).padStart(4, '0')}</span>
              <span style="color:var(--text-muted);font-size:0.84rem;margin-left:0.5rem;">${escapeHtml(it.created_at)}</span>
            </div>
            <span class="status-pill ${it.status === 'Closed' || it.status === 'Matched' || it.status === 'Replied' ? 'is-live' : 'is-draft'}">${escapeHtml(it.status)}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:0.65rem;font-size:0.88rem;">
            ${cfg.renderFields(it)}
          </div>
          ${cfg.noteText(it) ? `<div style="font-size:0.88rem;color:var(--text-muted);background:var(--bg-cream);padding:0.7rem;border-radius:10px;">${escapeHtml(cfg.noteText(it))}</div>` : ''}
          <div style="display:flex;flex-wrap:wrap;gap:0.65rem;align-items:center;padding-top:0.5rem;border-top:1px solid var(--border-subtle);">
            <select class="toolbar-select" data-enq-status="${type}-${it.id}">
              ${cfg.statuses.map((s) => `<option value="${s}" ${it.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
            <input class="toolbar-input" style="flex:1;min-width:180px;" placeholder="Internal admin notes..." value="${escapeHtml(it.admin_notes || '')}" data-enq-notes="${type}-${it.id}" />
            <button type="button" class="btn btn-dark" data-save-enq="${type}" data-enq-id="${it.id}" style="min-height:40px;padding:0.45rem 0.95rem;font-size:0.83rem;">Save Update</button>
            <button type="button" class="btn btn-outline" data-del-enq="${type}" data-enq-id="${it.id}" style="min-height:40px;padding:0.45rem 0.9rem;font-size:0.83rem;color:#b91c1c;">Delete</button>
          </div>
        </article>
      `
              )
              .join('')
      }
    </div>
  `;

  bindEnquiryActions(panel);
}

function bindEnquiryActions(panel) {
  panel.querySelectorAll('[data-save-enq]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const type = btn.getAttribute('data-save-enq');
      const id = btn.getAttribute('data-enq-id');
      const status = panel.querySelector(`[data-enq-status="${type}-${id}"]`)?.value;
      const admin_notes = panel.querySelector(`[data-enq-notes="${type}-${id}"]`)?.value || '';
      btn.textContent = 'Saving...';
      await fetch(`/api/admin/enquiries/${type}/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, admin_notes })
      });
      await loadDashboard();
    });
  });

  panel.querySelectorAll('[data-del-enq]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const type = btn.getAttribute('data-del-enq');
      const id = btn.getAttribute('data-del-enq') ? btn.getAttribute('data-enq-id') : null;
      if (!confirm('Delete this inquiry record?')) return;
      await fetch(`/api/admin/enquiries/${type}/${id}`, { method: 'DELETE' });
      await loadDashboard();
    });
  });
}

/* =========================================================
   TAB 5: WHATSAPP & SECURITY SETTINGS
   ========================================================= */
function renderSettingsTab(panel) {
  const s = adminState.data.settings || {};
  panel.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:1.5rem;">
      <div class="form-card">
        <h2 style="margin:0 0 0.4rem;font-family:var(--font-display);">WhatsApp &amp; Contact Settings</h2>
        <p style="margin:0 0 1.25rem;color:var(--text-muted);font-size:0.9rem;">
          Changes apply immediately across every property card, footer, and contact page.
        </p>
        <form id="settingsForm" class="form-grid" style="grid-template-columns:1fr;">
          <div class="form-field">
            <label class="form-label" for="setWa">FARMOV WhatsApp Business Number (digits with country code)</label>
            <input id="setWa" name="whatsapp_number" class="form-input" required value="${escapeHtml(s.whatsapp_number || '917535905819')}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="setCall">Call Now Display Number</label>
            <input id="setCall" name="call_number" class="form-input" required value="${escapeHtml(s.call_number || '+917535905819')}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="setEmail">Official Contact Email</label>
            <input id="setEmail" name="contact_email" type="email" class="form-input" required value="${escapeHtml(s.contact_email || 'contact@farmov.in')}" />
          </div>
          <button type="submit" class="btn btn-primary">Save Platform Contact Settings</button>
        </form>
        <div id="settingsAlert"></div>
      </div>

      <div class="form-card">
        <h2 style="margin:0 0 0.4rem;font-family:var(--font-display);">Administrator Security</h2>
        <p style="margin:0 0 1.25rem;color:var(--text-muted);font-size:0.9rem;">
          Update your private FARMOV administrator password.
        </p>
        <form id="passwordForm" class="form-grid" style="grid-template-columns:1fr;">
          <div class="form-field">
            <label class="form-label" for="curPass">Current Password</label>
            <input id="curPass" name="current_password" type="password" class="form-input" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="newPass">New Password (min 8 chars)</label>
            <input id="newPass" name="new_password" type="password" minlength="8" class="form-input" required />
          </div>
          <button type="submit" class="btn btn-dark">Update Admin Password</button>
        </form>
        <div id="passwordAlert"></div>
      </div>
    </div>
  `;

  document.getElementById('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.target).entries());
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update settings.');
      adminState.data.settings = data.settings;
      showToast('settingsAlert', 'WhatsApp Business & contact settings updated successfully.');
    } catch (err) {
      showToast('settingsAlert', err.message, true);
    }
  });

  document.getElementById('passwordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.target).entries());
    try {
      const res = await fetch('/api/admin/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update password.');
      e.target.reset();
      showToast('passwordAlert', data.message);
    } catch (err) {
      showToast('passwordAlert', err.message, true);
    }
  });
}

checkSession();
