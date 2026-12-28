import React, { useEffect, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { ClassHomeScreen } from './components/ClassHomeScreen';
import { ChapterSelectScreen } from './components/ChapterSelectScreen';
import { ModeSelectScreen } from './components/ModeSelectScreen';
import { PptViewer } from './components/PptViewer';
import { VideoPlayer } from './components/VideoPlayer';
import { ExamRunner } from './components/ExamRunner';
import { TemplateViewer } from './components/TemplateViewer';
import { SchoolLoginScreen } from './components/SchoolLoginScreen';
import { ClassSubsetScreen } from './components/ClassSubsetScreen';
import regularRevisedManifest from './data/regularRevisedManifest.json';
import { AppMode, ChapterItem, ClassItem, LicenseStatus, SchoolConfig } from './types/curriculum';

declare global {
  interface Window {
    technoAPI?: {
      getCurriculum: () => Promise<ClassItem[] | null>;
      getSchoolConfig?: () => Promise<SchoolConfig | null>;
      getLicenseStatus?: () => Promise<LicenseStatus>;
      activateLicenseKey?: (
        key: string
      ) => Promise<{ ok: boolean; activated?: boolean; error?: string; machineId?: string }>;
      launchAsset: (
        relativePath: string
      ) => Promise<{ ok: boolean; mode?: string; error?: string }>;
      stopActiveAsset: () => Promise<{ ok: boolean }>;
    };
  }
}

export const App: React.FC = () => {
  const [curriculum, setCurriculum] = useState<ClassItem[]>(
    regularRevisedManifest as ClassItem[]
  );
  const [schoolConfig, setSchoolConfig] = useState<SchoolConfig | null>(null);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return localStorage.getItem('techno_school_authenticated') === 'true';
    } catch {
      return false;
    }
  });
  const [activeClassIds, setActiveClassIds] = useState<string[] | null>(() => {
    try {
      const raw = localStorage.getItem('techno_active_classes_saved');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [selectedClass, setSelectedClass] = useState<ClassItem | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<ChapterItem | null>(null);
  const [mode, setMode] = useState<AppMode | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Load local offline content manifest & school config from Electron if available
  useEffect(() => {
    if (window.technoAPI?.getCurriculum) {
      window.technoAPI
        .getCurriculum()
        .then((localData) => {
          if (localData && localData.length > 0) {
            setCurriculum(localData);
          }
        })
        .catch(() => {});
    }
    if (window.technoAPI?.getSchoolConfig) {
      window.technoAPI
        .getSchoolConfig()
        .then((cfg) => {
          if (cfg) setSchoolConfig(cfg);
        })
        .catch(() => {});
    }
    if (window.technoAPI?.getLicenseStatus) {
      window.technoAPI
        .getLicenseStatus()
        .then((st) => {
          if (st) setLicenseStatus(st);
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const goHome = () => {
    setSelectedClass(null);
    setSelectedChapter(null);
    setMode(null);
  };

  const goClass = () => {
    setSelectedChapter(null);
    setMode(null);
  };

  const goChapter = () => {
    setMode(null);
  };

  const visibleCurriculum = activeClassIds
    ? curriculum.filter((c) => activeClassIds.includes(c.id))
    : curriculum;

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    try {
      localStorage.setItem('techno_school_authenticated', 'true');
    } catch {
      // ignore
    }
  };

  const handleConfirmClasses = (ids: string[]) => {
    setActiveClassIds(ids);
    try {
      localStorage.setItem('techno_active_classes_saved', JSON.stringify(ids));
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setActiveClassIds(null);
    setSelectedClass(null);
    setSelectedChapter(null);
    setMode(null);
    try {
      localStorage.removeItem('techno_school_authenticated');
      localStorage.removeItem('techno_active_classes_saved');
    } catch {
      // ignore
    }
  };

  const licenseBlocked = Boolean(licenseStatus && licenseStatus.required && !licenseStatus.activated);

  if (!isAuthenticated || licenseBlocked) {
    return (
      <SchoolLoginScreen
        schoolConfig={schoolConfig}
        initialLicenseStatus={licenseStatus}
        onLicenseUpdated={(st) => setLicenseStatus(st)}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  if (!activeClassIds) {
    let savedIds: string[] | null = null;
    try {
      const key = `techno_active_classes_${schoolConfig?.orderId || 'default'}`;
      const raw = localStorage.getItem(key);
      if (raw) savedIds = JSON.parse(raw);
    } catch {
      savedIds = null;
    }

    return (
      <ClassSubsetScreen
        curriculum={curriculum}
        schoolConfig={schoolConfig}
        initialSelectedIds={savedIds}
        onConfirm={handleConfirmClasses}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="bg-tech-grid flex min-h-screen flex-col text-slate-900">
      <AppHeader
        schoolConfig={schoolConfig}
        licenseStatus={licenseStatus}
        selectedClass={selectedClass}
        selectedChapter={selectedChapter}
        mode={mode}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onGoHome={goHome}
        onGoClass={goClass}
        onGoChapter={goChapter}
        onChangeClasses={() => {
          setSelectedClass(null);
          setSelectedChapter(null);
          setMode(null);
          setActiveClassIds(null);
        }}
        onLogout={handleLogout}
      />

      <main className="min-h-0 flex-1">
        {/* Screen 1: Select Class (Filtered to chosen classes) */}
        {!selectedClass && (
          <ClassHomeScreen
            curriculum={visibleCurriculum}
            schoolConfig={schoolConfig}
            onSelectClass={(cls) => setSelectedClass(cls)}
          />
        )}

        {/* Screen 2: Select Chapter */}
        {selectedClass && !selectedChapter && (
          <ChapterSelectScreen
            selectedClass={selectedClass}
            onSelectChapter={(ch, initialMode) => {
              setSelectedChapter(ch);
              if (initialMode) {
                setMode(initialMode);
              }
            }}
            onBack={goHome}
          />
        )}

        {/* Screen 3: Select PPT, Video, or Offline Exam */}
        {selectedClass && selectedChapter && !mode && (
          <ModeSelectScreen
            selectedClass={selectedClass}
            chapter={selectedChapter}
            onSelectMode={(m) => setMode(m)}
            onBack={goClass}
          />
        )}

        {/* Screen 4: Active Viewer */}
        {mode === 'ppt' && selectedClass && selectedChapter && (
          <PptViewer
            selectedClass={selectedClass}
            chapter={selectedChapter}
            onBack={goChapter}
          />
        )}

        {mode === 'video' && selectedClass && selectedChapter && (
          <VideoPlayer
            selectedClass={selectedClass}
            chapter={selectedChapter}
            onBack={goChapter}
          />
        )}

        {mode === 'exam' && selectedClass && selectedChapter && (
          <ExamRunner
            selectedClass={selectedClass}
            chapter={selectedChapter}
            onBack={goChapter}
          />
        )}

        {mode === 'template' && selectedClass && selectedChapter && (
          <TemplateViewer
            selectedClass={selectedClass}
            chapter={selectedChapter}
            onBack={goChapter}
          />
        )}
      </main>
    </div>
  );
};

export default App;
