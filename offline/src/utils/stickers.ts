const STICKERS_KEY = 'techno_earned_stickers_v1';

export interface StickerDef {
  id: string;
  title: string;
  subtitle: string;
  tip: string;
  emoji: string;
  tier: 'Starter' | 'Bronze' | 'Silver' | 'Gold' | 'Crown' | 'Legend';
  color: string;
  ribbon: string;
  ring: string;
  glow: string;
}

export const ALL_STICKERS: StickerDef[] = [
  {
    id: 'first-visit',
    title: 'Curious Explorer',
    subtitle: 'Opened your first class book',
    tip: 'Open any class to earn!',
    emoji: '🚀',
    tier: 'Starter',
    color: 'from-sky-400 via-cyan-400 to-teal-500',
    ribbon: 'bg-sky-500',
    ring: 'ring-sky-300 border-sky-300',
    glow: 'shadow-sky-400/40',
  },
  {
    id: 'first-quiz',
    title: 'Quiz Starter',
    subtitle: 'Completed your first Practice Test',
    tip: 'Finish 1 Practice Test',
    emoji: '📝',
    tier: 'Bronze',
    color: 'from-amber-400 via-orange-400 to-orange-500',
    ribbon: 'bg-orange-500',
    ring: 'ring-orange-300 border-orange-300',
    glow: 'shadow-orange-400/40',
  },
  {
    id: 'passed-quiz',
    title: 'Rising Star',
    subtitle: 'Passed a Practice Test',
    tip: 'Score 50%+ on any quiz',
    emoji: '⭐',
    tier: 'Silver',
    color: 'from-yellow-300 via-amber-400 to-orange-400',
    ribbon: 'bg-amber-500',
    ring: 'ring-amber-300 border-amber-300',
    glow: 'shadow-amber-400/45',
  },
  {
    id: 'super-star',
    title: 'Super Star',
    subtitle: 'Scored 85% or higher!',
    tip: 'Score 85%+ on any quiz',
    emoji: '🏆',
    tier: 'Gold',
    color: 'from-emerald-400 via-teal-400 to-teal-600',
    ribbon: 'bg-teal-600',
    ring: 'ring-emerald-300 border-emerald-300',
    glow: 'shadow-emerald-400/45',
  },
  {
    id: 'perfect-100',
    title: 'Perfect 100!',
    subtitle: 'Scored 100% on a Practice Test',
    tip: 'Get every answer right!',
    emoji: '👑',
    tier: 'Crown',
    color: 'from-fuchsia-400 via-pink-500 to-rose-500',
    ribbon: 'bg-rose-500',
    ring: 'ring-pink-300 border-pink-300',
    glow: 'shadow-pink-400/50',
  },
  {
    id: 'book-worm',
    title: 'Book Champion',
    subtitle: 'Completed 3+ Practice Tests',
    tip: 'Complete 3 Practice Tests',
    emoji: '📚',
    tier: 'Legend',
    color: 'from-indigo-400 via-violet-500 to-purple-600',
    ribbon: 'bg-violet-600',
    ring: 'ring-violet-300 border-violet-300',
    glow: 'shadow-violet-400/50',
  },
];

export function getStudentRank(unlockedCount: number): string {
  if (unlockedCount >= 6) return 'Grand Champion';
  if (unlockedCount >= 5) return 'Master Explorer';
  if (unlockedCount >= 3) return 'Star Learner';
  if (unlockedCount >= 2) return 'Quiz Adventurer';
  return 'Rookie Explorer';
}

interface StickerStore {
  unlocked: string[];
  quizzesCompleted: number;
}

function readStore(): StickerStore {
  try {
    const raw = localStorage.getItem(STICKERS_KEY);
    if (!raw) return { unlocked: ['first-visit'], quizzesCompleted: 0 };
    const parsed = JSON.parse(raw) as StickerStore;
    return {
      unlocked: Array.isArray(parsed.unlocked) ? parsed.unlocked : ['first-visit'],
      quizzesCompleted: Number(parsed.quizzesCompleted) || 0,
    };
  } catch {
    return { unlocked: ['first-visit'], quizzesCompleted: 0 };
  }
}

function writeStore(store: StickerStore) {
  try {
    localStorage.setItem(STICKERS_KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
}

export function getEarnedStickers(): string[] {
  return readStore().unlocked;
}

export function unlockSticker(id: string): string[] {
  const store = readStore();
  if (!store.unlocked.includes(id)) {
    store.unlocked.push(id);
    writeStore(store);
  }
  return store.unlocked;
}

export function recordQuizResultForStickers(percentage: number, passed: boolean): string[] {
  const store = readStore();
  const newlyUnlocked: string[] = [];
  store.quizzesCompleted += 1;

  const grant = (id: string) => {
    if (!store.unlocked.includes(id)) {
      store.unlocked.push(id);
      newlyUnlocked.push(id);
    }
  };

  grant('first-quiz');
  if (passed) grant('passed-quiz');
  if (percentage >= 85) grant('super-star');
  if (percentage === 100) grant('perfect-100');
  if (store.quizzesCompleted >= 3) grant('book-worm');

  writeStore(store);
  return newlyUnlocked;
}
