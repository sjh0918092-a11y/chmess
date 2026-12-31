// 진행 저장. 브라우저 저장소가 없거나 막혀 있어도 메모리로 동작한다.
const STORAGE_KEY = 'chmess.progress.v1';

export interface LevelProgress {
  cleared: boolean;
}

/** 영혼: 악마와의 대국에 거는 값. 레벨마다가 아니라 하나를 공유한다. */
export const SOUL_MIN = 0;
export const SOUL_MAX = 10;
export const SOUL_START = 8;
export const SOUL_SPAR_COST = 1;
export const SOUL_CLEAR_REWARD = 3;
export const SOUL_FAIL_COST = 2;

const clampSoul = (n: number) => Math.max(SOUL_MIN, Math.min(SOUL_MAX, n));

export interface Progress {
  levels: Record<string, LevelProgress>;
  soul: number;
  /** 규칙 팝업을 한 번이라도 본 레벨 */
  rulesSeen: Record<string, boolean>;
  lastLevel: string | null;
  /** 프롤로그를 끝까지 보거나 건너뛰었는지 */
  prologueSeen: boolean;
  /** 처음 한 번만 나오는 안내 글 중 이미 본 것 */
  talksSeen: Record<string, boolean>;
}

const empty = (): Progress => ({
  levels: {}, soul: SOUL_START, rulesSeen: {}, lastLevel: null, prologueSeen: false, talksSeen: {},
});

function load(): Progress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Progress>;
      const loaded = { ...empty(), ...saved };
      // 없앤 설정(착수 속도)과 프롤로그 질문은 버린다.
      delete (loaded as Partial<Progress> & { settings?: unknown }).settings;
      delete (loaded as Partial<Progress> & { question?: unknown }).question;
      // 별 시절 기록: 이미 깬 레벨마다 첫 클리어 보상을 준 것으로 친다.
      if (typeof saved.soul !== 'number') {
        const cleared = Object.values(loaded.levels).filter((l) => l.cleared).length;
        loaded.soul = clampSoul(SOUL_START + cleared * SOUL_CLEAR_REWARD);
      }
      // 빚(음수)이 있던 시절 기록은 0으로 올린다.
      loaded.soul = clampSoul(loaded.soul);
      return loaded;
    }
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
    return data.levels[id] ?? { cleared: false };
  },
  hasSeenRules(id: string): boolean { return !!data.rulesSeen[id]; },
  markRulesSeen(id: string) {
    if (data.rulesSeen[id]) return;
    data.rulesSeen[id] = true;
    save();
  },
  soul(): number { return data.soul; },
  /** 연습 대국은 영혼이 1 이상일 때만 둘 수 있다. */
  canSpar(): boolean { return data.soul >= SOUL_SPAR_COST; },
  /** 연습 대국 한 판 값을 낸다. 낼 수 없으면 false */
  paySpar(): boolean {
    if (!this.canSpar()) return false;
    data.soul -= SOUL_SPAR_COST;
    save();
    return true;
  },
  /** 이번 도전에 지면 영혼이 0 이하가 되는가. 그러면 영혼이 0이 되고 잠에서 깬다. */
  failEndsGame(id: string): boolean {
    return !this.level(id).cleared && data.soul - SOUL_FAIL_COST <= SOUL_MIN;
  },
  /** 증명 실패. 이미 깬 레벨이면 영혼을 잃지 않는다. 잃은 양을 돌려준다. */
  fail(id: string): number {
    if (this.level(id).cleared) return 0;
    const before = data.soul;
    data.soul = clampSoul(data.soul - SOUL_FAIL_COST);
    save();
    return before - data.soul;
  },
  /** 증명 성공. 첫 클리어에만 영혼을 받는다 (10을 넘는 몫은 버린다). 받은 양을 돌려준다. */
  clear(id: string): number {
    if (this.level(id).cleared) return 0;
    const before = data.soul;
    data.levels[id] = { cleared: true };
    data.soul = clampSoul(data.soul + SOUL_CLEAR_REWARD);
    save();
    return data.soul - before;
  },
  /** 영혼을 주지 않고 깬 것으로만 적는다(시험 장) */
  markCleared(id: string) { data.levels[id] = { cleared: true }; save(); },
  hasSeenTalk(id: string): boolean { return !!data.talksSeen[id]; },
  markTalkSeen(id: string) { data.talksSeen[id] = true; save(); },
  markPrologueSeen() { data.prologueSeen = true; save(); },
  setLast(id: string) { data.lastLevel = id; save(); },
  reset() { data = empty(); save(); },
};
