(function () {
  window.FARMOV_MAP_BRIDGE = {
    attach({ PLOTS, state, updateUI, propertyTitleFallback = '', propertyLocationFallback = '' }) {
      const qs = new URLSearchParams(window.location.search);
      const propertyId = Number(qs.get('propertyId') || 0);
      const isPublic = qs.get('mode') === 'public';
      const isAdminEmbed = qs.get('admin') === '1';
      const mapFile = window.location.pathname.split('/').pop() || '';

      let waNumber = (qs.get('wa') || '917535905819').replace(/[^0-9]/g, '');
      let propTitle = propertyTitleFallback || document.querySelector('.title-group h1')?.textContent?.trim() || 'FARMOV Property';
      let propLocation = propertyLocationFallback || 'India';
      let activePropertyId = propertyId;

      const style = document.createElement('style');
      style.textContent = `
        .farmov-plot-enquiry-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 12px 16px;
          border-top: 1px solid var(--border);
          background: linear-gradient(135deg, rgba(34, 197, 94, 0.12), rgba(56, 189, 248, 0.08));
        }
        .farmov-plot-enquiry-meta {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .farmov-plot-enquiry-meta strong {
          font-size: 14px;
          color: var(--text);
        }
        .farmov-plot-enquiry-meta span {
          font-size: 12px;
          color: var(--muted);
        }
        .farmov-wa-plot-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: #16a34a;
          color: #ffffff !important;
          text-decoration: none;
          font-size: 13px;
          font-weight: 700;
          padding: 10px 18px;
          border-radius: 10px;
          border: none;
          cursor: pointer;
          box-shadow: 0 6px 18px rgba(22, 163, 74, 0.32);
          transition: transform 0.15s ease, background 0.15s ease;
          white-space: nowrap;
        }
        .farmov-wa-plot-btn:hover {
          background: #15803d;
          transform: translateY(-1px);
        }
        .farmov-wa-sidebar-wrap {
          margin-top: 12px;
          padding-top: 12px;
          border-top: 1px solid var(--border);
        }
        .farmov-wa-sidebar-wrap .farmov-wa-plot-btn {
          width: 100%;
        }
      `;
      document.head.appendChild(style);

      // 1. Add prominent Enquiry About This Plot bar right below the 3D canvas
      const mainPanel = document.querySelector('.panel');
      const canvasBar = document.createElement('div');
      canvasBar.className = 'farmov-plot-enquiry-bar';
      canvasBar.id = 'farmov-canvas-enquiry-bar';
      canvasBar.innerHTML = `
        <div class="farmov-plot-enquiry-meta">
          <strong id="farmov-bar-title">Plot 1</strong>
          <span id="farmov-bar-sub">Select any plot on the 3D map to enquire directly on WhatsApp</span>
        </div>
        <a id="farmov-bar-wa" href="#" target="_blank" rel="noopener noreferrer" class="farmov-wa-plot-btn">
          Enquiry About This Plot (WhatsApp) →
        </a>
      `;
      if (mainPanel) mainPanel.appendChild(canvasBar);

      // 2. Add matching WhatsApp button inside Selected Plot Details sidebar card
      const detailBox = document.getElementById('detail-box');
      const sidebarWrap = document.createElement('div');
      sidebarWrap.className = 'farmov-wa-sidebar-wrap';
      sidebarWrap.innerHTML = `
        <a id="farmov-side-wa" href="#" target="_blank" rel="noopener noreferrer" class="farmov-wa-plot-btn">
          Enquiry About This Plot (WhatsApp) →
        </a>
      `;
      if (detailBox && detailBox.parentElement) {
        detailBox.parentElement.appendChild(sidebarWrap);
      }

      const statusTextMap = {
        available: 'Available (Green)',
        booked: 'Booked / On Hold (Blue)',
        sold: 'Sold (Red)'
      };

      function getWhatsappUrl(sel) {
        if (!sel) return '#';
        const bighaPart = (sel.sqft / (state.bighaSqFt || 27225)).toFixed(2);
        const message = [
          'Hello FARMOV, I want to enquire about a specific plot from your 3D Plot Map.',
          `Property: ${propTitle}`,
          `Location: ${propLocation}`,
          `Plot Number: ${sel.id} (${sel.shortId || ''})`,
          `Plot Status: ${statusTextMap[sel.status] || sel.status}`,
          `Approx Size: ${Number(sel.sqft || 0).toLocaleString()} sq.ft. (~${bighaPart} Bigha)`,
          `Section / Access: ${sel.rowName || ''} • ${sel.access || ''}`,
          `Please share pricing and availability details for ${sel.id}.`
        ].join('\n');
        return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
      }

      function syncPlotEnquiryBar() {
        const sel = PLOTS.find((p) => p.id === state.selectedId) || PLOTS[0];
        if (!sel) return;
        const url = getWhatsappUrl(sel);
        const gaj = Math.round(sel.sqft / 9);
        const barTitle = document.getElementById('farmov-bar-title');
        const barSub = document.getElementById('farmov-bar-sub');
        const barWa = document.getElementById('farmov-bar-wa');
        const sideWa = document.getElementById('farmov-side-wa');

        if (barTitle) barTitle.textContent = `${sel.id} — ${statusTextMap[sel.status] || sel.status}`;
        if (barSub) {
          barSub.textContent = `${Number(sel.sqft || 0).toLocaleString()} sq.ft. (~${gaj.toLocaleString()} गज) • ${sel.rowName || ''} • ${propTitle}`;
        }
        if (barWa) {
          barWa.href = url;
          barWa.textContent = `Enquiry About ${sel.id} (WhatsApp) →`;
        }
        if (sideWa) {
          sideWa.href = url;
          sideWa.textContent = `Enquiry About ${sel.id} (WhatsApp) →`;
        }
      }

      if (detailBox) {
        const obs = new MutationObserver(syncPlotEnquiryBar);
        obs.observe(detailBox, { childList: true, subtree: true });
      }
      syncPlotEnquiryBar();

      // 3. Load live plot colors/sizes & WhatsApp number from FARMOV API (Supabase)
      fetch(`/api/public/plot-map-state?propertyId=${encodeURIComponent(activePropertyId || '')}&map=${encodeURIComponent(mapFile)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data) return;
          if (data.whatsapp_number) waNumber = String(data.whatsapp_number).replace(/[^0-9]/g, '');
          if (data.property) {
            activePropertyId = Number(data.property.id) || activePropertyId;
            if (data.property.title) propTitle = data.property.title;
            if (data.property.location) propLocation = data.property.location;
          }
          const serverStates = data.plot_states || {};
          if (serverStates.bighaSqFt) {
            state.bighaSqFt = Number(serverStates.bighaSqFt);
            const unitInp = document.getElementById('inp-bigha-unit');
            if (unitInp) unitInp.value = state.bighaSqFt;
          }
          if (serverStates.plots && typeof serverStates.plots === 'object') {
            PLOTS.forEach((p) => {
              const override = serverStates.plots[p.id];
              if (override) {
                if (override.status) p.status = override.status;
                if (override.sqft) p.sqft = Number(override.sqft);
              }
            });
          }
          updateUI();
          syncPlotEnquiryBar();
        })
        .catch(() => {});

      // 4. Sync Admin Panel plot edits directly to Supabase backend
      async function syncPlotToServer(payload) {
        if (isPublic || !activePropertyId) return;
        const msgEl = document.getElementById('admin-msg');
        try {
          const res = await fetch(`/api/admin/properties/${activePropertyId}/plots`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
          });
          if (res.ok && msgEl) {
            msgEl.textContent = 'Live Website & Supabase पर सेव हो गया ✓';
            setTimeout(() => {
              if (msgEl.textContent.includes('✓')) msgEl.textContent = '';
            }, 2200);
          }
        } catch {
          // Fallback remains in localStorage if offline
        }
      }

      if (!isPublic) {
        if (isAdminEmbed) {
          document.getElementById('embed-card')?.classList.add('hidden');
        }
        document.querySelectorAll('[data-set-status]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sel = PLOTS.find((p) => p.id === state.selectedId);
            if (sel) {
              syncPlotToServer({
                plotId: sel.id,
                status: btn.dataset.setStatus,
                sqft: sel.sqft,
                bighaSqFt: state.bighaSqFt
              });
            }
          });
        });
        document.getElementById('inp-sqft')?.addEventListener('change', (e) => {
          const sel = PLOTS.find((p) => p.id === state.selectedId);
          const val = Number(e.target.value);
          if (sel && val >= 100) {
            syncPlotToServer({ plotId: sel.id, status: sel.status, sqft: val, bighaSqFt: state.bighaSqFt });
          }
        });
        document.getElementById('inp-bigha-unit')?.addEventListener('change', (e) => {
          const val = Number(e.target.value);
          if (val >= 1000) {
            const plotsMap = {};
            PLOTS.forEach((p) => { plotsMap[p.id] = { status: p.status, sqft: p.sqft }; });
            syncPlotToServer({ plot_states: { bighaSqFt: val, plots: plotsMap } });
          }
        });
        document.getElementById('btn-reset')?.addEventListener('click', () => {
          syncPlotToServer({ reset: true });
        });
      }
    }
  };
})();
