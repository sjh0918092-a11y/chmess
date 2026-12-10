// 기보 저장. 레벨마다 저장 칸 목록을 둔다. 다른 탭에서 바꾼 내용도 반영되게 매번 읽고 쓴다.
// 브라우저 저장소가 없거나 막혀 있으면 이 화면에 머무는 동안 메모리에만 둔다.
import type { GameRecord } from '../core/historyTree';

const STORAGE_KEY = 'chmess.records.v1';
/** 레벨 하나에 저장할 수 있는 기보 수 */
export const MAX_RECORDS = 10;
export const RECORD_NAME_MAX = 30;

export interface SavedRecord {
  id: string;
  name: string;
  savedAt: number;
  /** 시작 국면을 뺀 수(노드) 개수 */
  moves: number;
  record: GameRecord;
}

type Book = Record<string, SavedRecord[]>;
export type SaveResult = { ok: true; entry: SavedRecord } | { ok: false; reason: 'full' | 'storage' | 'missing' };

let memory: Book = {};

function read(): Book {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const book = JSON.parse(raw) as unknown;
      if (book && typeof book === 'object') return book as Book;
    }
    return {};
  } catch {
    return structuredClone(memory);
  }
}

/** 써지지 않으면 false. 저장소 자체가 없으면 메모리에 둔다. */
function write(book: Book): boolean {
  let storage: Storage | undefined;
  try { storage = localStorage; } catch { /* 저장소 사용 불가 */ }
  if (!storage) { memory = book; return true; }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(book));
    return true;
  } catch {
    return false; // 용량 초과 등
  }
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cleanName = (name: string, fallback: string) => (name.trim() || fallback).slice(0, RECORD_NAME_MAX);

export const records = {
  /** 최근에 저장한 것부터 */
  list(levelId: string): SavedRecord[] {
    return [...(read()[levelId] ?? [])].sort((a, b) => b.savedAt - a.savedAt);
  },

  save(levelId: string, name: string, record: GameRecord, moves: number, fallbackName = '기보'): SaveResult {
    const book = read();
    const list = book[levelId] ?? [];
    if (list.length >= MAX_RECORDS) return { ok: false, reason: 'full' };
    const entry: SavedRecord = { id: newId(), name: cleanName(name, fallbackName), savedAt: Date.now(), moves, record };
    book[levelId] = [...list, entry];
    return write(book) ? { ok: true, entry } : { ok: false, reason: 'storage' };
  },

  /** 같은 칸에 덮어쓴다. 이름을 주면 이름도 바꾼다. */
  overwrite(levelId: string, id: string, record: GameRecord, moves: number, name?: string): SaveResult {
    const book = read();
    const list = book[levelId] ?? [];
    const old = list.find((r) => r.id === id);
    if (!old) return { ok: false, reason: 'missing' };
    const entry: SavedRecord = { ...old, name: name === undefined ? old.name : cleanName(name, old.name), savedAt: Date.now(), moves, record };
    book[levelId] = list.map((r) => (r.id === id ? entry : r));
    return write(book) ? { ok: true, entry } : { ok: false, reason: 'storage' };
  },

  remove(levelId: string, id: string): boolean {
    const book = read();
    const list = book[levelId] ?? [];
    if (!list.some((r) => r.id === id)) return false;
    book[levelId] = list.filter((r) => r.id !== id);
    if (!book[levelId].length) delete book[levelId];
    return write(book);
  },

  get(levelId: string, id: string): SavedRecord | null {
    return (read()[levelId] ?? []).find((r) => r.id === id) ?? null;
  },
};
