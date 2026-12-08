// 진행 저장. 브라우저 저장소가 없거나 막혀 있어도 메모리로 동작한다.
const STORAGE_KEY = 'chmess.progress.v1';

export interface LevelProgress {
  cleared: boolean;
  /** 첫 클리어 때의 별 (1~3) */
  stars: number;
  /** 클리어 전까지 누적 실패 횟수 */
  fails: number;
}

export interface Progress {
  levels: Record<string, LevelProgress>;
  /** 규칙 팝업을 한 번이라도 본 레벨 */
  rulesSeen: Record<string, boolean>;
  lastLevel: string | null;
  /** 프롤로그를 끝까지 보거나 건너뛰었는지 */
  prologueSeen: boolean;
  /** 프롤로그에서 라플라스에게 한 질문. 엔딩에서 다시 쓴다. */
  question: string | null;
  settings: { aiSpeed: 'normal' | 'fast' };
}

const empty = (): Progress => ({
  levels: {}, rulesSeen: {}, lastLevel: null, prologueSeen: false, question: null, settings: { aiSpeed: 'normal' },
});

function load(): Progress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...empty(), ...JSON.parse(raw) };
  } catch { /* 저장소 사용 불가 */ }
  return empty();
}

let data = load();

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* 무시 */ }
}

export const progress = {
  get: () => data,
  level(id: string): LevelProgress {
    return data.levels[id] ?? { cleared: false, stars: 0, fails: 0 };
  },
  hasSeenRules(id: string): boolean { return !!data.rulesSeen[id]; },
  markRulesSeen(id: string) {
    if (data.rulesSeen[id]) return;
    data.rulesSeen[id] = true;
    save();
  },
  /** 현재 시도에서 받을 수 있는 별 */
  potentialStars(id: string): number {
    const p = this.level(id);
    return p.cleared ? p.stars : Math.max(1, 3 - p.fails);
  },
  fail(id: string) {
    const p = this.level(id);
    if (p.cleared) return;
    data.levels[id] = { ...p, fails: p.fails + 1 };
    save();
  },
  clear(id: string): number {
    const p = this.level(id);
    if (p.cleared) return p.stars;
    const stars = Math.max(1, 3 - p.fails);
    data.levels[id] = { cleared: true, stars, fails: p.fails };
    save();
    return stars;
  },
  setQuestion(question: string) { data.question = question; save(); },
  markPrologueSeen() { data.prologueSeen = true; save(); },
  setLast(id: string) { data.lastLevel = id; save(); },
  setSetting<K extends keyof Progress['settings']>(k: K, v: Progress['settings'][K]) {
    data.settings[k] = v; save();
  },
  reset() { data = empty(); save(); },
};
