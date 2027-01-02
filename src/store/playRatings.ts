// 해 보고 매긴 판의 난이도(-5~5). 밸런스를 맞출 때 쓰는 개발용 기록이고, 진행 초기화나 런 포기로는 지워지지 않는다.
const STORAGE_KEY = 'chmess.play-ratings.v1';
export const SCORES = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] as const;

/** 매길 판. 런의 몇 층 어디에 놓인 무엇인가 */
export interface RatedPlace {
  floor: number;
  /** 세트의 몇 번째 판인가(1부터). 관문이면 'gate' */
  place: { set: number; room: number } | 'gate';
  /** 게임의 이름과 boards.ts의 kindOf, boardKey */
  game: string;
  kind: string;
  board: string;
  params: unknown;
  /** ratings.ts의 난이도(1~10, 보정을 더한 값). 숨은 보너스는 매기지 않아 없다 */
  difficulty: number | null;
  /** rules.ts의 floorPlans가 이 자리에 정한 난이도 */
  target: number;
}
export interface PlayRating extends RatedPlace { score: number; ratedAt: string }

function read(): PlayRating[] {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown;
    return Array.isArray(list) ? list as PlayRating[] : [];
  } catch { return []; }
}
const same = (a: RatedPlace, b: RatedPlace) => a.board === b.board && a.floor === b.floor;

export const playRatings = {
  list: read,
  find: (at: RatedPlace): PlayRating | undefined => read().find((r) => same(r, at)),
  /** 같은 층의 같은 판을 다시 매기면 앞의 것을 갈아 끼운다. 저장하지 못하면 false */
  rate(at: RatedPlace, score: number): boolean {
    const list = [...read().filter((r) => !same(r, at)), { ...at, score, ratedAt: new Date().toISOString() }];
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); return true; } catch { return false; }
  },
  /** AI에게 그대로 줄 수 있게 읽는 법까지 함께 적는다 */
  json: (): string => JSON.stringify({
    about: 'CHMESS 런의 판을 제작자가 직접 해 보고 매긴 난이도. 밸런스는 src/run/ratings.ts의 tweaks와 src/run/rules.ts의 FIRST_FLOOR·LAST_FLOOR로 맞춘다.',
    fields: {
      score: '그 층에 있기에 어떤가. -5 지나치게 쉬움, 0 적당함, 5 지나치게 어려움',
      floor: '1~4층', place: '세트의 몇 번째 판인지, 관문이면 gate',
      kind: '게임의 단위(boards.ts의 kindOf)', board: '판의 이름(boards.ts의 boardKey)',
      difficulty: '매길 때의 난이도 1~10(보정 포함). 숨은 보너스는 null', target: '그 자리에 정해 둔 난이도(rules.ts의 floorPlans)',
    },
    ratings: read(),
  }, null, 2),
};
