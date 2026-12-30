const STICKERS_KEY = 'techno_earned_stickers_v1';

export interface StickerDef {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  color: string;
}

export const ALL_STICKERS: StickerDef[] = [
  {
    id: 'first-visit',
    title: 'Curious Explorer',
    subtitle: 'Opened your first class book',
    emoji: '🚀',
    color: 'from-sky-400 to-teal-500',
  },
  {
    id: 'first-quiz',
    title: 'Quiz Starter',
    subtitle: 'Completed your first Practice Test',
    emoji: '📝',
    color: 'from-orange-400 to-amber-500',
  },
  {
    id: 'passed-quiz',
    title: 'Rising Star',
    subtitle: 'Passed a Practice Test',
    emoji: '⭐',
    color: 'from-amber-400 to-yellow-500',
  },
  {
    id: 'super-star',
    title: 'Super Star',
    subtitle: 'Scored 85% or higher!',
    emoji: '🏆',
    color: 'from-teal-400 to-emerald-500',
  },
  {
    id: 'perfect-100',
    title: 'Perfect 100!',
    subtitle: 'Scored 100% on a Practice Test',
    emoji: '👑',
    color: 'from-pink-400 to-rose-500',
  },
  {
    id: 'book-worm',
    title: 'Book Champion',
    subtitle: 'Completed 3+ Practice Tests',
    emoji: '📚',
    color: 'from-indigo-400 to-violet-500',
  },
];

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
