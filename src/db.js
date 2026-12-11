import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const DB_PATH = path.join(DATA_DIR, 'farmov.sqlite');

export function safeParseJsonArray(val) {
  if (Array.isArray(val)) return val.filter((item) => typeof item === 'string' && item.trim());
  try {
    const parsed = JSON.parse(val || '[]');
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string' && item.trim()) : [];
  } catch {
    return [];
  }
}

export function safeParseJsonObject(val) {
  if (val && typeof val === 'object' && !Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function hydrateProperty(row) {
  if (!row) return null;
  return {
    ...row,
    photos: safeParseJsonArray(row.photos_json),
    videos: safeParseJsonArray(row.videos_json),
    plot_map_url: row.plot_map_url || '',
    plot_states: safeParseJsonObject(row.plot_states_json),
    is_published: Boolean(row.is_published),
    featured: Boolean(row.featured)
  };
}

export function hydrateRegion(row) {
  if (!row) return null;
  return {
    ...row,
    is_all_regions: Boolean(row.is_all_regions),
    is_active: Boolean(row.is_active)
  };
}

export function slugify(text) {
  const base =
    String(text || 'property')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'property';
  return `${base}-${Date.now().toString(36)}`;
}

function seedDefaults(db) {
  const adminCount = db.prepare('SELECT COUNT(*) AS count FROM admins').get().count;
  if (adminCount === 0) {
    const defaultPassword = process.env.FARMOV_ADMIN_PASSWORD || 'FarmovAdmin@2026';
    const { salt, hash } = hashPassword(defaultPassword);
    db.prepare('INSERT INTO admins (username, email, password_hash, salt) VALUES (?, ?, ?, ?)').run(
      'admin',
      'contact@farmov.in',
      hash,
      salt
    );
  }

  const defaultSettings = {
    whatsapp_number: '917535905819',
    call_number: '+917535905819',
    contact_email: 'contact@farmov.in',
    company_tagline: 'Where lands Meets Opportunity.',
    hero_headline_prefix: 'Where Lands Meets',
    hero_headline_highlight: 'Opportunity',
    hero_show_orbit_animation: 'true',
    categories_heading: 'Select a Property Category',
    categories_subtitle:
      'FARMOV connects serious property buyers, landowners, businesses, and developers. Click any category square to reveal listings, then click Get Info to flip for full specs and Google Maps directions.',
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
  };

  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [key, value] of Object.entries(defaultSettings)) {
    insertSetting.run(key, value);
  }

  const regionCount = db.prepare('SELECT COUNT(*) AS count FROM regions').get().count;
  if (regionCount === 0) {
    const insertRegion = db.prepare(
      'INSERT INTO regions (name, keywords, is_all_regions, display_order, is_active) VALUES (?, ?, ?, ?, 1)'
    );
    insertRegion.run(
      'Uttar Pradesh',
      'uttar pradesh, lucknow, noida, greater noida, ghaziabad, kanpur, agra, varanasi, prayagraj, meerut, jewar, mathura, bareilly, aligarh, gorakhpur, / up',
      0,
      1
    );
    insertRegion.run(
      'Delhi',
      'new delhi, south delhi, west delhi, north delhi, east delhi, central delhi, dwarka, saket, vasant kunj, chhatarpur, hauz khas',
      0,
      2
    );
    insertRegion.run(
      'NCR',
      'ncr, noida, greater noida, gurugram, gurgaon, faridabad, ghaziabad, manesar, sohna',
      0,
      3
    );
    insertRegion.run(
      'Uttarakhand',
      'uttarakhand, dehradun, rishikesh, haridwar, nainital, mussoorie, haldwani, roorkee, rudrapur, almora',
      0,
      4
    );
    insertRegion.run('All Over India', '', 1, 5);
  }

  const propertyCount = db.prepare('SELECT COUNT(*) AS count FROM properties').get().count;
  if (propertyCount === 0) {
    const seedProperties = [
      {
        slug: 'apex-corporate-plaza-noida-expressway',
        title: 'Apex Corporate & Retail Plaza',
        category: 'Commercial',
        sub_type: 'Grade-A Corporate & High-Street Retail',
        price: '₹42.5 Cr',
        city: 'Noida',
        state: 'Uttar Pradesh (NCR)',
        location: 'Sector 142, Noida Expressway, NCR',
        total_area: '48,500 Sq. Ft. (1.11 Acres)',
        dimensions: '220 ft Frontage × 220 ft Depth (Corner Plot)',
        road_connectivity: 'Direct 45m Sector Road, 300m from Noida–Greater Noida Expressway & Sector 142 Metro',
        nearby_locations: 'Advant Navis IT Park (1.2 km), Sector 142 Metro (300 m), Jewar Airport Corridor (32 km)',
        description:
          'Institutional-grade commercial tower and high-street retail parcel with RERA-compliant clearances, dual basement parking provision, and high-visibility corner frontage ideal for corporate headquarters, fintech campuses, and flagship retail.',
        maps_url: 'https://www.google.com/maps/dir/?api=1&destination=28.4961,77.4106',
        latitude: '28.4961',
        longitude: '77.4106',
        photos_json: JSON.stringify(['/assets/properties/commercial-noida.jpg']),
        videos_json: JSON.stringify([]),
        is_published: 1,
        featured: 1
      },
      {
        slug: 'gomti-crest-it-business-hub-lucknow',
        title: 'Gomti Crest Business Hub',
        category: 'Commercial',
        sub_type: 'IT Park & Commercial Boulevard',
        price: '₹24.0 Cr',
        city: 'Lucknow',
        state: 'Uttar Pradesh',
        location: 'Gomti Nagar Extension, Shaheed Path, Lucknow',
        total_area: '32,000 Sq. Ft.',
        dimensions: '160 ft Frontage × 200 ft Depth',
        road_connectivity: 'Direct frontage on 6-Lane Amar Shaheed Path & 24m internal service avenue',
        nearby_locations: 'Ekana International Stadium (2.5 km), Lulu Mall Lucknow (3.8 km), Chaudhary Charan Singh Airport (18 min)',
        description:
          'Ready-to-develop commercial and IT office asset positioned on Lucknow’s highest-growth corridor. Suited for enterprise regional offices, healthcare centers, hospitality, and institutional leasing.',
        maps_url: 'https://www.google.com/maps/dir/?api=1&destination=26.8124,81.0085',
        latitude: '26.8124',
        longitude: '81.0085',
        photos_json: JSON.stringify(['/assets/properties/commercial-lucknow.jpg']),
        videos_json: JSON.stringify([]),
        is_published: 1,
        featured: 1
      },
      {
        slug: 'rajpur-pinecrest-villa-estate-dehradun',
        title: 'Rajpur Pinecrest Villa Estate',
        category: 'Residential',
        sub_type: 'Luxury Foothill Villa Compound',
        price: '₹8.75 Cr',
        city: 'Dehradun',
        state: 'Uttarakhand',
        location: 'Upper Rajpur Road, Malsi Foothills, Dehradun',
        total_area: '14,200 Sq. Ft. Plot / 7,800 Sq. Ft. Built-Up',
        dimensions: '110 ft × 129 ft (East-Facing Elevated Plot)',
        road_connectivity: '12m Paved Municipal Approach off Old Mussoorie–Rajpur Road',
        nearby_locations: 'Max Super Speciality Hospital (3.1 km), Pacific Mall (4.0 km), Mussoorie Diversion (2.2 km)',
        description:
          'Bespoke stone-and-timber Himalayan foothill residence with private landscaped lawns, panoramic Mussoorie ridge views, clear freehold mutation, and serene gated privacy.',
        maps_url: 'https://www.google.com/maps/dir/?api=1&destination=30.3915,78.0845',
        latitude: '30.3915',
        longitude: '78.0845',
        photos_json: JSON.stringify(['/assets/properties/residential-dehradun.jpg']),
        videos_json: JSON.stringify([]),
        is_published: 1,
        featured: 1
      },
      {
        slug: 'golf-course-ext-sanctuary-enclave-gurugram',
        title: 'The Sanctuary Residences Enclave',
        category: 'Residential',
        sub_type: 'Low-Density Residential Group Housing',
        price: '₹18.4 Cr',
        city: 'Gurugram',
        state: 'Haryana (NCR)',
        location: 'Sector 63A, Golf Course Extension Road, Gurugram, NCR',
        total_area: '1,250 Sq. Yards (Ultra-Prime Residential Plot / Villa)',
        dimensions: '90 ft Frontage × 125 ft Depth',
        road_connectivity: '24m Sector Boulevard connecting directly to 60m Golf Course Extension Road',
        nearby_locations: 'Rapid Metro Sector 55-56 (7 min), Cyber Hub (20 min), Southern Peripheral Road (4 min)',
        description:
          'Premium gated residential enclave parcel surrounded by luxury condominium developments and Aravalli green views. Suitable for bespoke multi-floor family residences or boutique builder floor development.',
        maps_url: 'https://www.google.com/maps/dir/?api=1&destination=28.3974,77.0894',
        latitude: '28.3974',
        longitude: '77.0894',
        photos_json: JSON.stringify(['/assets/properties/residential-gurgaon.jpg']),
        videos_json: JSON.stringify([]),
        is_published: 1,
        featured: 1
      },
      {
        slug: 'yamuna-expressway-logistics-township-land',
        title: 'Yamuna Expressway Strategic Land Parcel',
        category: 'Lands',
        sub_type: 'Contiguous Highway & Township Land',
        price: '₹3.6 Cr / Acre',
        city: 'Greater Noida',
        state: 'Uttar Pradesh',
        location: 'Sector 22D Belt, Yamuna Expressway, Uttar Pradesh',
        total_area: '18.5 Acres (Contiguous Single-Belt Holding)',
        dimensions: '680 ft Expressway Service-Road Frontage × 1,185 ft Depth',
        road_connectivity: 'Direct access from 100m Yamuna Expressway Service Road & Peripheral Expressway Interchange',
        nearby_locations: 'Noida International Airport Jewar (14 km), Film City Zone (6 km), Eastern Peripheral Expressway (11 km)',
        description:
          'Clear-title contiguous land bank with verified 143/non-agricultural conversion potential, zero litigation history, and direct expressway frontage. Available for outright purchase or Joint Venture township/warehousing development.',
        maps_url: 'https://www.google.com/maps/dir/?api=1&destination=28.3168,77.5621',
        latitude: '28.3168',
        longitude: '77.5621',
        photos_json: JSON.stringify(['/assets/properties/land-yamuna.jpg']),
        videos_json: JSON.stringify([]),
        is_published: 1,
        featured: 1
      },
      {
        slug: 'rishikesh-ganga-valley-agricultural-estate',
        title: 'Rishikesh Valley Agricultural & Eco Estate',
        category: 'Lands',
        sub_type: 'Fertile Agricultural & Eco-Retreat Land',
        price: '₹1.85 Cr / Acre',
        city: 'Rishikesh',
        state: 'Uttarakhand',
        location: 'Bhogpur–Thano Corridor, Near Rishikesh, Uttarakhand',
        total_area: '6.4 Acres (128 Nali Contiguous)',
        dimensions: '420 ft Road Frontage × 665 ft Depth',
        road_connectivity: '8m All-Weather Blacktop State Road connecting Jolly Grant Airport Highway',
        nearby_locations: 'Dehradun Jolly Grant Airport (16 km), Rishikesh Ganga Ghat (19 km), Thano Nature Reserve (3 km)',
        description:
          'Lush fertile agricultural land surrounded by Himalayan foothills with natural perennial water access, 100% clear revenue records (Khatauni verified), ideal for organic farming, luxury farmhouse retreat, or eco-wellness JV.',
        maps_url: 'https://www.google.com/maps/dir/?api=1&destination=30.2219,78.1872',
        latitude: '30.2219',
        longitude: '78.1872',
        photos_json: JSON.stringify(['/assets/properties/land-rishikesh.jpg']),
        videos_json: JSON.stringify([]),
        is_published: 1,
        featured: 1
      },
      {
        slug: 'south-delhi-freehold-residential-estate-chhatarpur',
        title: 'South Delhi Freehold Residential Estate',
        category: 'Residential',
        sub_type: 'Freehold Boutique Residence & Estate Plot',
        price: '₹21.5 Cr',
        city: 'New Delhi',
        state: 'Delhi',
        location: 'Chhatarpur–Vasant Kunj Belt, South Delhi',
        total_area: '14,400 Sq. Ft. (0.33 Acres)',
        dimensions: '120 ft Frontage × 120 ft Depth (South-East Corner)',
        road_connectivity: '18m Wide Avenue off Mehrauli–Chhatarpur Main Road, 8 min from Chattarpur Metro',
        nearby_locations: 'Chattarpur Metro Station (3.2 km), Vasant Kunj Malls (6.5 km), IGI Airport (22 min)',
        description:
          'Rare clear-title freehold South Delhi residential estate parcel with mature avenue greens, perimeter boundary security, and seamless connectivity to Vasant Kunj, Saket, and Indira Gandhi International Airport.',
        maps_url: 'https://www.google.com/maps/dir/?api=1&destination=28.4979,77.1734',
        latitude: '28.4979',
        longitude: '77.1734',
        photos_json: JSON.stringify(['/assets/properties/residential-gurgaon.jpg']),
        videos_json: JSON.stringify([]),
        is_published: 1,
        featured: 1
      }
    ];

    const insertProp = db.prepare(`
      INSERT INTO properties (
        slug, title, category, sub_type, price, city, state, location,
        total_area, dimensions, road_connectivity, nearby_locations,
        description, maps_url, latitude, longitude, photos_json, videos_json,
        is_published, featured
      ) VALUES (
        @slug, @title, @category, @sub_type, @price, @city, @state, @location,
        @total_area, @dimensions, @road_connectivity, @nearby_locations,
        @description, @maps_url, @latitude, @longitude, @photos_json, @videos_json,
        @is_published, @featured
      )
    `);

    for (const prop of seedProperties) {
      insertProp.run(prop);
    }
  }
}

export async function createSqliteStore() {
  const { DatabaseSync } = await import('node:sqlite');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('Commercial', 'Residential', 'Lands')),
      sub_type TEXT NOT NULL DEFAULT '',
      price TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL,
      total_area TEXT NOT NULL,
      dimensions TEXT NOT NULL,
      road_connectivity TEXT NOT NULL,
      nearby_locations TEXT NOT NULL,
      description TEXT NOT NULL,
      maps_url TEXT NOT NULL,
      latitude TEXT NOT NULL DEFAULT '',
      longitude TEXT NOT NULL DEFAULT '',
      photos_json TEXT NOT NULL DEFAULT '[]',
      videos_json TEXT NOT NULL DEFAULT '[]',
      plot_map_url TEXT NOT NULL DEFAULT '',
      plot_states_json TEXT NOT NULL DEFAULT '{}',
      is_published INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS find_enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_name TEXT NOT NULL,
      required_area TEXT NOT NULL,
      preferred_location TEXT NOT NULL,
      property_type TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      additional_requirements TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'New',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sell_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_name TEXT NOT NULL,
      property_area TEXT NOT NULL,
      property_location TEXT NOT NULL,
      property_type TEXT NOT NULL,
      dispute_status TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      photos_json TEXT NOT NULL DEFAULT '[]',
      additional_details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending Verification',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS jv_enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_company TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      location TEXT NOT NULL,
      land_area TEXT NOT NULL,
      jv_type TEXT NOT NULL,
      additional_details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'New',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone_or_whatsapp TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT 'General Enquiry',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'New',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS regions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      keywords TEXT NOT NULL DEFAULT '',
      is_all_regions INTEGER NOT NULL DEFAULT 0,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const propCols = db.prepare("PRAGMA table_info('properties')").all().map((c) => c.name);
  if (!propCols.includes('plot_map_url')) {
    db.exec("ALTER TABLE properties ADD COLUMN plot_map_url TEXT NOT NULL DEFAULT ''");
  }
  if (!propCols.includes('plot_states_json')) {
    db.exec("ALTER TABLE properties ADD COLUMN plot_states_json TEXT NOT NULL DEFAULT '{}'");
  }

  seedDefaults(db);

  return {
    mode: 'sqlite',

    async init() {},

    async healthCheck() {
      db.prepare('SELECT 1').get();
      return true;
    },

    async getSettingsMap() {
      const rows = db.prepare('SELECT key, value FROM settings').all();
      const map = {};
      for (const row of rows) map[row.key] = row.value;
      return map;
    },

    async upsertSettings(entries) {
      const upsert = db.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      );
      for (const [key, value] of entries) {
        upsert.run(key, String(value ?? ''));
      }
    },

    async getPublishedProperties({ category, city, search } = {}) {
      let sql = 'SELECT * FROM properties WHERE is_published = 1';
      const params = [];

      if (category && category !== 'All') {
        sql += ' AND category = ?';
        params.push(category);
      }
      if (city && city !== 'All') {
        sql += ' AND LOWER(city) = LOWER(?)';
        params.push(city.trim());
      }
      if (search && search.trim()) {
        const term = `%${search.trim()}%`;
        sql += ' AND (title LIKE ? OR location LIKE ? OR city LIKE ? OR state LIKE ? OR description LIKE ?)';
        params.push(term, term, term, term, term);
      }

      sql += ' ORDER BY featured DESC, id DESC';
      return db.prepare(sql).all(...params);
    },

    async getAllProperties() {
      return db.prepare('SELECT * FROM properties ORDER BY id DESC').all();
    },

    async getPropertyById(id) {
      return db.prepare('SELECT * FROM properties WHERE id = ?').get(Number(id));
    },

    async createProperty(data) {
      const info = db
        .prepare(
          `INSERT INTO properties (
            slug, title, category, sub_type, price, city, state, location,
            total_area, dimensions, road_connectivity, nearby_locations,
            description, maps_url, latitude, longitude, photos_json, videos_json,
            plot_map_url, plot_states_json, is_published, featured
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          data.slug,
          data.title,
          data.category,
          data.sub_type,
          data.price,
          data.city,
          data.state,
          data.location,
          data.total_area,
          data.dimensions,
          data.road_connectivity,
          data.nearby_locations,
          data.description,
          data.maps_url || '',
          data.latitude || '',
          data.longitude || '',
          JSON.stringify(data.photos_json || []),
          JSON.stringify(data.videos_json || []),
          data.plot_map_url || '',
          JSON.stringify(data.plot_states_json || {}),
          data.is_published ? 1 : 0,
          data.featured ? 1 : 0
        );
      return db.prepare('SELECT * FROM properties WHERE id = ?').get(info.lastInsertRowid);
    },

    async updateProperty(id, data) {
      db.prepare(
        `UPDATE properties SET
          title = ?, category = ?, sub_type = ?, price = ?, city = ?, state = ?, location = ?,
          total_area = ?, dimensions = ?, road_connectivity = ?, nearby_locations = ?,
          description = ?, maps_url = ?, latitude = ?, longitude = ?,
          photos_json = ?, videos_json = ?, plot_map_url = ?, is_published = ?, featured = ?,
          updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        data.title,
        data.category,
        data.sub_type,
        data.price,
        data.city,
        data.state,
        data.location,
        data.total_area,
        data.dimensions,
        data.road_connectivity,
        data.nearby_locations,
        data.description,
        data.maps_url || '',
        data.latitude || '',
        data.longitude || '',
        JSON.stringify(data.photos_json || []),
        JSON.stringify(data.videos_json || []),
        data.plot_map_url || '',
        data.is_published ? 1 : 0,
        data.featured ? 1 : 0,
        Number(id)
      );
      return db.prepare('SELECT * FROM properties WHERE id = ?').get(Number(id));
    },

    async updatePropertyPlots(id, plotStatesObj) {
      db.prepare("UPDATE properties SET plot_states_json = ?, updated_at = datetime('now') WHERE id = ?").run(
        JSON.stringify(plotStatesObj || {}),
        Number(id)
      );
      return db.prepare('SELECT * FROM properties WHERE id = ?').get(Number(id));
    },

    async deleteProperty(id) {
      db.prepare('DELETE FROM properties WHERE id = ?').run(Number(id));
    },

    async togglePropertyPublish(id, isPublished) {
      db.prepare("UPDATE properties SET is_published = ?, updated_at = datetime('now') WHERE id = ?").run(
        isPublished ? 1 : 0,
        Number(id)
      );
    },

    async getActiveRegions() {
      return db.prepare('SELECT * FROM regions WHERE is_active = 1 ORDER BY display_order ASC, id ASC').all();
    },

    async getAllRegions() {
      return db.prepare('SELECT * FROM regions ORDER BY display_order ASC, id ASC').all();
    },

    async getRegionById(id) {
      return db.prepare('SELECT * FROM regions WHERE id = ?').get(Number(id));
    },

    async createRegion(data) {
      const info = db
        .prepare('INSERT INTO regions (name, keywords, is_all_regions, display_order, is_active) VALUES (?, ?, ?, ?, ?)')
        .run(
          data.name,
          data.keywords || '',
          data.is_all_regions ? 1 : 0,
          Number(data.display_order ?? 10),
          data.is_active === false ? 0 : 1
        );
      return db.prepare('SELECT * FROM regions WHERE id = ?').get(info.lastInsertRowid);
    },

    async updateRegion(id, data) {
      db.prepare('UPDATE regions SET name = ?, keywords = ?, is_all_regions = ?, display_order = ?, is_active = ? WHERE id = ?').run(
        data.name,
        data.keywords ?? '',
        data.is_all_regions ? 1 : 0,
        Number(data.display_order ?? 0),
        data.is_active ? 1 : 0,
        Number(id)
      );
      return db.prepare('SELECT * FROM regions WHERE id = ?').get(Number(id));
    },

    async deleteRegion(id) {
      db.prepare('DELETE FROM regions WHERE id = ?').run(Number(id));
    },

    async getEnquiries(table) {
      return db.prepare(`SELECT * FROM ${table} ORDER BY id DESC`).all();
    },

    async getEnquiryById(table, id) {
      return db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(Number(id));
    },

    async createEnquiry(table, data) {
      const keys = Object.keys(data);
      const placeholders = keys.map(() => '?').join(', ');
      const values = keys.map((k) => (Array.isArray(data[k]) ? JSON.stringify(data[k]) : data[k]));
      const info = db
        .prepare(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`)
        .run(...values);
      return db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(info.lastInsertRowid);
    },

    async updateEnquiry(table, id, data) {
      const keys = Object.keys(data);
      const setClause = keys.map((k) => `${k} = ?`).join(', ');
      const values = keys.map((k) => data[k]);
      db.prepare(`UPDATE ${table} SET ${setClause} WHERE id = ?`).run(...values, Number(id));
    },

    async deleteEnquiry(table, id) {
      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(Number(id));
    },

    async getAllAdmins() {
      return db.prepare('SELECT * FROM admins').all();
    },

    async getAdminByIdentifier(identifier) {
      return db
        .prepare('SELECT * FROM admins WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)')
        .get(identifier, identifier);
    },

    async getAdminById(id) {
      return db.prepare('SELECT * FROM admins WHERE id = ?').get(Number(id));
    },

    async updateAdminPassword(id, hash, salt) {
      db.prepare('UPDATE admins SET password_hash = ?, salt = ? WHERE id = ?').run(hash, salt, Number(id));
    }
  };
}
