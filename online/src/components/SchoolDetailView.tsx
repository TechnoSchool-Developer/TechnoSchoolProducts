import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  KeyRound,
  Layers,
  Loader2,
  Monitor,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { CatalogData, PlatformTarget, SchoolRecord } from '../types';

interface SchoolDetailViewProps {
  school: SchoolRecord;
  catalog: CatalogData;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onBack: () => void;
  onTriggerBuild: (
    schoolId: string,
    platform: PlatformTarget,
    installerType: 'portable' | 'nsis'
  ) => void;
  onSchoolUpdated: (updated: SchoolRecord) => void;
}

export const SchoolDetailView: React.FC<SchoolDetailViewProps> = ({
  school,
  catalog,
  authFetch,
  onBack,
  onTriggerBuild,
  onSchoolUpdated,
}) => {
  const firstSel = school.selections[0];
  const [seriesId, setSeriesId] = useState(firstSel?.seriesId || '');
  const [grade, setGrade] = useState<number>(firstSel?.grades[0] || 1);
  const [selectedChapters, setSelectedChapters] = useState<number[]>([1]);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  // Offline Seat Licensing State
  const [machineIdInput, setMachineIdInput] = useState('');
  const [pcLabelInput, setPcLabelInput] = useState('');
  const [maxSysInput, setMaxSysInput] = useState<number>(school.maxSystems || 30);
  const [licLoading, setLicLoading] = useState(false);
  const [licError, setLicError] = useState<string | null>(null);
  const [licSuccess, setLicSuccess] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const devices = school.activatedDevices || [];
  const activeDevices = devices.filter((d) => !d.revoked);
  const maxSystems = school.maxSystems || 30;
  const remainingSeats = Math.max(0, maxSystems - activeDevices.length);

  const handleIssueKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setLicError(null);
    setLicSuccess(null);
    setLicLoading(true);
    try {
      const res = await authFetch(`/api/schools/${school.id}/licenses/issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machineId: machineIdInput.trim(),
          label: pcLabelInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to issue license key.');
      onSchoolUpdated(data.school);
      setMachineIdInput('');
      setPcLabelInput('');
      setLicSuccess(
        data.reused
          ? `Returned existing key for ${data.device.machineId}.`
          : `Activation key generated for ${data.device.machineId}!`
      );
    } catch (err) {
      setLicError((err as Error).message);
    } finally {
      setLicLoading(false);
    }
  };

  const handleRevokeDevice = async (deviceId: string) => {
    setLicError(null);
    try {
      const res = await authFetch(`/api/schools/${school.id}/licenses/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to revoke device.');
      onSchoolUpdated(data);
    } catch (err) {
      setLicError((err as Error).message);
    }
  };

  const handleUpdateLimit = async () => {
    setLicError(null);
    setLicSuccess(null);
    try {
      const res = await authFetch(`/api/schools/${school.id}/license-limit`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxSystems: Math.max(1, Number(maxSysInput) || 30) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update seat limit.');
      onSchoolUpdated(data);
      setLicSuccess(`License limit updated to ${data.maxSystems} systems.`);
    } catch (err) {
      setLicError((err as Error).message);
    }
  };

  const copyKey = async (id: string, key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  const selectedSeriesDef = useMemo(
    () => catalog.series.find((s) => s.id === seriesId) || null,
    [catalog, seriesId]
  );

  const availableGrades = useMemo(() => {
    const sel = school.selections.find((s) => s.seriesId === seriesId);
    return sel ? [...sel.grades].sort((a, b) => a - b) : [];
  }, [school, seriesId]);

  const selectedGradeDef = useMemo(
    () => selectedSeriesDef?.grades.find((g) => g.grade === grade) || null,
    [selectedSeriesDef, grade]
  );

  const chapterList = selectedGradeDef?.chapters || ['Chapter 1'];

  const toggleChapter = (chNum: number) => {
    setSelectedChapters((prev) =>
      prev.includes(chNum)
        ? prev.filter((x) => x !== chNum)
        : [...prev, chNum].sort((a, b) => a - b)
    );
  };

  const handleJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (selectedChapters.length === 0) {
      setUploadErr('Please select at least one chapter first.');
      e.target.value = '';
      return;
    }
    setUploadErr(null);
    setUploadMsg(null);
    setUploading(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.QUESTION_DETAILS)) {
        throw new Error('Invalid Exam JSON: missing QUESTION_DETAILS array.');
      }
      const res = await authFetch(`/api/schools/${school.id}/exam-json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seriesId,
          grade,
          chapterNumbers: selectedChapters,
          examJson: parsed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to attach Exam JSON.');
      onSchoolUpdated(data);
      setUploadMsg(
        `Attached "${parsed.EXAM_TITLE || file.name}" to ${selectedSeriesDef?.name} Class ${grade} (Ch ${selectedChapters.join(', ')}).`
      );
    } catch (err) {
      setUploadErr((err as Error).message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const removeAttachment = async (attId: string) => {
    try {
      const res = await authFetch(`/api/schools/${school.id}/exam-json/${attId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        onSchoolUpdated(await res.json());
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to School List
      </button>

      {/* School Overview & Download Actions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <span className="font-mono text-xs font-bold text-slate-400">
              {school.id} • Signature #{school.orderSignature}
            </span>
            <h2 className="mt-1 text-2xl font-extrabold text-[#0A111F]">
              {school.schoolName}
            </h2>
            <p className="text-xs font-semibold text-slate-500">
              {school.city || 'No city specified'} • {school.totalClasses} Classes •{' '}
              {school.totalChapters} Chapters
            </p>
            <div className="mt-2.5 inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
              <span>Offline App Login:</span>
              <code className="text-[#00796B]">{school.offlineUsername || 'school'}</code>
              <span>/</span>
              <code className="text-[#D95F00]">{school.offlinePassword || '1234'}</code>
            </div>
          </div>

          <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <button
              type="button"
              onClick={() => onTriggerBuild(school.id, 'win7', 'portable')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#009688] to-[#00796B] px-4 py-2.5 text-xs font-extrabold text-white shadow transition hover:brightness-110"
            >
              <Monitor className="h-4 w-4" />
              Download Windows 7+ .exe
            </button>
            <button
              type="button"
              onClick={() => onTriggerBuild(school.id, 'win10', 'nsis')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0A111F] px-4 py-2.5 text-xs font-extrabold text-white shadow transition hover:bg-[#162238]"
            >
              <Download className="h-4 w-4" />
              Download Setup Installer (.exe)
            </button>
            <button
              type="button"
              onClick={() => onTriggerBuild(school.id, 'android', 'portable')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#D95F00] px-4 py-2.5 text-xs font-extrabold text-white shadow transition hover:brightness-110"
            >
              <Smartphone className="h-4 w-4" />
              Android Offline (.zip)
            </button>
          </div>
        </div>

        {/* Ordered Series & Classes */}
        <div className="mt-5 space-y-3">
          <h3 className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#0A111F] uppercase">
            <Layers className="h-4 w-4 text-[#009688]" />
            Ordered Series &amp; Classes
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {school.selections.map((sel) => {
              const sDef = catalog.series.find((s) => s.id === sel.seriesId);
              if (!sDef) return null;
              return (
                <div
                  key={sel.seriesId}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-4"
                >
                  <div className="text-sm font-extrabold text-[#0A111F]">{sDef.name}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {sel.grades
                      .slice()
                      .sort((a, b) => a - b)
                      .map((g) => (
                        <span
                          key={g}
                          className="rounded-lg bg-teal-100 px-2.5 py-1 text-xs font-bold text-[#00796B]"
                        >
                          {sDef.gradeType === 'level' ? `Level ${g}` : `Class ${g}`}
                        </span>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Attach Exam JSON for this School (Admin & Super Admin) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-[#D95F00]">
              <FileJson className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#0A111F]">
                Attach Practice Exam JSON for School
              </h3>
              <p className="text-xs text-slate-500">
                Upload a TechnoSchool Exam JSON file to bundle it inside this school&apos;s offline .exe
              </p>
            </div>
          </div>
        </div>

        {uploadErr && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{uploadErr}</span>
          </div>
        )}
        {uploadMsg && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{uploadMsg}</span>
          </div>
        )}

        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Series
              </label>
              <select
                value={seriesId}
                onChange={(e) => {
                  const nextS = e.target.value;
                  setSeriesId(nextS);
                  const sel = school.selections.find((x) => x.seriesId === nextS);
                  if (sel && sel.grades.length > 0) setGrade(sel.grades[0]);
                  setSelectedChapters([1]);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
              >
                {school.selections.map((s) => {
                  const def = catalog.series.find((x) => x.id === s.seriesId);
                  return (
                    <option key={s.seriesId} value={s.seriesId}>
                      {def?.name || s.seriesId}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Class / Level
              </label>
              <select
                value={grade}
                onChange={(e) => {
                  setGrade(Number(e.target.value));
                  setSelectedChapters([1]);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
              >
                {availableGrades.map((g) => (
                  <option key={g} value={g}>
                    {selectedSeriesDef?.gradeType === 'level' ? `Level ${g}` : `Class ${g}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                disabled={uploading || !seriesId || selectedChapters.length === 0}
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#009688] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#00796B] disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>
                  {uploading
                    ? 'Caching Images...'
                    : `Upload Exam .json (${selectedChapters.length} Ch)`}
                </span>
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleJsonFile}
                className="hidden"
              />
            </div>
          </div>

          {/* Multi-Chapter Checkbox Grid */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-slate-600 uppercase">
                Select Chapters to Apply This Exam JSON ({selectedChapters.length} selected)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {chapterList.length >= 4 && (
                  <button
                    type="button"
                    onClick={() => setSelectedChapters([1, 2, 3, 4])}
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#00796B] ring-1 ring-teal-200 hover:bg-teal-50"
                  >
                    Ch 1–4
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedChapters(chapterList.map((_, i) => i + 1))}
                  className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                >
                  Select All ({chapterList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedChapters([])}
                  className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-red-600 ring-1 ring-slate-200 hover:bg-red-50"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {chapterList.map((chTitle, idx) => {
                const chNum = idx + 1;
                const checked = selectedChapters.includes(chNum);
                return (
                  <button
                    key={chNum}
                    type="button"
                    onClick={() => toggleChapter(chNum)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                      checked
                        ? 'border-[#009688] bg-teal-50/80 font-bold text-[#0A111F] ring-1 ring-[#009688]/30'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {}}
                      className="h-3.5 w-3.5 accent-[#009688]"
                    />
                    <span className="truncate">
                      Ch {chNum}: {chTitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Attached Exam JSONs List */}
        {(school.examAttachments || []).length > 0 && (
          <div className="mt-4 space-y-2">
            <h4 className="text-xs font-extrabold text-slate-600 uppercase">
              Attached Exam JSON Files ({school.examAttachments!.length})
            </h4>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {school.examAttachments!.map((att) => {
                const chDisplay =
                  att.chapterNumbers && att.chapterNumbers.length > 0
                    ? att.chapterNumbers.join(', ')
                    : String(att.chapterNumber || '');
                return (
                  <div
                    key={att.id}
                    className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/40 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-extrabold text-[#0A111F]">
                        {att.examTitle}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {att.seriesId.toUpperCase()} • Class {att.grade} • Ch {chDisplay} (
                        {att.questionCount} Qs, {att.totalMarks} Marks)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      className="ml-2 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Remove Exam JSON"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Offline System Seat Licenses (Strict Machine-ID Lock) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#112236] to-[#1E3A5F] text-white">
              <KeyRound className="h-5 w-5 text-[#FF7A00]" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#0A111F]">
                Offline System Licenses ({activeDevices.length} / {maxSystems} Used)
              </h3>
              <p className="text-xs text-slate-500">
                Share the Activation Code below — each PC uses 1 seat automatically. PC #{maxSystems + 1} is blocked.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {school.activationCode && (
              <button
                type="button"
                onClick={() => copyKey('school-code', school.activationCode!)}
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 font-mono text-xs font-extrabold text-indigo-700 ring-1 ring-indigo-200 transition hover:bg-indigo-100"
                title="Copy School Activation Code"
              >
                <span>Code: {school.activationCode}</span>
                {copiedId === 'school-code' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            <span
              className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                remainingSeats === 0
                  ? 'bg-red-100 text-red-700'
                  : 'bg-teal-50 text-[#00796B] ring-1 ring-teal-200'
              }`}
            >
              {remainingSeats} seats left
            </span>
            <input
              type="number"
              min={1}
              value={maxSysInput}
              onChange={(e) => setMaxSysInput(Number(e.target.value))}
              className="w-20 rounded-xl border border-slate-300 px-2.5 py-1.5 text-center text-xs font-bold focus:border-[#009688] focus:outline-none"
              title="Max allowed systems"
            />
            <button
              type="button"
              onClick={handleUpdateLimit}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Set Limit
            </button>
          </div>
        </div>

        {licError && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{licError}</span>
          </div>
        )}
        {licSuccess && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{licSuccess}</span>
          </div>
        )}

        <form onSubmit={handleIssueKey} className="mb-5 grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            value={machineIdInput}
            onChange={(e) => setMachineIdInput(e.target.value)}
            placeholder="Paste Machine ID (e.g., TS-9F4A-2C81-77B0)"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs font-bold uppercase focus:border-[#009688] focus:outline-none sm:col-span-6"
            required
          />
          <input
            type="text"
            value={pcLabelInput}
            onChange={(e) => setPcLabelInput(e.target.value)}
            placeholder="PC Label (e.g., Lab PC 1)"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold focus:border-[#009688] focus:outline-none sm:col-span-3"
          />
          <button
            type="submit"
            disabled={licLoading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#D95F00] px-4 py-2.5 text-xs font-extrabold text-white shadow transition hover:brightness-110 disabled:opacity-60 sm:col-span-3"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{licLoading ? 'Generating...' : 'Generate Key'}</span>
          </button>
        </form>

        {devices.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-semibold text-slate-500">
            No PCs activated yet. When a school opens the `.exe`, it displays its Machine ID — paste it above to issue an offline Activation Key.
          </div>
        ) : (
          <div className="space-y-2">
            {devices.map((d) => (
              <div
                key={d.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                  d.revoked
                    ? 'border-slate-200 bg-slate-50 opacity-60'
                    : 'border-teal-200/80 bg-teal-50/30'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-[#112236]">
                      {d.label || 'School PC'}
                    </span>
                    <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#00796B] ring-1 ring-teal-200">
                      {d.machineId}
                    </code>
                    {d.revoked && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                        Revoked
                      </span>
                    )}
                  </div>
                  <div className="truncate font-mono text-[10px] text-slate-500">
                    Key: {d.key}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!d.revoked && (
                    <button
                      type="button"
                      onClick={() => copyKey(d.id, d.key)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedId === d.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Key
                        </>
                      )}
                    </button>
                  )}
                  {!d.revoked && (
                    <button
                      type="button"
                      onClick={() => handleRevokeDevice(d.id)}
                      className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-50"
                      title="Revoke seat to reuse on a replacement PC"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
