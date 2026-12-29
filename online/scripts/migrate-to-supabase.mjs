import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

const url = (process.env.SUPABASE_URL || '').trim();
const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();

if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.');
  process.exit(1);
}

const sb = createClient(url, key, { auth: { persistSession: false } });
const dataDir = path.resolve(process.cwd(), 'data');

async function main() {
  const usersFile = path.join(dataDir, 'users.json');
  if (fs.existsSync(usersFile)) {
    const users = JSON.parse(fs.readFileSync(usersFile, 'utf-8'));
    const rows = users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email || null,
      full_name: u.fullName,
      password_hash: u.passwordHash,
      role: u.role,
      auth_provider: u.authProvider || 'local',
      active: Boolean(u.active),
      created_at: u.createdAt || new Date().toISOString(),
    }));
    const { error } = await sb.from('ts_users').upsert(rows, { onConflict: 'id' });
    if (error) throw error;
    console.log(`Uploaded ${rows.length} user(s) to Supabase.`);
  }

  const schoolsFile = path.join(dataDir, 'schools.json');
  if (fs.existsSync(schoolsFile)) {
    const schools = JSON.parse(fs.readFileSync(schoolsFile, 'utf-8'));
    const rows = schools.map((s) => ({
      id: s.id,
      school_name: s.schoolName,
      executive_name: s.executiveName || null,
      order_signature: s.orderSignature || null,
      data: s,
      created_at: s.createdAt || new Date().toISOString(),
    }));
    const { error } = await sb.from('ts_schools').upsert(rows, { onConflict: 'id' });
    if (error) throw error;
    console.log(`Uploaded ${rows.length} school(s) to Supabase.`);
  }

  const keysFile = path.join(dataDir, 'license-keys.json');
  if (fs.existsSync(keysFile)) {
    const pair = JSON.parse(fs.readFileSync(keysFile, 'utf-8'));
    const { error } = await sb
      .from('ts_settings')
      .upsert({ key: 'license_keypair', value: pair, updated_at: new Date().toISOString() });
    if (error) throw error;
    console.log('Uploaded Ed25519 license keypair to Supabase.');
  }

  console.log('Migration complete!');
}

main().catch((err) => {
  console.error('Migration failed:', err.message || err);
  process.exit(1);
});
