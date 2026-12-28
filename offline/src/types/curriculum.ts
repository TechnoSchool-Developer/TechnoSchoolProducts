export type AppMode = 'ppt' | 'video' | 'exam' | 'template';

export interface TemplateResource {
  id: string;
  title: string;
  format: string;
  description: string;
  filePath?: string;
  starterContent?: string;
}

export interface SlideItem {
  id: string;
  title: string;
  subtitle?: string;
  bulletPoints: string[];
  highlightNote?: string;
  visualTag?: string;
}

export interface ExamQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface RichExamRawQuestion {
  ID: number;
  CHAPTER?: string;
  QUESTION_TYPE:
    | 'TRUE/FALSE'
    | 'MULTIPLE CHOICE'
    | 'MATCHING'
    | 'MULTIPLE RESPONSE'
    | 'SEQUENCE'
    | 'FILL IN THE BLANKS'
    | 'IMAGE IDENTIFICATION'
    | 'MISSING LETTERS'
    | 'PICTURE LABELLING'
    | string;
  MARK: number;
  DIFFICULTY_LEVEL?: string;
  QUESTION: string;
  IS_CASE_SENSITIVE?: string | boolean | null;
  FILLBLANK_ANSWER?: string | null;
  OPTION_A?: string | null;
  OPTION_B?: string | null;
  OPTION_C?: string | null;
  OPTION_D?: string | null;
  LEFT_ITEMS?: string | null;
  RIGHT_ITEMS?: string | null;
  CORRECT_MATCHES?: string | null;
  SEQUENCE_ANSWER?: string | null;
  CORRECT_ANSWER?: string | null;
  MULTIPLE_RESPONSE_OPTIONS?: string | null;
  MULTIPLE_RESPONSE_ANSWER?: string | null;
  LABELLING_ANSWER?: string | null;
}

export interface RichExamPart {
  partName: string;
  questionType: string;
  heading: string;
  totalMarks: number;
  questions: RichExamRawQuestion[];
}

export interface RichExamPayload {
  ID?: number;
  EXAM_ID?: string;
  EXAM_TITLE?: string;
  SUBJECT?: string;
  CLASS_NAME?: string;
  BOOK_NAME?: string;
  DURATION?: string | number;
  TOTAL_MARKS?: number;
  PASS_MARKS?: number;
  QUESTION_DETAILS: RichExamPart[];
}

export interface ExamData {
  title: string;
  durationMinutes: number;
  passingPercentage: number;
  questions: ExamQuestion[];
}

export interface ChapterItem {
  id: string;
  number: number;
  title: string;
  subject: string;
  description: string;
  ppt: {
    available: boolean;
    pdfUrl?: string; // techno://media/... or local path
    pptPath?: string; // relative path to .ppsx in content/
    slideCount: number;
    demoSlides?: SlideItem[];
  };
  video: {
    available: boolean;
    videoUrl?: string; // techno://media/...
    exePath?: string; // relative path to .exe CBT video in content/
    videoItems?: Array<{
      title: string;
      exePath?: string;
      videoUrl?: string;
    }>;
    durationLabel: string;
  };
  exam: {
    available: boolean;
    examUrl?: string;
    richExam?: RichExamPayload;
    ptExePath?: string; // relative path to Practice Test .exe in content/
    durationMinutes: number;
    questionCount: number;
    demoExam?: ExamData;
    cbtExes?: Array<{
      title: string;
      exePath: string;
    }>;
  };
  template?: {
    available: boolean;
    items?: TemplateResource[];
  };
}

export interface ClassItem {
  id: string;
  number: number;
  name: string;
  seriesId?: string;
  seriesName?: string;
  levelLabel: string; // e.g., "Primary", "Middle", "Senior"
  focusArea: string;  // e.g., "Digital Basics & Paint", "Python & Robotics"
  chapters: ChapterItem[];
}

export interface SchoolAuthConfig {
  username: string;
  passwordHash: string;
  hint?: string;
}

export interface SchoolLicenseConfig {
  required: boolean;
  schoolId: string;
  maxSystems: number;
  expiresAt?: string | null;
  publicKeyPem: string;
}

export interface LicenseStatus {
  required: boolean;
  activated: boolean;
  expired?: boolean;
  clockTampered?: boolean;
  machineId: string;
  schoolId?: string;
  maxSystems?: number | null;
  daysRemaining?: number | null;
  totalDays?: number;
  expiresAt?: string | null;
  reason?: string;
}

export interface SchoolConfig {
  schoolId?: string;
  schoolName: string;
  orderId?: string;
  orderedSeriesSummary?: string;
  generatedAt?: string;
  auth?: SchoolAuthConfig;
  license?: SchoolLicenseConfig;
}

export interface ExamResultRecord {
  id: string;
  studentName: string;
  rollNumber: string;
  classId: string;
  className: string;
  chapterId: string;
  chapterTitle: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  passed: boolean;
  submittedAt: string;
}
