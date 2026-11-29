// 게임 계열 등록소. 새 계열은 여기에 한 줄 추가한다.
import type { AnyFamily } from '../core/types';
import { nmok } from './nmok';
import { stonethrow } from './stonethrow';
import { takeaway } from './takeaway';

const families: Record<string, AnyFamily> = {
  [nmok.id]: nmok,
  [takeaway.id]: takeaway,
  [stonethrow.id]: stonethrow,
};

export function getFamily(id: string): AnyFamily {
  const f = families[id];
  if (!f) throw new Error(`알 수 없는 게임 계열: ${id}`);
  return f;
}
