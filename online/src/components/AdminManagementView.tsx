import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { PublicUser, UserRole } from '../types';

interface AdminManagementViewProps {
  users: PublicUser[];
  currentUserId: string;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
}

export const AdminManagementView: React.FC<AdminManagementViewProps> = ({
  users,
  currentUserId,
  authFetch,
  onRefresh,
}) => {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('admin');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await authFetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim() || undefined,
          password: password || undefined,
          role,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create account');

      setFullName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('admin');
      setSuccess(
        `${data.role === 'super_admin' ? 'Super Admin' : 'Admin'} "${data.username}" created successfully.`
      );
      await onRefresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u: PublicUser) => {
    setError(null);
    try {
      const res = await authFetch(`/api/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !u.active }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to update user');
      }
      await onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const deleteUser = async (id: string) => {
    setError(null);
    try {
      const res = await authFetch(`/api/users/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to delete user');
      }
      await onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Create New Admin Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-4">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#009688] to-[#00796B] text-white shadow-sm">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0A111F]">Create New Account</h2>
            <p className="text-xs text-slate-500">
              Choose Super Admin (full access) or Admin (Exam JSON &amp; downloads)
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleCreateAdmin} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
              Full Name *
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Karthik R"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-[#009688] focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
              Username *
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g., admin_chennai"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-[#009688] focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
              Microsoft Email (Optional)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g., admin@technoschool.in"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-[#009688] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
              Password {email.trim() ? '(Optional for Microsoft SSO)' : '*'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Set login password"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-[#009688] focus:outline-none"
              required={!email.trim()}
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
              Role *
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#009688] focus:outline-none"
            >
              <option value="admin">Admin (Attach Exam JSON &amp; Download .exe)</option>
              <option value="super_admin">Super Admin (Full Portal Access)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#D95F00] py-3 text-xs font-extrabold text-white shadow transition hover:brightness-110 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>
              {saving
                ? 'Creating...'
                : role === 'super_admin'
                ? 'Create Super Admin Account'
                : 'Create Admin Account'}
            </span>
          </button>
        </form>
      </section>

      {/* Users Table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
        <div className="border-b border-slate-100 px-6 py-4">
          <h3 className="text-base font-extrabold text-[#0A111F]">
            Portal Accounts ({users.length})
          </h3>
          <p className="text-xs text-slate-500">
            Manage Super Admin &amp; Admin access permissions
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {users.map((u) => {
            const isSuper = u.role === 'super_admin';
            const isSelf = u.id === currentUserId;
            return (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-white ${
                      isSuper ? 'bg-[#0A111F]' : 'bg-[#009688]'
                    }`}
                  >
                    {isSuper ? <ShieldCheck className="h-5 w-5 text-[#FF7A00]" /> : <Shield className="h-5 w-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-[#0A111F]">
                        {u.fullName}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                          isSuper
                            ? 'bg-orange-100 text-[#D95F00]'
                            : 'bg-teal-100 text-[#00796B]'
                        }`}
                      >
                        {isSuper ? 'Super Admin' : 'Admin'}
                      </span>
                      {!u.active && (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                          Disabled
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      Username: <code className="font-bold text-slate-700">{u.username}</code>
                      {u.email && (
                        <>
                          {' '}• Microsoft:{' '}
                          <code className="font-bold text-indigo-700">{u.email}</code>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {!isSelf && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleActive(u)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                        u.active
                          ? 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {u.active ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteUser(u.id)}
                      className="rounded-lg border border-slate-200 p-2 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      title="Delete Account"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
