import './env.js';
import { createSqliteStore } from './db.js';
import { createSupabaseStore } from './supabaseStore.js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

export const store =
  supabaseUrl && supabaseServiceRoleKey
    ? createSupabaseStore({ url: supabaseUrl, serviceRoleKey: supabaseServiceRoleKey })
    : await createSqliteStore();

await store.init();
