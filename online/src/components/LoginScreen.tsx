import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  FileJson,
  Layers,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { AuthSession } from '../types';

interface LoginScreenProps {
  onLogin: (session: AuthSession) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [msConfigured, setMsConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const msError = params.get('ms_error');
    if (msError) {
      setError(msError);
      window.history.replaceState({}, '', window.location.pathname);
    }
    fetch('/api/auth/providers')
      .then((r) => (r.ok ? r.json() : { microsoft: false }))
      .then((d: { microsoft?: boolean }) => setMsConfigured(Boolean(d.microsoft)))
      .catch(() => setMsConfigured(false));
  }, []);

  const handleMicrosoftSignIn = () => {
    setError(null);
    if (msConfigured === false) {
      setError(
        'Microsoft Sign-In is not configured yet. Add MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET in Vercel Environment Variables.'
      );
      return;
    }
    window.location.href = '/api/auth/microsoft';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid credentials');
      onLogin({
        token: data.token,
        userId: data.userId,
        username: data.username,
        fullName: data.fullName,
        role: data.role,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-12">
      {/* Left Brand Panel — Distinct Light Teal-Cyan Tint (Logo Only Here) */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-teal-200/80 bg-gradient-to-br from-[#D4F3F0] via-[#E6F7F6] to-[#FFEBD6] p-12 text-slate-900 lg:col-span-7 lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage: 'radial-gradient(rgba(0, 121, 107, 0.18) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#009688]/20 blur-3xl" />
        <div className="pointer-events-none absolute right-0 -bottom-24 h-96 w-96 rounded-full bg-[#FF7A00]/20 blur-3xl" />

        <div className="relative flex flex-col items-start gap-2">
          <img
            src="/text_format_logo.png"
            alt="TechnoSchool — Education Redefined"
            className="h-11 w-auto object-contain"
          />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[10px] font-extrabold tracking-wider text-[#00796B] uppercase ring-1 ring-teal-200/80">
            <Sparkles className="h-3 w-3 text-[#FF7A00]" />
            Enterprise Deployment Portal
          </span>
        </div>

        <div className="relative max-w-xl space-y-6">
          <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-[#0A111F]">
            Build &amp; Deliver Custom{' '}
            <span className="text-[#009688]">Offline Suites</span> for Every School.
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Manage school curriculum orders, attach rich chapter Practice Exam JSONs with
            offline media, and export Windows 7+ &amp; Android offline packages in one click.
          </p>

          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-xs backdrop-blur-xs">
              <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#009688]">
                <ShieldCheck className="h-4.5 w-4.5" />
              </div>
              <div className="text-xs font-extrabold text-[#0A111F]">Role-Based Access</div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Super Admin &amp; Admin portals
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-xs backdrop-blur-xs">
              <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-[#F36F00]">
                <FileJson className="h-4.5 w-4.5" />
              </div>
              <div className="text-xs font-extrabold text-[#0A111F]">Exam JSON Sync</div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Auto-caches exam images offline
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-xs backdrop-blur-xs">
              <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Layers className="h-4.5 w-4.5" />
              </div>
              <div className="text-xs font-extrabold text-[#0A111F]">Shared 1-EXE</div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Multi-school shortcut bundles
              </div>
            </div>
          </div>
        </div>

        <div className="relative text-xs font-medium text-slate-500">
          © 2026 TechnoSchool • NEP 2020 &amp; NCF 2023 Aligned ICT Solutions
        </div>
      </div>

      {/* Right Login Card — Crisp Pure White, No Duplicate Logo */}
      <div className="flex flex-col items-center justify-center bg-white p-6 lg:col-span-5 lg:p-12">
        {/* Compact logo shown only on mobile (< lg) */}
        <div className="mb-6 flex flex-col items-center lg:hidden">
          <img
            src="/text_format_logo.png"
            alt="TechnoSchool — Education Redefined"
            className="h-9 w-auto object-contain"
          />
          <span className="mt-1.5 text-[10px] font-bold tracking-wider text-[#00796B] uppercase">
            Enterprise Deployment Portal
          </span>
        </div>

        <div className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-8 shadow-xl shadow-slate-900/5">
          <div className="mb-7 text-center">
            <h2 className="text-2xl font-extrabold text-[#0A111F]">
              Portal Sign In
            </h2>
            <p className="mt-1.5 text-xs font-medium text-slate-500">
              Sign in with your Super Admin or Admin account
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-3 pr-4 pl-10 text-sm font-semibold text-slate-900 transition focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/20 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  autoFocus
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-3 pr-11 pl-10 text-sm font-semibold text-slate-900 transition focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/20 focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  tabIndex={-1}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#009688] to-[#00796B] py-3.5 text-sm font-extrabold text-white shadow-lg shadow-teal-600/20 transition hover:brightness-110 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              <span>{loading ? 'Signing In...' : 'Sign In to Portal'}</span>
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              or continue with
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleMicrosoftSignIn}
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white py-3 text-sm font-bold text-slate-800 shadow-xs transition hover:border-slate-400 hover:bg-slate-50"
          >
            <svg className="h-4.5 w-4.5" viewBox="0 0 21 21" aria-hidden="true">
              <rect x="1" y="1" width="9" height="9" fill="#F25022" />
              <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
              <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
              <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
            </svg>
            <span>Sign in with Microsoft</span>
          </button>

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-[11px] text-slate-500">
            Super Admin default: <code className="font-bold text-slate-700">admin</code> /{' '}
            <code className="font-bold text-slate-700">techno@2026</code>
          </div>
        </div>
      </div>
    </div>
  );
};
