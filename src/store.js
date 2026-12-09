import './env.js';
import { createSqliteStore } from './db.js';
import { createSupabaseStore } from './supabaseStore.js';

let storeInstance = null;
let storeInitPromise = null;

export function getConfiguredStorageMode() {
  if (storeInstance) return storeInstance.mode;
  return process.env.SUPABASE_URL &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)
    ? 'supabase'
    : 'sqlite';
}

export async function getStore() {
  if (storeInstance) return storeInstance;
  if (!storeInitPromise) {
    storeInitPromise = (async () => {
      const supabaseUrl = process.env.SUPABASE_URL;
      const supabaseServiceRoleKey =
        process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

      const instance =
        supabaseUrl && supabaseServiceRoleKey
          ? createSupabaseStore({ url: supabaseUrl, serviceRoleKey: supabaseServiceRoleKey })
          : await createSqliteStore();

      await instance.init();
      storeInstance = instance;
      return instance;
    })().catch((err) => {
      storeInitPromise = null;
      throw err;
    });
  }
  return storeInitPromise;
}
