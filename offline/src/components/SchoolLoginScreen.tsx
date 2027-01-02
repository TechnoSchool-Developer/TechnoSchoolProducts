import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Copy,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LayoutTemplate,
  Lock,
  Pencil,
  PlayCircle,
  Presentation,
  Puzzle,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import logoTextImg from '../../assets/images/text_format_logo.png';
import bannerBooksImg from '../assets/banner-books-ict.jpg';
import { LicenseStatus, SchoolConfig } from '../types/curriculum';

interface SchoolLoginScreenProps {
  schoolConfig: SchoolConfig | null;
  initialLicenseStatus?: LicenseStatus | null;
  onLicenseUpdated?: (status: LicenseStatus) => void;
  onLoginSuccess: () => void;
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const SchoolLoginScreen: React.FC<SchoolLoginScreenProps> = ({
  schoolConfig,
  initialLicenseStatus,
  onLicenseUpdated,
  onLoginSuccess,
}) => {
  const defaultUsername = schoolConfig?.auth?.username || 'school';
  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  // Offline Hardware-ID Seat License Gate
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus | null>(
    initialLicenseStatus || null
  );
  const [activationMode, setActivationMode] = useState<'code' | 'key'>('code');
  const [activationCode, setActivationCode] = useState('');
  const [activationKey, setActivationKey] = useState('');
  const [activating, setActivating] = useState(false);
  const [copiedMid, setCopiedMid] = useState(false);

  useEffect(() => {
    if (initialLicenseStatus) {
      setLicenseStatus(initialLicenseStatus);
    }
  }, [initialLicenseStatus]);

  useEffect(() => {
    if (window.technoAPI?.getLicenseStatus) {
      window.technoAPI
        .getLicenseStatus()
        .then((st) => {
          setLicenseStatus(st);
          onLicenseUpdated?.(st);
          if (st && st.required && st.activated && !st.expired) {
            onLoginSuccess();
          }
        })
        .catch(() => {});
    }
  }, [schoolConfig?.schoolId]);

  const needsActivation = Boolean(licenseStatus && licenseStatus.required && !licenseStatus.activated);
  const isExpired = Boolean(licenseStatus?.expired);

  const handleCopyMachineId = async () => {
    if (!licenseStatus?.machineId) return;
    try {
      await navigator.clipboard.writeText(licenseStatus.machineId);
      setCopiedMid(true);
      setTimeout(() => setCopiedMid(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleActivatePc = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setActivating(true);
    try {
      const api = window.technoAPI as unknown as {
        activateWithCode?: (c: string) => Promise<{
          ok: boolean;
          error?: string;
          machineId?: string;
          daysRemaining?: number;
          maxSystems?: number;
        }>;
        activateLicenseKey?: (k: string) => Promise<{
          ok: boolean;
          error?: string;
          machineId?: string;
          daysRemaining?: number;
          maxSystems?: number;
        }>;
      };

      const res =
        activationMode === 'code' && api?.activateWithCode
          ? await api.activateWithCode(activationCode.trim())
          : api?.activateLicenseKey
          ? await api.activateLicenseKey(activationKey.trim())
          : { ok: false, error: 'Activation API unavailable.' };

      if (!res.ok) {
        setError(res.error || 'Activation failed.');
        return;
      }
      const nextStatus: LicenseStatus = {
        required: true,
        activated: true,
        expired: false,
        machineId: res.machineId || licenseStatus?.machineId || '',
        maxSystems: res.maxSystems ?? licenseStatus?.maxSystems,
        daysRemaining: res.daysRemaining ?? 365,
      };
      setLicenseStatus(nextStatus);
      onLicenseUpdated?.(nextStatus);
      setActivationCode('');
      setActivationKey('');
      // If activated from zero-file installer mode, reload so school name & ordered classes apply immediately
      if (!schoolConfig?.schoolId) {
        window.location.reload();
        return;
      }
      // Go straight into the classroom — no separate username/password step!
      onLoginSuccess();
    } catch {
      setError('Unable to verify activation. Please try again.');
    } finally {
      setActivating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setChecking(true);

    try {
      const auth = schoolConfig?.auth;
      const trimmedUser = username.trim().toLowerCase();

      if (auth) {
        const enteredHash = await sha256Hex(password);
        if (
          trimmedUser === auth.username.toLowerCase() &&
          enteredHash === auth.passwordHash
        ) {
          onLoginSuccess();
          return;
        }
        setError('Invalid School Username or Password / PIN.');
        return;
      }

      if (trimmedUser === 'school' && (password === '1234' || password === 'techno@2026')) {
        onLoginSuccess();
        return;
      }
      setError('Invalid credentials. Default local login: school / 1234');
    } catch {
      setError('Unable to verify credentials offline.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-[#FAF9F5] lg:grid-cols-12">
      {/* Left Panel — Creative Student Classroom Desk & Learning Journey (Logo Only Here) */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-200/80 bg-gradient-to-br from-[#E2F5F2] via-[#FFFBF5] to-[#FFEED9] p-10 text-slate-900 lg:col-span-7 lg:flex xl:p-12">
        <div className="pointer-events-none absolute inset-0 pattern-chalk opacity-55" />
        <div className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-[#FF7A00]/16 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-[#009688]/16 blur-3xl" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#009688] via-[#00C2CB] to-[#FF7A00]" />

        {/* Subtle School Doodle Accents */}
        <GraduationCap className="pointer-events-none absolute top-14 right-14 h-16 w-16 rotate-[12deg] text-[#009688]/[0.10]" />
        <Compass className="pointer-events-none absolute bottom-24 right-10 h-14 w-14 rotate-[-14deg] text-[#FF7A00]/[0.11]" />
        <Pencil className="pointer-events-none absolute top-40 left-10 h-10 w-10 rotate-[-30deg] text-[#112236]/[0.07]" />

        {/* Brand Header */}
        <div className="relative flex flex-col items-start gap-2.5">
          <img
            src={logoTextImg}
            alt="TechnoSchool — Education Redefined"
            className="h-11 w-auto object-contain"
          />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[10px] font-extrabold tracking-wider text-[#00796B] uppercase shadow-xs ring-1 ring-teal-200">
            <Sparkles className="h-3 w-3 text-[#FF7A00]" />
            Student &amp; Classroom Suite
          </span>
        </div>

        {/* Center Hero Copy + Interactive Student Classroom Scene */}
        <div className="relative my-auto py-4">
          <div className="max-w-xl space-y-2.5">
            <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-[#0A111F] xl:text-[42px]">
              {schoolConfig?.schoolName ? (
                schoolConfig.schoolName
              ) : (
                <>
                  Learn. <span className="text-[#009688]">Create.</span>{' '}
                  <span className="text-[#F36F00]">Explore.</span>
                </>
              )}
            </h1>

            {schoolConfig?.orderedSeriesSummary ? (
              <div className="inline-flex items-center gap-2 rounded-xl bg-white/95 px-4 py-1.5 text-xs font-extrabold text-[#D95F00] shadow-xs ring-1 ring-orange-200">
                <BookOpen className="h-4 w-4 text-[#FF7A00]" />
                <span>{schoolConfig.orderedSeriesSummary}</span>
              </div>
            ) : (
              <p className="text-sm font-semibold text-slate-600">
                Everything students &amp; teachers need inside one digital classroom.
              </p>
            )}
          </div>

          {/* Layered Student Scene (Zero Box Edge on Artwork!) */}
          <div className="relative mx-auto mt-5 flex h-[280px] max-w-[540px] items-center justify-center xl:h-[310px]">
            {/* Subtle Dashed Paper-Plane Loop */}
            <svg
              viewBox="0 0 500 260"
              fill="none"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
            >
              <path
                d="M 40 210 C 110 70, 220 230, 310 100 C 370 15, 430 65, 470 40"
                stroke="#009688"
                strokeWidth="2"
                strokeDasharray="6 7"
                strokeLinecap="round"
              />
            </svg>

            {/* Center Seamless Books & Laptop Artwork (Radial Fade Mask) */}
            <div
              className="relative flex h-64 w-72 items-center justify-center xl:h-72 xl:w-80"
              style={{
                maskImage: 'radial-gradient(ellipse at center, black 54%, transparent 80%)',
                WebkitMaskImage: 'radial-gradient(ellipse at center, black 54%, transparent 80%)',
              }}
            >
              <img
                src={bannerBooksImg}
                alt="TechnoSchool Digital Classroom"
                className="h-full w-full scale-110 object-cover object-center mix-blend-multiply"
              />
            </div>

            {/* Floating Card 1: Mini Ruled Student Notebook (Top-Left) */}
            <div className="animate-float-slow absolute top-3 left-0 hidden w-40 overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-lg shadow-slate-900/5 backdrop-blur-xs sm:block xl:left-2">
              <div className="h-1.5 w-full bg-gradient-to-r from-[#009688] to-[#00BFA5]" />
              <div className="space-y-1.5 p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wide text-[#00796B] uppercase">
                  <Pencil className="h-3 w-3" />
                  <span>Lesson Ready</span>
                </div>
                <div className="space-y-1.5 pt-0.5">
                  <div className="h-1.5 w-full rounded-full bg-teal-100" />
                  <div className="h-1.5 w-4/5 rounded-full bg-slate-100" />
                  <div className="h-1.5 w-3/5 rounded-full bg-slate-100" />
                </div>
                <div className="flex items-center gap-1 pt-1 text-[10px] font-bold text-emerald-600">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Smartboard Mode</span>
                </div>
              </div>
            </div>

            {/* Floating Card 2: Achievement Star Badge (Top-Right) */}
            <div className="animate-float-delayed absolute top-5 right-0 hidden items-center gap-2.5 rounded-2xl border border-orange-200/90 bg-white/95 px-3.5 py-2.5 shadow-lg shadow-orange-500/10 backdrop-blur-xs sm:flex xl:right-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF7A00] to-[#D95F00] text-white shadow-sm">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-extrabold text-[#112236]">Fun Practice Tests</div>
                <div className="text-[10px] font-semibold text-slate-500">Instant Answer Key</div>
              </div>
            </div>

            {/* Floating Element 3: Mini Tilted Hardcover Book Spines (Bottom-Left) */}
            <div className="absolute bottom-2 left-4 hidden items-end gap-1.5 sm:flex xl:left-6">
              <div className="flex h-20 w-8 -rotate-6 flex-col items-center justify-between rounded-md bg-gradient-to-b from-[#009688] to-[#00695C] py-2 text-[9px] font-extrabold text-white shadow-md">
                <span className="h-1 w-4 rounded-full bg-white/40" />
                <span>C1</span>
                <span className="h-1 w-4 rounded-full bg-white/40" />
              </div>
              <div className="flex h-24 w-8 flex-col items-center justify-between rounded-md bg-gradient-to-b from-[#FF7A00] to-[#D95F00] py-2 text-[9px] font-extrabold text-white shadow-md">
                <span className="h-1 w-4 rounded-full bg-white/40" />
                <span>C2</span>
                <span className="h-1 w-4 rounded-full bg-white/40" />
              </div>
              <div className="flex h-[74px] w-8 rotate-[7deg] flex-col items-center justify-between rounded-md bg-gradient-to-b from-[#1A3350] to-[#112236] py-2 text-[9px] font-extrabold text-white shadow-md">
                <span className="h-1 w-4 rounded-full bg-white/40" />
                <span>C3</span>
                <span className="h-1 w-4 rounded-full bg-white/40" />
              </div>
            </div>

            {/* Floating Card 4: Interactive Puzzle Pill (Bottom-Right) */}
            <div className="animate-float-slow absolute right-2 bottom-4 hidden items-center gap-2 rounded-2xl border border-teal-200/90 bg-white/95 px-3.5 py-2.5 shadow-lg shadow-teal-900/10 backdrop-blur-xs sm:flex xl:right-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[#00796B] ring-1 ring-teal-200">
                <Puzzle className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[11px] font-extrabold text-[#112236]">Puzzle &amp; Drag-Drop</div>
                <div className="text-[10px] font-semibold text-slate-500">Interactive Activities</div>
              </div>
            </div>
          </div>

          {/* 3-Step Student Journey Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[#00796B] shadow-xs ring-1 ring-teal-200/80">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#009688] text-[9px] font-extrabold text-white">1</span>
              Pick Class
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[#112236] shadow-xs ring-1 ring-slate-200/80">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#112236] text-[9px] font-extrabold text-white">2</span>
              Open Chapter
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[#D95F00] shadow-xs ring-1 ring-orange-200/80">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#FF7A00] text-[9px] font-extrabold text-white">3</span>
              Learn &amp; Practice
            </span>
          </div>

          {/* 4 Mini Sticky-Note Module Tabs */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50/90 px-2.5 py-1 text-[10px] font-bold text-[#00796B] ring-1 ring-teal-200/70">
              <Presentation className="h-3 w-3 text-[#009688]" />
              Teaching Aid
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100/90 px-2.5 py-1 text-[10px] font-bold text-[#112236] ring-1 ring-slate-200">
              <PlayCircle className="h-3 w-3 text-[#112236]" />
              CBT
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50/90 px-2.5 py-1 text-[10px] font-bold text-[#D95F00] ring-1 ring-orange-200/70">
              <ClipboardCheck className="h-3 w-3 text-[#FF7A00]" />
              Practice Test
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50/90 px-2.5 py-1 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200/70">
              <LayoutTemplate className="h-3 w-3 text-amber-500" />
              Templates
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="relative flex items-center justify-between text-xs font-medium text-slate-500">
          <span>© 2026 TechnoSchool • NEP 2020 &amp; NCF 2023 Aligned</span>
          <span className="hidden items-center gap-1.5 font-bold text-[#00796B] sm:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            One-Time Activation
          </span>
        </div>
      </div>

      {/* Right Panel — Warm Paper Desk + Hardcover Book Sign-In Card */}
      <div className="bg-tech-grid flex flex-col items-center justify-center p-6 lg:col-span-5 lg:p-10">
        {/* Compact logo shown only on mobile (< lg) */}
        <div className="mb-6 flex flex-col items-center lg:hidden">
          <img
            src={logoTextImg}
            alt="TechnoSchool — Education Redefined"
            className="h-9 w-auto object-contain"
          />
          <span className="mt-1.5 text-[10px] font-bold tracking-wider text-[#00796B] uppercase">
            Classroom Digital Library
          </span>
        </div>

        {/* Tactile 3D Hardcover Textbook Sign-In Card */}
        <div className="book-card flex w-full max-w-md overflow-hidden border border-slate-200/90 bg-white">
          {/* Colored Left Book Spine */}
          <div className="relative w-4 shrink-0 bg-gradient-to-b from-[#009688] via-[#00796B] to-[#112236]">
            <div className="book-spine-groove absolute inset-0" />
          </div>

          <div className="relative flex-1 p-8 pt-9">
            {/* Clipped Orange Ribbon Bookmark */}
            <div className="bookmark-ribbon absolute top-0 right-6 bg-gradient-to-b from-[#FF7A00] to-[#D95F00] px-2.5 pt-2 pb-3 text-[9px] font-extrabold tracking-wider text-white uppercase shadow-sm">
              School
            </div>

            <div className="mb-7">
              <div className="mb-3.5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#009688] to-[#00796B] text-white shadow-md shadow-teal-600/20">
                <BookOpen className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#0A111F]">
                School Sign In
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-500">
                Enter your school username &amp; PIN to open your books
              </p>
              {schoolConfig?.schoolName && (
                <span className="mt-2.5 inline-block rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-[#00796B] ring-1 ring-teal-200">
                  {schoolConfig.schoolName}
                </span>
              )}
            </div>

            {error && (
              <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {needsActivation ? (
              <form onSubmit={handleActivatePc} className="space-y-4">
                {isExpired && (
                  <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-left">
                    <div className="text-xs font-extrabold tracking-wide text-red-700 uppercase">
                      Your License Has Expired
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-red-600">
                      The 365-day license period for this PC has ended. Enter a renewal key from TechnoSchool to continue.
                    </p>
                  </div>
                )}

                {licenseStatus?.clockTampered && !isExpired && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-left text-xs font-bold text-amber-800">
                    {licenseStatus.reason}
                  </div>
                )}

                {activationMode === 'code' ? (
                  <div>
                    <label className="mb-1.5 block text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                      Activation Code (From README.txt)
                    </label>
                    <input
                      type="text"
                      value={activationCode}
                      onChange={(e) => setActivationCode(e.target.value.toUpperCase())}
                      placeholder="e.g., TS-BLUE-4829"
                      className="w-full rounded-xl border border-slate-300 bg-[#FAF9F5] px-4 py-3 font-mono text-sm font-extrabold tracking-wider text-[#112236] uppercase transition focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/20 focus:outline-none"
                      required
                    />
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Uses <strong>1 of {licenseStatus?.maxSystems || 30} systems</strong> automatically (needs internet once, then <strong>100% offline for 365 days</strong>).
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActivationMode('key');
                        setError(null);
                      }}
                      className="mt-2 text-[11px] font-bold text-[#00796B] hover:underline"
                    >
                      No internet? Use Offline Machine ID Key
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3.5">
                      <div className="mb-1.5 flex items-center justify-between text-[10px] font-extrabold tracking-wider text-[#D95F00] uppercase">
                        <span className="inline-flex items-center gap-1">
                          <KeyRound className="h-3.5 w-3.5" />
                          This PC&apos;s Machine ID
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyMachineId}
                          className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#00796B] ring-1 ring-teal-200 hover:bg-teal-50"
                        >
                          {copiedMid ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          {copiedMid ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <div className="font-mono text-sm font-extrabold tracking-wide text-[#112236]">
                        {licenseStatus?.machineId}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                        Offline Activation Key (One-Time)
                      </label>
                      <textarea
                        rows={3}
                        value={activationKey}
                        onChange={(e) => setActivationKey(e.target.value)}
                        placeholder="Paste your TS1.... activation key from TechnoSchool"
                        className="w-full resize-none rounded-xl border border-slate-300 bg-[#FAF9F5] p-3 font-mono text-xs font-semibold text-slate-900 transition focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/20 focus:outline-none"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setActivationMode('code');
                          setError(null);
                        }}
                        className="mt-2 text-[11px] font-bold text-[#00796B] hover:underline"
                      >
                        ← Back to simple Activation Code
                      </button>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={activating}
                  className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#112236] to-[#009688] py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{activating ? 'Activating...' : 'Activate & Enter Classroom'}</span>
                </button>
              </form>
            ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                  School Username / Code
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter school username"
                    className="w-full rounded-xl border border-slate-300 bg-[#FAF9F5] py-3 pr-4 pl-10 text-sm font-semibold text-slate-900 transition focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/20 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                  Password / PIN
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password or PIN"
                    autoFocus
                    className="w-full rounded-xl border border-slate-300 bg-[#FAF9F5] py-3 pr-11 pl-10 text-sm font-semibold text-slate-900 transition focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/20 focus:outline-none"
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
                {schoolConfig?.auth?.hint ? (
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Hint: {schoolConfig.auth.hint}
                  </p>
                ) : !schoolConfig?.auth ? (
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Local default: <code className="font-bold">school</code> /{' '}
                    <code className="font-bold">1234</code>
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={checking}
                className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#009688] py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange-500/20 transition hover:brightness-110 disabled:opacity-60"
              >
                <span>{checking ? 'Verifying...' : 'Activate & Open Library'}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
            </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
