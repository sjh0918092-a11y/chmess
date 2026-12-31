// 게임 계열 등록소. 새 계열은 여기에 한 줄 추가한다.
import type { AnyFamily } from '../core/types';
import { nmok } from './nmok';
import { stonethrow } from './stonethrow';
import { takeaway } from './takeaway';
import { twopiles } from './twopiles';
import { spacing } from './spacing';
import { keyhole } from './keyhole';
import { chomp } from './chomp';
import { chocobreak } from './chocobreak';
import { brussels } from './brussels';
import { polygon } from './polygon';
import { domineering } from './domineering';
import { hackenbush } from './hackenbush';
import { territory } from './territory';
import { toads } from './toads';
import { foxhounds } from './foxhounds';
import { staircase } from './staircase';
import { cars } from './cars';
import { robots } from './robots';
import { photons } from './photons';
import { pins } from './pins';
import { heaps } from './heaps';
import { welter } from './welter';
import { flips } from './flips';
import { branches } from './branches';
import { chocobar } from './chocobar';

const families: Record<string, AnyFamily> = {
  [nmok.id]: nmok,
  [takeaway.id]: takeaway,
  [stonethrow.id]: stonethrow,
  [twopiles.id]: twopiles,
  [spacing.id]: spacing,
  [keyhole.id]: keyhole,
  [chomp.id]: chomp,
  [chocobreak.id]: chocobreak,
  [brussels.id]: brussels,
  [polygon.id]: polygon,
  [domineering.id]: domineering,
  [hackenbush.id]: hackenbush,
  [territory.id]: territory,
  [toads.id]: toads,
  [foxhounds.id]: foxhounds,
  [staircase.id]: staircase,
  [cars.id]: cars,
  [robots.id]: robots,
  [photons.id]: photons,
  [pins.id]: pins,
  [heaps.id]: heaps,
  [welter.id]: welter,
  [flips.id]: flips,
  [branches.id]: branches,
  [chocobar.id]: chocobar,
};

export function getFamily(id: string): AnyFamily {
  const f = families[id];
  if (!f) throw new Error(`알 수 없는 게임 계열: ${id}`);
  return f;
}
