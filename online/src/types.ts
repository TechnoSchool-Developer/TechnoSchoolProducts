export interface CatalogGrade {
  grade: number;
  label: string;
  levelLabel: string;
  focusArea: string;
  contentDir?: string;
  chapters: string[];
}

export interface CatalogSeries {
  id: string;
  name: string;
  description: string;
  gradeType: 'class' | 'level';
  grades: CatalogGrade[];
}

export interface EliteModule {
  id: string;
  name: string;
  levelLabel: string;
  focusArea: string;
  chapters: string[];
}

export interface DeliverableDef {
  id: string;
  label: string;
  category: string;
}

export interface CatalogData {
  catalogueTitle: string;
  version: string;
  deliverables: DeliverableDef[];
  series: CatalogSeries[];
  eliteModules: EliteModule[];
}

export type PlatformTarget = 'win10' | 'win7' | 'android';

export type UserRole = 'super_admin' | 'admin';

export interface AuthSession {
  token: string;
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
}

export interface PublicUser {
  id: string;
  username: string;
  email?: string;
  fullName: string;
  role: UserRole;
  authProvider?: 'local' | 'microsoft';
  active: boolean;
  createdAt: string;
}

export interface SeriesSelection {
  seriesId: string;
  grades: number[];
}

export interface SchoolExamAttachment {
  id: string;
  seriesId: string;
  grade: number;
  chapterNumber?: number;
  chapterNumbers?: number[];
  examTitle: string;
  questionCount: number;
  totalMarks: number;
  durationMinutes: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface ActivatedDeviceRecord {
  id: string;
  machineId: string;
  label?: string;
  key: string;
  issuedBy: string;
  activatedAt: string;
  revoked?: boolean;
  revokedAt?: string;
}

export interface SchoolRecord {
  id: string;
  schoolName: string;
  city: string;
  executiveName?: string;
  contact?: string;
  offlineUsername?: string;
  offlinePassword?: string;
  activationCode?: string;
  maxSystems?: number;
  licenseExpiry?: string;
  activatedDevices?: ActivatedDeviceRecord[];
  platform: PlatformTarget;
  installerType: 'portable' | 'nsis';
  deliverables: string[];
  selections: SeriesSelection[];
  eliteModuleIds: string[];
  examAttachments?: SchoolExamAttachment[];
  orderSignature: string;
  orderedSummary: string;
  totalClasses: number;
  totalChapters: number;
  createdAt: string;
}

export interface SharedGroup {
  signature: string;
  orderedSummary: string;
  totalClasses: number;
  totalChapters: number;
  schools: Array<{ id: string; schoolName: string; city: string }>;
}

export interface BuildJob {
  jobId: string;
  schoolId?: string;
  schoolName: string;
  sharedSchoolNames?: string[];
  orderedSummary: string;
  platform: PlatformTarget;
  installerType: 'portable' | 'nsis';
  status: 'queued' | 'staging' | 'packaging' | 'ready' | 'error';
  progress: number;
  message: string;
  totalClasses: number;
  totalChapters: number;
  exeFileName?: string;
  exeSizeBytes?: number;
  createdAt: string;
  error?: string;
}
