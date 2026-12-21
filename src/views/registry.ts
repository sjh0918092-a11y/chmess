// 계열별 판 화면. 새 계열이 격자형이면 createGridView를 재사용하고, 아니면 전용 화면을 만든다.
import type { NmokParams } from '../families/nmok';
import type { TakeawayParams } from '../families/takeaway';
import { createGridView } from './gridView';
import { createTakeView } from './takeView';
import { createThrowView } from './throwView';
import type { TwoPilesParams } from '../families/twopiles';
import type { SpacingParams } from '../families/spacing';
import { createTwoPilesView } from './twoPilesView';
import { createSpacingView } from './spacingView';
import { createKeyholeView } from './keyholeView';
import type { KeyholeParams } from '../families/keyhole';
import { createChompView } from './chompView';
import type { ChompParams } from '../families/chomp';
import { createChocoBreakView } from './chocoBreakView';
import type { ChocoBreakParams } from '../families/chocobreak';
import { createBrusselsView } from './brusselsView';
import { createPolygonView } from './polygonView';
import type { PolygonParams } from '../families/polygon';
import { createDomineeringView } from './domineeringView';
import type { DomineeringParams } from '../families/domineering';
import { createHackenbushView } from './hackenbushView';
import type { HackenbushParams } from '../families/hackenbush';
import { territory } from '../families/territory';
import { createToadsView } from './toadsView';
import type { ToadsParams } from '../families/toads';
import { createFoxView } from './foxView';
import type { FoxParams } from '../families/foxhounds';
import type { BoardView } from './types';

export function createView(familyId: string, params: unknown): BoardView {
  switch (familyId) {
    case 'nmok': {
      const p = params as NmokParams;
      return createGridView(p.rows, p.cols);
    }
    case 'takeaway':
      return createTakeView((params as TakeawayParams).n);
    case 'stonethrow':
      return createThrowView();
    case 'twopiles':
      return createTwoPilesView(params as TwoPilesParams);
    case 'spacing': {
      const p = params as SpacingParams;
      return createSpacingView(p.rows, p.cols);
    }
    case 'keyhole': {
      const p = params as KeyholeParams;
      return createKeyholeView(p.rows, p.cols);
    }
    case 'chomp': {
      const p = params as ChompParams;
      return createChompView(p.rows, p.cols);
    }
    case 'chocobreak': {
      const p = params as ChocoBreakParams;
      return createChocoBreakView(p.rows, p.cols);
    }
    case 'brussels':
      return createBrusselsView();
    case 'polygon':
      return createPolygonView((params as PolygonParams).n);
    case 'domineering':
      return createDomineeringView(params as DomineeringParams);
    case 'hackenbush':
      return createHackenbushView(params as HackenbushParams);
    case 'territory': {
      const p = params as SpacingParams;
      return createSpacingView(p.rows, p.cols, territory);
    }
    case 'toads':
      return createToadsView((params as ToadsParams).board.length);
    case 'foxhounds':
      return createFoxView((params as FoxParams).size);
    default:
      throw new Error(`판 화면이 없는 계열: ${familyId}`);
  }
}
