import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  Check,
  Download,
  FileSpreadsheet,
  FolderArchive,
  FolderOpen,
  Loader2,
  LogOut,
  Menu,
  PackageCheck,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AuthSession,
  BuildJob,
  CatalogData,
  PlatformTarget,
  PublicUser,
  SchoolRecord,
  SharedGroup,
} from './types';
import { LoginScreen } from './components/LoginScreen';
import { AdminManagementView } from './components/AdminManagementView';
import { SchoolDetailView } from './components/SchoolDetailView';
import { CreateSchoolOrderView } from './components/CreateSchoolOrderView';
import { ProductsBrowserView } from './components/ProductsBrowserView';

const SESSION_KEY = 'techno_portal_session';
const VIEW_KEY = 'techno_portal_view';
const SCHOOL_ID_KEY = 'techno_portal_school_id';

type PortalView = 'schools' | 'school-detail' | 'add-school' | 'admins' | 'builds' | 'products';

export const App: React.FC = () => {
  const [session, setSession] = useState<AuthSession | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as AuthSession) : null;
    } catch {
      return null;
    }
  });

  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [schools, setSchools] = useState<SchoolRecord[]>([]);
  const [sharedGroups, setSharedGroups] = useState<SharedGroup[]>([]);
  const [builds, setBuilds] = useState<BuildJob[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);

  const [view, setView] = useState<PortalView>(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY) as PortalView | null;
      if (
        saved === 'schools' ||
        saved === 'school-detail' ||
        saved === 'add-school' ||
        saved === 'admins' ||
        saved === 'builds' ||
        saved === 'products'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'schools';
  });
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SCHOOL_ID_KEY);
    } catch {
      return null;
    }
  });
  const [selectedSchool, setSelectedSchool] = useState<SchoolRecord | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [executiveFilter, setExecutiveFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [seriesFilter, setSeriesFilter] = useState('all');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | 'shared' | 'unique'>('all');
  const [examFilter, setExamFilter] = useState<'all' | 'with' | 'without'>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showDownloadsMenu, setShowDownloadsMenu] = useState(false);
  const [selectedSchoolIds, setSelectedSchoolIds] = useState<string[]>([]);
  const [confirmDownload, setConfirmDownload] = useState<
    | { kind: 'school'; schoolId: string; schoolName: string; platform: PlatformTarget; installerType: 'portable' | 'nsis' }
    | { kind: 'shared'; signature: string; summary: string; count: number }
    | { kind: 'executive'; executiveName: string; count: number; schoolIds?: string[] }
    | null
  >(null);
  const revealedExecJobsRef = useRef<Set<string>>(new Set());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Super Admin Add School Form State
  const [schoolName, setSchoolName] = useState('');
  const [city, setCity] = useState('');
  const [executiveName, setExecutiveName] = useState('');
  const [maxSystems, setMaxSystems] = useState<number>(30);
  const [selectedDeliverables, setSelectedDeliverables] = useState<string[]>([
    'ppt',
    'video',
    'exam',
    'template',
  ]);
  const [matrix, setMatrix] = useState<Record<string, number[]>>({
    regular: [1, 2, 3, 4, 5],
  });
  const [selectedElite, setSelectedElite] = useState<string[]>([]);
  const [savingSchool, setSavingSchool] = useState(false);
  const [bulkSuccess, setBulkSuccess] = useState<string | null>(null);
  const bulkFileInputRef = useRef<HTMLInputElement | null>(null);

  const isSuperAdmin = session?.role === 'super_admin';

  const authFetch = async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (session?.token) headers.set('x-admin-token', session.token);
    const res = await fetch(url, { ...init, headers });
    if (res.status === 401) {
      localStorage.removeItem(SESSION_KEY);
      setSession(null);
      throw new Error('Session expired. Please sign in again.');
    }
    return res;
  };

  const loadAll = async () => {
    if (!session) return;
    try {
      const reqs: Promise<Response>[] = [
        authFetch('/api/catalog'),
        authFetch('/api/schools'),
        authFetch('/api/builds'),
      ];
      if (session.role === 'super_admin') {
        reqs.push(authFetch('/api/users'));
      }
      const [catRes, schRes, bldRes, usrRes] = await Promise.all(reqs);
      if (catRes.ok) setCatalog(await catRes.json());
      if (schRes.ok) {
        const d = await schRes.json();
        setSchools(d.schools || []);
        setSharedGroups(d.sharedGroups || []);
      }
      if (bldRes.ok) setBuilds(await bldRes.json());
      if (usrRes && usrRes.ok) setUsers(await usrRes.json());
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const msToken = params.get('ms_token');
    if (!msToken) return;
    window.history.replaceState({}, '', window.location.pathname);
    fetch('/api/auth/me', {
      headers: { 'x-admin-token': msToken },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok) {
          handleLogin({
            token: msToken,
            userId: data.userId,
            username: data.username,
            fullName: data.fullName,
            role: data.role,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadAll();
  }, [session?.token]);

  useEffect(() => {
    if (!session) return;
    const hasActive = builds.some(
      (b) => b.status === 'queued' || b.status === 'staging' || b.status === 'packaging'
    );
    if (!hasActive) return;

    const timer = setInterval(() => {
      authFetch('/api/builds')
        .then((r) => r.json())
        .then((data: BuildJob[]) => setBuilds(data))
        .catch(() => {});
    }, 2000);
    return () => clearInterval(timer);
  }, [builds, session]);

  useEffect(() => {
    if (!session) return;
    const readyExecJobs = builds.filter(
      (b) =>
        b.jobId.startsWith('EXEC-') &&
        b.status === 'ready' &&
        !revealedExecJobsRef.current.has(b.jobId)
    );
    if (readyExecJobs.length === 0) return;
    for (const job of readyExecJobs) {
      revealedExecJobsRef.current.add(job.jobId);
      revealInExplorer(job.jobId);
    }
  }, [builds, session]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, view);
      if (selectedSchool?.id) {
        localStorage.setItem(SCHOOL_ID_KEY, selectedSchool.id);
      } else if (view !== 'school-detail') {
        localStorage.removeItem(SCHOOL_ID_KEY);
      }
    } catch {
      // ignore
    }
  }, [view, selectedSchool?.id]);

  useEffect(() => {
    if (view === 'school-detail' && !selectedSchool && selectedSchoolId && schools.length > 0) {
      const found = schools.find((s) => s.id === selectedSchoolId);
      if (found) {
        setSelectedSchool(found);
      } else {
        setView('schools');
      }
    }
  }, [view, selectedSchool, selectedSchoolId, schools]);

  const handleLogin = (newSession: AuthSession) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
    setSession(newSession);
    setView('schools');
    setErrorMsg(null);
  };

  const handleLogout = async () => {
    try {
      await authFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(VIEW_KEY);
    localStorage.removeItem(SCHOOL_ID_KEY);
    setSelectedSchoolId(null);
    setSelectedSchool(null);
    setSession(null);
  };

  const summary = useMemo(() => {
    if (!catalog) return { classes: 0, chapters: 0 };
    let classes = 0;
    let chapters = 0;
    for (const s of catalog.series) {
      const chosen = matrix[s.id] || [];
      classes += chosen.length;
      for (const g of chosen) {
        const gDef = s.grades.find((x) => x.grade === g);
        if (gDef) chapters += gDef.chapters.length;
      }
    }
    for (const modId of selectedElite) {
      const m = catalog.eliteModules.find((x) => x.id === modId);
      if (m) {
        classes += 1;
        chapters += m.chapters.length;
      }
    }
    return { classes, chapters };
  }, [catalog, matrix, selectedElite]);

  const executiveOptions = useMemo(
    () =>
      Array.from(
        new Set(schools.map((s) => (s.executiveName || '').trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [schools]
  );

  const cityOptions = useMemo(
    () =>
      Array.from(new Set(schools.map((s) => (s.city || '').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [schools]
  );

  const seriesOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of schools) {
      for (const sel of s.selections || []) {
        const match = catalog?.series.find((x) => x.id === sel.seriesId);
        set.add(match ? match.name : sel.seriesId.toUpperCase());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [schools, catalog]);

  const sharedSignatureSet = useMemo(
    () => new Set(sharedGroups.map((g) => g.signature)),
    [sharedGroups]
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    executiveFilter !== 'all' ||
    cityFilter !== 'all' ||
    seriesFilter !== 'all' ||
    orderTypeFilter !== 'all' ||
    examFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setExecutiveFilter('all');
    setCityFilter('all');
    setSeriesFilter('all');
    setOrderTypeFilter('all');
    setExamFilter('all');
  };

  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return schools.filter((s) => {
      if (q) {
        const matchText =
          s.schoolName.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q) ||
          (s.executiveName || '').toLowerCase().includes(q) ||
          s.orderedSummary.toLowerCase().includes(q);
        if (!matchText) return false;
      }
      if (executiveFilter !== 'all') {
        if (executiveFilter === '__none__') {
          if ((s.executiveName || '').trim()) return false;
        } else if ((s.executiveName || '').trim() !== executiveFilter) {
          return false;
        }
      }
      if (cityFilter !== 'all' && (s.city || '').trim() !== cityFilter) return false;
      if (seriesFilter !== 'all') {
        const hasSeries = (s.selections || []).some((sel) => {
          const match = catalog?.series.find((x) => x.id === sel.seriesId);
          return (match ? match.name : sel.seriesId.toUpperCase()) === seriesFilter;
        });
        if (!hasSeries) return false;
      }
      if (orderTypeFilter === 'shared' && !sharedSignatureSet.has(s.orderSignature)) return false;
      if (orderTypeFilter === 'unique' && sharedSignatureSet.has(s.orderSignature)) return false;
      if (examFilter === 'with' && (s.examAttachments?.length || 0) === 0) return false;
      if (examFilter === 'without' && (s.examAttachments?.length || 0) > 0) return false;
      return true;
    });
  }, [
    schools,
    searchQuery,
    executiveFilter,
    cityFilter,
    seriesFilter,
    orderTypeFilter,
    examFilter,
    catalog,
    sharedSignatureSet,
  ]);

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setBulkSuccess(null);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await authFetch('/api/orders/import-excel', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');

      if (data.mode === 'bulk') {
        await loadAll();
        setBulkSuccess(`Successfully imported ${data.count} schools from "${file.name}".`);
        setView('schools');
        return;
      }

      const sels = data.selections || [];
      const elites = data.eliteModuleIds || [];
      if (sels.length === 0 && elites.length === 0) {
        setErrorMsg(
          'No selections found in Excel. Use "Download Blank Excel" for single-school matrix or the 10-school bulk format.'
        );
        return;
      }

      const nextMatrix: Record<string, number[]> = {};
      for (const sel of sels) {
        nextMatrix[sel.seriesId] = sel.grades;
      }
      setMatrix(nextMatrix);
      setSelectedElite(elites);
      setBulkSuccess(`Loaded ${sels.length} series selections from "${file.name}".`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      e.target.value = '';
    }
  };

  const handleBulkExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setBulkSuccess(null);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await authFetch('/api/schools/import-bulk-excel', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bulk import failed');
      await loadAll();
      setBulkSuccess(`Successfully imported ${data.count} schools from "${file.name}".`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveSchool = async (andDownload: boolean) => {
    if (!schoolName.trim()) {
      setErrorMsg('Please enter the School Name.');
      return;
    }
    if (summary.classes === 0) {
      setErrorMsg('Please select at least one Series & Class in the Excel grid.');
      return;
    }
    setErrorMsg(null);
    setSavingSchool(true);
    try {
      const selections = Object.entries(matrix)
        .filter(([, grades]) => grades.length > 0)
        .map(([seriesId, grades]) => ({ seriesId, grades }));

      const res = await authFetch('/api/schools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolName: schoolName.trim(),
          city: city.trim(),
          executiveName: executiveName.trim(),
          maxSystems: Math.max(1, Number(maxSystems) || 30),
          platform: 'win7',
          installerType: 'portable',
          deliverables: selectedDeliverables,
          selections,
          eliteModuleIds: selectedElite,
        }),
      });
      const created: SchoolRecord = await res.json();
      if (!res.ok) throw new Error((created as unknown as { error: string }).error || 'Failed to save school');

      await loadAll();
      setSchoolName('');
      setCity('');
      setExecutiveName('');
      setMaxSystems(30);

      if (andDownload) {
        await triggerSchoolBuild(created.id, created.platform, created.installerType);
      } else {
        setSelectedSchool(created);
        setView('school-detail');
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSavingSchool(false);
    }
  };

  const requestSchoolDownload = (
    schoolId: string,
    targetPlatform: PlatformTarget = 'win7',
    targetInstaller: 'portable' | 'nsis' = 'portable'
  ) => {
    const sch = schools.find((s) => s.id === schoolId);
    setConfirmDownload({
      kind: 'school',
      schoolId,
      schoolName: sch?.schoolName || 'School',
      platform: targetPlatform,
      installerType: targetInstaller,
    });
  };

  const requestSharedDownload = (signature: string) => {
    const grp = sharedGroups.find((g) => g.signature === signature);
    setConfirmDownload({
      kind: 'shared',
      signature,
      summary: grp?.orderedSummary || signature,
      count: grp?.schools.length || 2,
    });
  };

  useEffect(() => {
    setSelectedSchoolIds([]);
  }, [executiveFilter]);

  const toggleSchoolSelection = (id: string) => {
    setSelectedSchoolIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllFilteredSchools = () => {
    setSelectedSchoolIds(filteredSchools.map((s) => s.id));
  };

  const clearSchoolSelection = () => {
    setSelectedSchoolIds([]);
  };

  const requestExecutiveDownload = (execName: string, count: number, schoolIds?: string[]) => {
    setConfirmDownload({
      kind: 'executive',
      executiveName: execName,
      count,
      schoolIds,
    });
  };

  const handleConfirmDownloadYes = async () => {
    if (!confirmDownload) return;
    const req = confirmDownload;
    setConfirmDownload(null);
    if (req.kind === 'school') {
      await triggerSchoolBuild(req.schoolId, req.platform, req.installerType);
    } else if (req.kind === 'shared') {
      await triggerSharedBuild(req.signature);
    } else {
      await triggerExecutiveBuild(req.executiveName, req.schoolIds);
    }
  };

  const revealInExplorer = async (jobId: string) => {
    try {
      const res = await authFetch(`/api/builds/${jobId}/reveal`, { method: 'POST' });
      if (!res.ok) {
        const d = await res.json();
        setErrorMsg(d.error || 'Could not open File Explorer.');
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const triggerSchoolBuild = async (
    schoolId: string,
    targetPlatform?: PlatformTarget,
    targetInstaller?: 'portable' | 'nsis'
  ) => {
    setErrorMsg(null);
    try {
      const res = await authFetch(`/api/schools/${schoolId}/build`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform: targetPlatform, installerType: targetInstaller }),
      });
      const job = await res.json();
      if (!res.ok) throw new Error(job.error || 'Failed to start build');
      setBuilds((prev) => [job, ...prev]);
      setView('builds');
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const triggerSharedBuild = async (signature: string) => {
    setErrorMsg(null);
    try {
      const res = await authFetch('/api/schools/shared-build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signature }),
      });
      const job = await res.json();
      if (!res.ok) throw new Error(job.error || 'Failed to start shared build');
      setBuilds((prev) => [job, ...prev]);
      setView('builds');
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const triggerExecutiveBuild = async (execName: string, schoolIds?: string[]) => {
    setErrorMsg(null);
    try {
      const res = await authFetch('/api/executives/bulk-download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          executiveName: execName,
          ...(schoolIds && schoolIds.length > 0 ? { schoolIds } : {}),
        }),
      });
      const job = await res.json();
      if (!res.ok) throw new Error(job.error || 'Failed to start executive bulk download');
      setBuilds((prev) => [job, ...prev]);
      setView('builds');
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const deleteSchool = async (id: string) => {
    try {
      await authFetch(`/api/schools/${id}`, { method: 'DELETE' });
      await loadAll();
      if (selectedSchool?.id === id) {
        setSelectedSchool(null);
        setView('schools');
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  if (!session) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900">
      {/* Persistent Light Theme Brand Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-5 text-slate-800 shadow-xs lg:flex">
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => setView('schools')}
            className="flex w-full flex-col items-start gap-1 border-b border-slate-100 px-1 pb-4 text-left transition hover:opacity-90"
          >
            <img
              src="/text_format_logo.png"
              alt="TechnoSchool — Education Redefined"
              className="h-8 w-auto object-contain"
            />
            <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Deployment Portal
            </div>
          </button>

          <nav className="space-y-1.5">
            <button
              type="button"
              onClick={() => setView('schools')}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                view === 'schools' || view === 'school-detail'
                  ? 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Building2 className="h-4 w-4" />
              <span>Schools ({schools.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setView('products')}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                view === 'products'
                  ? 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span>Products ({catalog?.series.length || 0})</span>
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setView('add-school')}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                  view === 'add-school'
                    ? 'bg-orange-50 text-[#D95F00] ring-1 ring-orange-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Plus className="h-4 w-4" />
                <span>Add School Order</span>
              </button>
            )}

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setView('admins')}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                  view === 'admins'
                    ? 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Users className="h-4 w-4" />
                <span>Manage Admins ({users.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setView('builds')}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                view === 'builds'
                  ? 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <PackageCheck className="h-4 w-4" />
              <span>Downloads ({builds.length})</span>
            </button>
          </nav>
        </div>

        {/* User Profile & Role Badge */}
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <div className="px-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900">
                {session.fullName}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">@{session.username}</span>
              <span
                className={`rounded-md px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                  isSuperAdmin
                    ? 'bg-orange-50 text-[#D95F00] ring-1 ring-orange-200'
                    : 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
                }`}
              >
                {isSuperAdmin ? 'Super Admin' : 'Admin'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between bg-white p-5 text-slate-800 shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <img
                  src="/text_format_logo.png"
                  alt="TechnoSchool"
                  className="h-7 w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setView('schools');
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                    view === 'schools' || view === 'school-detail'
                      ? 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  <span>Schools ({schools.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setView('products');
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                    view === 'products'
                      ? 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Products ({catalog?.series.length || 0})</span>
                </button>

                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setView('add-school');
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                      view === 'add-school'
                        ? 'bg-orange-50 text-[#D95F00] ring-1 ring-orange-200'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add School Order</span>
                  </button>
                )}

                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setView('admins');
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                      view === 'admins'
                        ? 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                    <span>Manage Admins ({users.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setView('builds');
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                    view === 'builds'
                      ? 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <PackageCheck className="h-4 w-4" />
                  <span>Downloads ({builds.length})</span>
                </button>
              </nav>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4">
              <div className="px-1">
                <div className="text-xs font-extrabold text-slate-900">{session.fullName}</div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">@{session.username}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                      isSuperAdmin
                        ? 'bg-orange-50 text-[#D95F00] ring-1 ring-orange-200'
                        : 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
                    }`}
                  >
                    {isSuperAdmin ? 'Super Admin' : 'Admin'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold text-slate-600"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Open Navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <img
              src="/text_format_logo.png"
              alt="TechnoSchool"
              className="h-6 w-auto object-contain sm:h-7 lg:hidden"
            />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold text-[#0A111F] sm:text-base">
                {view === 'schools' && 'Registered Schools'}
                {view === 'products' && 'ICT Products Library'}
                {view === 'school-detail' && (selectedSchool?.schoolName || 'School Details')}
                {view === 'add-school' && 'Create School Order'}
                {view === 'admins' && 'Admin Account Management'}
                {view === 'builds' && 'Generated .exe & Bundle Downloads'}
              </h1>
              <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
                {isSuperAdmin
                  ? 'Super Admin: Full access to Schools, Orders, Admin Accounts & .exe Builds'
                  : 'Admin: Attach Exam JSONs to Schools & Download Custom .exe Builds'}
              </p>
            </div>
          </div>

          <div className="relative flex items-center gap-2">
            {/* Header Download Icon + Popover */}
            <button
              type="button"
              onClick={() => setShowDownloadsMenu((v) => !v)}
              className="relative inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50"
              title="Downloads & File Explorer"
            >
              <Download className="h-4 w-4 text-[#009688]" />
              <span className="hidden sm:inline">Downloads</span>
              {builds.length > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF7A00] px-1 text-[10px] font-extrabold text-white">
                  {builds.length}
                </span>
              )}
            </button>

            {showDownloadsMenu && (
              <div className="absolute top-12 right-0 z-50 w-80 max-w-[90vw] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xl">
                <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-extrabold text-[#0A111F]">
                    Recent Downloads ({builds.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDownloadsMenu(false);
                      setView('builds');
                    }}
                    className="text-[11px] font-bold text-[#00796B] hover:underline"
                  >
                    View All
                  </button>
                </div>

                {builds.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    No downloads yet.
                  </p>
                ) : (
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {builds.slice(0, 6).map((b) => (
                      <div
                        key={b.jobId}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs"
                      >
                        <div className="truncate font-extrabold text-[#0A111F]">
                          {b.schoolName}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500">
                          {b.status === 'ready' ? b.exeFileName : `${b.progress}% • ${b.status}`}
                        </div>
                        {b.status === 'ready' && (
                          <div className="mt-2 flex gap-1.5">
                            <a
                              href={`/api/builds/${b.jobId}/download?token=${encodeURIComponent(
                                session.token
                              )}`}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#009688] px-2 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#00796B]"
                            >
                              <Download className="h-3 w-3" />
                              Save File
                            </a>
                            <button
                              type="button"
                              onClick={() => revealInExplorer(b.jobId)}
                              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                              title="Open in File Explorer"
                            >
                              <FolderOpen className="h-3 w-3 text-[#FF7A00]" />
                              Explorer
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-extrabold text-[#00796B] ring-1 ring-teal-200 sm:px-3 sm:text-[11px]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isSuperAdmin ? 'Super Admin' : 'Admin'}</span>
            </span>
          </div>
        </header>

        <main className="flex-1 space-y-5 p-3.5 sm:p-6">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {bulkSuccess && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
              <Check className="h-4 w-4 shrink-0" />
              <span>{bulkSuccess}</span>
            </div>
          )}

          {/* VIEW 1: SCHOOL LIST */}
          {view === 'schools' && (
            <div className="space-y-5">
              {sharedGroups.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#0A111F] uppercase">
                    <FolderArchive className="h-4 w-4 text-[#FF7A00]" />
                    Same Series &amp; Class Orders — Export 1 Shared .exe Bundle
                  </h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    {sharedGroups.map((grp) => (
                      <div
                        key={grp.signature}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50 p-4 shadow-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-[#FF7A00] px-2 py-0.5 text-[10px] font-extrabold text-white">
                              {grp.schools.length} SCHOOLS MATCH
                            </span>
                            <span className="font-mono text-xs font-bold text-slate-500">
                              #{grp.signature}
                            </span>
                          </div>
                          <p className="text-sm font-extrabold text-[#0A111F]">
                            {grp.orderedSummary}
                          </p>
                          <p className="text-xs text-slate-600">
                            Schools:{' '}
                            <strong>{grp.schools.map((s) => s.schoolName).join(', ')}</strong>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => requestSharedDownload(grp.signature)}
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#D95F00] px-4 py-2.5 text-xs font-extrabold text-white shadow transition hover:brightness-110"
                        >
                          <FolderArchive className="h-4 w-4" />
                          Download 1 Shared .exe (.zip)
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="space-y-3 border-b border-slate-200 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative w-full max-w-sm">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search school, executive, city, or series..."
                        className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs font-semibold focus:border-[#009688] focus:outline-none"
                      />
                    </div>

                    {isSuperAdmin && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => bulkFileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-extrabold text-[#0A111F] shadow-xs transition hover:bg-slate-50"
                        >
                          <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                          Bulk Upload Excel (.xlsx)
                        </button>
                        <input
                          ref={bulkFileInputRef}
                          type="file"
                          accept=".xlsx,.xls,.csv"
                          onChange={handleBulkExcelUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => setView('add-school')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#009688] to-[#00796B] px-4 py-2 text-xs font-extrabold text-white shadow transition hover:brightness-110"
                        >
                          <Plus className="h-4 w-4" />
                          Add New School
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Multi-Filter Bar (Executive, City, Series, Order Type, Exam JSON) */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={executiveFilter}
                      onChange={(e) => setExecutiveFilter(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 focus:border-[#009688] focus:bg-white focus:outline-none"
                    >
                      <option value="all">All Executives</option>
                      {executiveOptions.map((ex) => (
                        <option key={ex} value={ex}>
                          Executive: {ex}
                        </option>
                      ))}
                      <option value="__none__">Unassigned Executive</option>
                    </select>

                    <select
                      value={cityFilter}
                      onChange={(e) => setCityFilter(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 focus:border-[#009688] focus:bg-white focus:outline-none"
                    >
                      <option value="all">All Cities</option>
                      {cityOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <select
                      value={seriesFilter}
                      onChange={(e) => setSeriesFilter(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 focus:border-[#009688] focus:bg-white focus:outline-none"
                    >
                      <option value="all">All Series</option>
                      {seriesOptions.map((ser) => (
                        <option key={ser} value={ser}>
                          {ser}
                        </option>
                      ))}
                    </select>

                    <select
                      value={orderTypeFilter}
                      onChange={(e) =>
                        setOrderTypeFilter(e.target.value as 'all' | 'shared' | 'unique')
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 focus:border-[#009688] focus:bg-white focus:outline-none"
                    >
                      <option value="all">All Order Types</option>
                      <option value="shared">Shared 1-EXE Groups</option>
                      <option value="unique">Unique Orders</option>
                    </select>

                    <select
                      value={examFilter}
                      onChange={(e) => setExamFilter(e.target.value as 'all' | 'with' | 'without')}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 focus:border-[#009688] focus:bg-white focus:outline-none"
                    >
                      <option value="all">Exam JSON: All</option>
                      <option value="with">With Exam JSON</option>
                      <option value="without">Without Exam JSON</option>
                    </select>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-100"
                      >
                        <X className="h-3 w-3" />
                        Clear Filters
                      </button>
                    )}

                    {executiveFilter !== 'all' &&
                      executiveFilter !== '__none__' &&
                      filteredSchools.length > 0 && (() => {
                        const visibleSelected = filteredSchools.filter((s) =>
                          selectedSchoolIds.includes(s.id)
                        );
                        const hasSelection = visibleSelected.length > 0;
                        const targetCount = hasSelection
                          ? visibleSelected.length
                          : filteredSchools.length;
                        return (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={
                                visibleSelected.length === filteredSchools.length
                                  ? clearSchoolSelection
                                  : selectAllFilteredSchools
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                            >
                              {visibleSelected.length === filteredSchools.length
                                ? 'Clear Selection'
                                : `Select All (${filteredSchools.length})`}
                            </button>
                            {hasSelection && (
                              <button
                                type="button"
                                onClick={clearSchoolSelection}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-500 transition hover:bg-slate-100"
                              >
                                Clear ({visibleSelected.length})
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                requestExecutiveDownload(
                                  executiveFilter,
                                  targetCount,
                                  hasSelection ? visibleSelected.map((s) => s.id) : undefined
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#D95F00] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:brightness-110"
                            >
                              <FolderArchive className="h-3.5 w-3.5" />
                              {hasSelection
                                ? `Download Selected — ${executiveFilter} (${targetCount} ${
                                    targetCount === 1 ? 'School' : 'Schools'
                                  })`
                                : `Download All — ${executiveFilter} (${targetCount} ${
                                    targetCount === 1 ? 'School' : 'Schools'
                                  })`}
                            </button>
                          </div>
                        );
                      })()}

                    <span className="ml-auto text-[11px] font-bold text-slate-400">
                      Showing {filteredSchools.length} of {schools.length}
                    </span>
                  </div>
                </div>

                {filteredSchools.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No matching schools found.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredSchools.map((sch) => {
                      const isShared = sharedGroups.some(
                        (g) => g.signature === sch.orderSignature
                      );
                      return (
                        <div
                          key={sch.id}
                          onClick={() => {
                            setSelectedSchool(sch);
                            setView('school-detail');
                          }}
                          className={`flex cursor-pointer flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:bg-slate-50 ${
                            selectedSchoolIds.includes(sch.id) ? 'bg-orange-50/60' : ''
                          }`}
                        >
                          {executiveFilter !== 'all' && executiveFilter !== '__none__' && (
                            <label
                              onClick={(e) => e.stopPropagation()}
                              className="flex shrink-0 cursor-pointer items-center"
                              title="Select school for bulk download"
                            >
                              <input
                                type="checkbox"
                                checked={selectedSchoolIds.includes(sch.id)}
                                onChange={() => toggleSchoolSelection(sch.id)}
                                className="h-4 w-4 rounded border-slate-300 text-[#FF7A00] focus:ring-[#FF7A00]"
                              />
                            </label>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-slate-400">
                                {sch.id}
                              </span>
                              <h3 className="text-base font-extrabold text-[#0A111F]">
                                {sch.schoolName}
                              </h3>
                              {sch.city && (
                                <span className="text-xs font-semibold text-slate-500">
                                  • {sch.city}
                                </span>
                              )}
                              {sch.executiveName && (
                                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold text-indigo-700 ring-1 ring-indigo-200">
                                  Exec: {sch.executiveName}
                                </span>
                              )}
                              {isShared && (
                                <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-extrabold text-[#D95F00]">
                                  Shared #{sch.orderSignature}
                                </span>
                              )}
                              {(sch.examAttachments?.length || 0) > 0 && (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                                  {sch.examAttachments!.length} Exam JSON
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-bold text-[#00796B]">
                              Ordered: {sch.orderedSummary}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {sch.totalClasses} Classes • {sch.totalChapters} Chapters •
                              Supports: Windows 7+ &amp; Android
                            </p>
                          </div>

                          <div
                            className="flex w-full flex-wrap items-center gap-2 sm:w-auto"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSchool(sch);
                                setView('school-detail');
                              }}
                              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#0A111F] hover:bg-slate-100 sm:flex-none"
                            >
                              Attach Exam JSON
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestSchoolDownload(sch.id, sch.platform, sch.installerType)
                              }
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#009688] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#00796B] sm:flex-none"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download .exe
                            </button>
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => deleteSchool(sch.id)}
                                className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                title="Delete School"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* VIEW 2: SCHOOL DETAIL (EXAM JSON UPLOAD + DOWNLOAD) */}
          {view === 'school-detail' && selectedSchool && catalog && (
            <SchoolDetailView
              school={selectedSchool}
              catalog={catalog}
              authFetch={authFetch}
              onBack={() => setView('schools')}
              onTriggerBuild={requestSchoolDownload}
              onSchoolUpdated={(updated) => {
                setSelectedSchool(updated);
                setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
              }}
            />
          )}

          {/* VIEW 3: SUPER ADMIN ADD SCHOOL ORDER (Guided Series -> Multiple Classes) */}
          {view === 'add-school' && isSuperAdmin && catalog && (
            <CreateSchoolOrderView
              catalog={catalog}
              token={session.token}
              schoolName={schoolName}
              city={city}
              executiveName={executiveName}
              maxSystems={maxSystems}
              selectedDeliverables={selectedDeliverables}
              matrix={matrix}
              selectedElite={selectedElite}
              savingSchool={savingSchool}
              onSchoolNameChange={setSchoolName}
              onCityChange={setCity}
              onExecutiveNameChange={setExecutiveName}
              onMaxSystemsChange={setMaxSystems}
              onToggleDeliverable={(id) =>
                setSelectedDeliverables((p) =>
                  p.includes(id) ? p.filter((x) => x !== id) : [...p, id]
                )
              }
              onMatrixChange={setMatrix}
              onEliteChange={setSelectedElite}
              onExcelUpload={handleExcelUpload}
              onSaveSchool={handleSaveSchool}
            />
          )}

          {/* VIEW 2: ICT PRODUCTS LIBRARY */}
          {view === 'products' && <ProductsBrowserView catalog={catalog} />}

          {/* VIEW 4: SUPER ADMIN MANAGE ADMINS */}
          {view === 'admins' && isSuperAdmin && (
            <AdminManagementView
              users={users}
              currentUserId={session.userId}
              authFetch={authFetch}
              onRefresh={loadAll}
            />
          )}

          {/* VIEW 5: DOWNLOADS & BUILDS */}
          {view === 'builds' && (
            <div className="space-y-3">
              {builds.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  No builds generated yet. Open any school and click <strong>Download .exe</strong>.
                </div>
              ) : (
                builds.map((job) => (
                  <div
                    key={job.jobId}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-600">
                          {job.jobId}
                        </span>
                        <h3 className="text-base font-extrabold text-[#0A111F]">
                          {job.schoolName}
                        </h3>
                        <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-[#00796B]">
                          {job.platform.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-600">
                        Ordered: {job.orderedSummary} ({job.totalClasses} classes,{' '}
                        {job.totalChapters} chapters)
                      </p>
                      <p className="text-xs text-slate-500">{job.message}</p>
                      {job.status === 'ready' && (
                        <p className="font-mono text-[11px] font-semibold text-slate-500">
                          Saved in: <span className="text-[#0A111F]">D:\TechnoSchool-Builds\{job.jobId}\release\</span>
                        </p>
                      )}
                      {job.error && (
                        <p className="text-xs font-semibold text-red-600">{job.error}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {(job.status === 'queued' ||
                        job.status === 'staging' ||
                        job.status === 'packaging') && (
                        <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>{job.progress}%</span>
                        </div>
                      )}

                      {job.status === 'ready' && (
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={`/api/builds/${job.jobId}/download?token=${encodeURIComponent(
                              session.token
                            )}`}
                            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#009688] to-[#00796B] px-4 py-2.5 text-xs font-extrabold text-white shadow transition hover:brightness-110"
                          >
                            <Download className="h-4 w-4" />
                            Download {job.exeFileName} (
                            {job.exeSizeBytes
                              ? `${(job.exeSizeBytes / (1024 * 1024)).toFixed(1)} MB`
                              : 'Ready'}
                            )
                          </a>
                          <button
                            type="button"
                            onClick={() => revealInExplorer(job.jobId)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-extrabold text-[#0A111F] shadow-xs transition hover:bg-slate-50"
                          >
                            <FolderOpen className="h-4 w-4 text-[#FF7A00]" />
                            Open in File Explorer
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 py-1.5 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setView('schools')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-bold ${
            view === 'schools' || view === 'school-detail' ? 'text-[#00796B]' : 'text-slate-500'
          }`}
        >
          <Building2 className="h-4 w-4" />
          <span>Schools</span>
        </button>

        <button
          type="button"
          onClick={() => setView('products')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-bold ${
            view === 'products' ? 'text-[#00796B]' : 'text-slate-500'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Products</span>
        </button>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setView('add-school')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-bold ${
              view === 'add-school' ? 'text-[#D95F00]' : 'text-slate-500'
            }`}
          >
            <Plus className="h-4 w-4" />
            <span>Add Order</span>
          </button>
        )}

        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setView('admins')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-bold ${
              view === 'admins' ? 'text-[#00796B]' : 'text-slate-500'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Admins</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setView('builds')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-bold ${
            view === 'builds' ? 'text-[#00796B]' : 'text-slate-500'
          }`}
        >
          <PackageCheck className="h-4 w-4" />
          <span>Downloads</span>
        </button>
      </nav>

      {/* Yes / No Download Confirmation Modal */}
      {confirmDownload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-[#00796B]">
                <Download className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#0A111F]">
                  Confirm Offline Package Download
                </h3>
                <p className="text-xs text-slate-500">
                  Do you want to generate &amp; download this package?
                </p>
              </div>
            </div>

            <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
              {confirmDownload.kind === 'school' ? (
                <>
                  <div>
                    <strong>School:</strong> {confirmDownload.schoolName}
                  </div>
                  <div className="mt-1">
                    <strong>Target:</strong> {confirmDownload.platform.toUpperCase()} (
                    {confirmDownload.installerType})
                  </div>
                </>
              ) : confirmDownload.kind === 'shared' ? (
                <>
                  <div>
                    <strong>Shared Bundle:</strong> {confirmDownload.count} Schools
                  </div>
                  <div className="mt-1">
                    <strong>Order:</strong> {confirmDownload.summary}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <strong>Executive Bulk Zip:</strong> {confirmDownload.executiveName}
                  </div>
                  <div className="mt-1">
                    <strong>Schools Included:</strong> {confirmDownload.count} school folder(s)
                    inside <code>{confirmDownload.executiveName}.zip</code>
                  </div>
                  <div className="mt-1 text-emerald-700">
                    Windows File Explorer will open automatically when ready.
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDownload(null)}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
              >
                No
              </button>
              <button
                type="button"
                onClick={handleConfirmDownloadYes}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#009688] to-[#00796B] px-5 py-2.5 text-xs font-extrabold text-white shadow transition hover:brightness-110"
              >
                <Check className="h-4 w-4" />
                Yes, Download
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
