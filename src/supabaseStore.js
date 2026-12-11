import { hashPassword } from './auth.js';

function cleanOrValue(str) {
  return String(str || '').replace(/[*,()]/g, ' ').trim();
}

export function createSupabaseStore({ url, serviceRoleKey }) {
  const baseUrl = String(url || '').replace(/\/+$/, '');
  const apiKey = String(serviceRoleKey || '').trim();

  async function rest(pathWithQuery, { method = 'GET', body, prefer = 'return=representation', single = false } = {}) {
    const headers = {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (prefer) {
      headers.Prefer = prefer;
    }
    if (single) {
      headers.Accept = 'application/vnd.pgrst.object+json';
    }

    const res = await fetch(`${baseUrl}/rest/v1${pathWithQuery}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }

    if (!res.ok) {
      if (single && res.status === 406) {
        return null;
      }
      const msg = data?.message || data?.error || `Supabase error (${res.status})`;
      const code = data?.code || '';
      const err = new Error(code === '23505' || /duplicate key/i.test(msg) ? `UNIQUE: ${msg}` : msg);
      err.code = code;
      err.status = res.status;
      throw err;
    }

    return data;
  }

  async function ensureSeededAdmin() {
    const rows = await rest('/admins?select=id&limit=1');
    if (Array.isArray(rows) && rows.length === 0) {
      const defaultPassword = process.env.FARMOV_ADMIN_PASSWORD || 'FarmovAdmin@2026';
      const { salt, hash } = hashPassword(defaultPassword);
      await rest('/admins', {
        method: 'POST',
        body: {
          username: 'admin',
          email: 'contact@farmov.in',
          password_hash: hash,
          salt
        }
      });
    }
  }

  return {
    mode: 'supabase',
    supabaseUrl: baseUrl,

    async init() {
      await ensureSeededAdmin();
    },

    async healthCheck() {
      await rest('/settings?select=key&limit=1');
      return true;
    },

    async getSettingsMap() {
      const rows = await rest('/settings?select=key,value');
      const map = {};
      for (const row of rows || []) {
        map[row.key] = row.value;
      }
      return map;
    },

    async upsertSettings(entries) {
      if (!entries.length) return;
      const nowIso = new Date().toISOString();
      const payload = entries.map(([key, value]) => ({
        key,
        value: String(value ?? ''),
        updated_at: nowIso
      }));
      await rest('/settings?on_conflict=key', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: payload
      });
    },

    async getPublishedProperties({ category, city, search } = {}) {
      const params = ['select=*', 'is_published=eq.true', 'order=featured.desc,id.desc'];
      if (category && category !== 'All') {
        params.push(`category=eq.${encodeURIComponent(category)}`);
      }
      if (city && city !== 'All') {
        params.push(`city=ilike.${encodeURIComponent(city.trim())}`);
      }
      if (search && search.trim()) {
        const term = cleanOrValue(search);
        if (term) {
          const pattern = `*${term}*`;
          const orClause = [
            `title.ilike.${pattern}`,
            `location.ilike.${pattern}`,
            `city.ilike.${pattern}`,
            `state.ilike.${pattern}`,
            `description.ilike.${pattern}`
          ].join(',');
          params.push(`or=(${encodeURIComponent(orClause)})`);
        }
      }
      return (await rest(`/properties?${params.join('&')}`)) || [];
    },

    async getAllProperties() {
      return (await rest('/properties?select=*&order=id.desc')) || [];
    },

    async getPropertyById(id) {
      return await rest(`/properties?id=eq.${Number(id)}&limit=1`, { single: true });
    },

    async createProperty(data) {
      const rows = await rest('/properties', {
        method: 'POST',
        body: {
          ...data,
          photos_json: Array.isArray(data.photos_json) ? data.photos_json : JSON.parse(data.photos_json || '[]'),
          videos_json: Array.isArray(data.videos_json) ? data.videos_json : JSON.parse(data.videos_json || '[]'),
          plot_states_json:
            data.plot_states_json && typeof data.plot_states_json === 'object'
              ? data.plot_states_json
              : JSON.parse(data.plot_states_json || '{}'),
          is_published: Boolean(data.is_published),
          featured: Boolean(data.featured)
        }
      });
      return Array.isArray(rows) ? rows[0] : rows;
    },

    async updateProperty(id, data) {
      const payload = {
        ...data,
        photos_json: Array.isArray(data.photos_json) ? data.photos_json : JSON.parse(data.photos_json || '[]'),
        videos_json: Array.isArray(data.videos_json) ? data.videos_json : JSON.parse(data.videos_json || '[]'),
        is_published: Boolean(data.is_published),
        featured: Boolean(data.featured),
        updated_at: new Date().toISOString()
      };
      if (data.plot_states_json !== undefined) {
        payload.plot_states_json =
          typeof data.plot_states_json === 'object' && data.plot_states_json !== null
            ? data.plot_states_json
            : JSON.parse(data.plot_states_json || '{}');
      }
      const rows = await rest(`/properties?id=eq.${Number(id)}`, {
        method: 'PATCH',
        body: payload
      });
      return Array.isArray(rows) ? rows[0] : rows;
    },

    async updatePropertyPlots(id, plotStatesObj) {
      const rows = await rest(`/properties?id=eq.${Number(id)}`, {
        method: 'PATCH',
        body: {
          plot_states_json: plotStatesObj || {},
          updated_at: new Date().toISOString()
        }
      });
      return Array.isArray(rows) ? rows[0] : rows;
    },

    async deleteProperty(id) {
      await rest(`/properties?id=eq.${Number(id)}`, { method: 'DELETE', prefer: 'return=minimal' });
    },

    async togglePropertyPublish(id, isPublished) {
      await rest(`/properties?id=eq.${Number(id)}`, {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: { is_published: Boolean(isPublished), updated_at: new Date().toISOString() }
      });
    },

    async getActiveRegions() {
      return (await rest('/regions?select=*&is_active=eq.true&order=display_order.asc,id.asc')) || [];
    },

    async getAllRegions() {
      return (await rest('/regions?select=*&order=display_order.asc,id.asc')) || [];
    },

    async getRegionById(id) {
      return await rest(`/regions?id=eq.${Number(id)}&limit=1`, { single: true });
    },

    async createRegion(data) {
      const rows = await rest('/regions', {
        method: 'POST',
        body: {
          name: data.name,
          keywords: data.keywords || '',
          is_all_regions: Boolean(data.is_all_regions),
          display_order: Number(data.display_order ?? 10),
          is_active: data.is_active === undefined ? true : Boolean(data.is_active)
        }
      });
      return Array.isArray(rows) ? rows[0] : rows;
    },

    async updateRegion(id, data) {
      const rows = await rest(`/regions?id=eq.${Number(id)}`, {
        method: 'PATCH',
        body: {
          name: data.name,
          keywords: data.keywords ?? '',
          is_all_regions: Boolean(data.is_all_regions),
          display_order: Number(data.display_order ?? 0),
          is_active: Boolean(data.is_active)
        }
      });
      return Array.isArray(rows) ? rows[0] : rows;
    },

    async deleteRegion(id) {
      await rest(`/regions?id=eq.${Number(id)}`, { method: 'DELETE', prefer: 'return=minimal' });
    },

    async getEnquiries(table) {
      return (await rest(`/${table}?select=*&order=id.desc`)) || [];
    },

    async getEnquiryById(table, id) {
      return await rest(`/${table}?id=eq.${Number(id)}&limit=1`, { single: true });
    },

    async createEnquiry(table, data) {
      const payload = { ...data };
      if (payload.photos_json !== undefined && typeof payload.photos_json === 'string') {
        payload.photos_json = JSON.parse(payload.photos_json || '[]');
      }
      const rows = await rest(`/${table}`, { method: 'POST', body: payload });
      return Array.isArray(rows) ? rows[0] : rows;
    },

    async updateEnquiry(table, id, data) {
      await rest(`/${table}?id=eq.${Number(id)}`, {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: data
      });
    },

    async deleteEnquiry(table, id) {
      await rest(`/${table}?id=eq.${Number(id)}`, { method: 'DELETE', prefer: 'return=minimal' });
    },

    async getAllAdmins() {
      return (await rest('/admins?select=*')) || [];
    },

    async getAdminByIdentifier(identifier) {
      const clean = cleanOrValue(identifier);
      if (!clean) return null;
      const rows = await rest(
        `/admins?select=*&or=(${encodeURIComponent(`username.ilike.${clean},email.ilike.${clean}`)})&limit=1`
      );
      return Array.isArray(rows) && rows.length ? rows[0] : null;
    },

    async getAdminById(id) {
      return await rest(`/admins?id=eq.${Number(id)}&limit=1`, { single: true });
    },

    async updateAdminPassword(id, hash, salt) {
      await rest(`/admins?id=eq.${Number(id)}`, {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: { password_hash: hash, salt }
      });
    },

    async saveUploadedFile(kind, fileObj) {
      const bucket = kind === 'sell' ? 'sell-submissions' : 'property-media';
      const folder =
        kind === 'sell' ? '' : fileObj.isHtml ? 'maps/' : fileObj.isVideo ? 'videos/' : 'properties/';
      const objectPath = `${folder}${fileObj.storedName}`;
      const uploadUrl = `${baseUrl}/storage/v1/object/${bucket}/${objectPath}`;

      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': fileObj.mimeType || 'application/octet-stream',
          'x-upsert': 'true'
        },
        body: fileObj.buffer
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Supabase Storage upload failed (${res.status}): ${errText}`);
      }

      if (bucket === 'property-media') {
        return `${baseUrl}/storage/v1/object/public/property-media/${objectPath}`;
      }
      return `/api/admin/storage/sell-submissions/${encodeURIComponent(fileObj.storedName)}`;
    },

    async readPrivateSellMedia(filename) {
      if (!filename || filename.includes('/') || filename.includes('..')) {
        return null;
      }
      const objectUrl = `${baseUrl}/storage/v1/object/sell-submissions/${encodeURIComponent(filename)}`;
      const res = await fetch(objectUrl, {
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`
        }
      });
      if (!res.ok) return null;
      const arrayBuf = await res.arrayBuffer();
      return {
        contentType: res.headers.get('content-type') || 'application/octet-stream',
        buffer: Buffer.from(arrayBuf)
      };
    }
  };
}
