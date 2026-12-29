import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SchoolRecord, UserRecord } from './types.ts';

let client: SupabaseClient | null = null;
let initialized = false;

export function getSupabaseClient(): SupabaseClient | null {
  if (client) return client;
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!url || !key) return null;
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export function isSupabaseEnabled(): boolean {
  return Boolean(getSupabaseClient());
}

export async function fetchUsersFromDb(): Promise<UserRecord[] | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from('ts_users')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) {
    console.error('[Supabase] fetchUsers error:', error.message);
    return null;
  }
  return (data || []).map((row) => ({
    id: row.id,
    username: row.username,
    email: row.email || undefined,
    fullName: row.full_name,
    passwordHash: row.password_hash,
    role: row.role,
    authProvider: row.auth_provider || 'local',
    active: Boolean(row.active),
    createdAt: row.created_at,
  }));
}

export async function syncUsersToDb(users: UserRecord[]): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    const rows = users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email || null,
      full_name: u.fullName,
      password_hash: u.passwordHash,
      role: u.role,
      auth_provider: u.authProvider || 'local',
      active: u.active,
      created_at: u.createdAt || new Date().toISOString(),
    }));
    if (rows.length > 0) {
      const { error } = await sb.from('ts_users').upsert(rows, { onConflict: 'id' });
      if (error) console.error('[Supabase] upsert users error:', error.message);
    }
    // Remove deleted users
    const ids = new Set(users.map((u) => u.id));
    const { data: existing } = await sb.from('ts_users').select('id');
    const toDelete = (existing || []).map((r) => r.id).filter((id) => !ids.has(id));
    if (toDelete.length > 0) {
      await sb.from('ts_users').delete().in('id', toDelete);
    }
  } catch (err) {
    console.error('[Supabase] syncUsers failed:', (err as Error).message);
  }
}

export async function fetchSchoolsFromDb(): Promise<SchoolRecord[] | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from('ts_schools')
    .select('id, data, created_at')
    .order('created_at', { ascending: false });
  if (error) {
    console.error('[Supabase] fetchSchools error:', error.message);
    return null;
  }
  return (data || []).map((row) => row.data as SchoolRecord);
}

export async function syncSchoolsToDb(schools: SchoolRecord[]): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    const rows = schools.map((s) => ({
      id: s.id,
      school_name: s.schoolName,
      executive_name: s.executiveName || null,
      order_signature: s.orderSignature || null,
      data: s,
      created_at: s.createdAt || new Date().toISOString(),
    }));
    if (rows.length > 0) {
      const { error } = await sb.from('ts_schools').upsert(rows, { onConflict: 'id' });
      if (error) console.error('[Supabase] upsert schools error:', error.message);
    }
    const ids = new Set(schools.map((s) => s.id));
    const { data: existing } = await sb.from('ts_schools').select('id');
    const toDelete = (existing || []).map((r) => r.id).filter((id) => !ids.has(id));
    if (toDelete.length > 0) {
      await sb.from('ts_schools').delete().in('id', toDelete);
    }
  } catch (err) {
    console.error('[Supabase] syncSchools failed:', (err as Error).message);
  }
}

export async function fetchSettingFromDb<T>(key: string): Promise<T | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from('ts_settings')
    .select('value')
    .eq('key', key)
    .maybeSingle();
  if (error || !data) return null;
  return data.value as T;
}

export async function saveSettingToDb(key: string, value: unknown): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    await sb.from('ts_settings').upsert(
      { key, value, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  } catch (err) {
    console.error('[Supabase] saveSetting failed:', (err as Error).message);
  }
}

export async function hydrateFromSupabase(callbacks: {
  onUsers: (users: UserRecord[]) => void;
  onSchools: (schools: SchoolRecord[]) => void;
  onLicenseKeys: (pair: unknown) => void;
}): Promise<boolean> {
  if (initialized || !isSupabaseEnabled()) return false;
  initialized = true;
  console.log('[Supabase] Connecting & hydrating database...');
  const [users, schools, keys] = await Promise.all([
    fetchUsersFromDb(),
    fetchSchoolsFromDb(),
    fetchSettingFromDb('license_keypair'),
  ]);
  if (users && users.length > 0) {
    callbacks.onUsers(users);
    console.log(`[Supabase] Loaded ${users.length} users.`);
  }
  if (schools && schools.length > 0) {
    callbacks.onSchools(schools);
    console.log(`[Supabase] Loaded ${schools.length} schools.`);
  }
  if (keys) {
    callbacks.onLicenseKeys(keys);
    console.log('[Supabase] Loaded Ed25519 license keypair.');
  }
  return true;
}
