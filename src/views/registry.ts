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
import { createEyeView } from './eyeView';
import { createFertilizationView } from './fertilizationView';
import type { KeyholeParams } from '../families/keyhole';
import { createChompView } from './chompView';
import type { ChompParams } from '../families/chomp';
import { createChocoBreakView } from './chocoBreakView';
import type { ChocoBreakParams } from '../families/chocobreak';
import { createBrusselsView } from './brusselsView';
import { createPolygonView } from './polygonView';
import type { PolygonParams } from '../families/polygon';
import { createGraveView } from './graveView';
import type { DomineeringParams } from '../families/domineering';
import { createBoneView } from './boneView';
import type { HackenbushParams } from '../families/hackenbush';
import { territory } from '../families/territory';
import { createToadsView } from './toadsView';
import type { ToadsParams } from '../families/toads';
import { createFoxView } from './foxView';
import type { FoxParams } from '../families/foxhounds';
import type { StaircaseParams } from '../families/staircase';
import type { CarsParams } from '../families/cars';
import type { RobotsParams } from '../families/robots';
import type { PhotonsParams } from '../families/photons';
import type { PinsParams } from '../families/pins';
import { createConeView } from './coneView';
import { createStaircaseView, createCarsView, createRobotsView, createPhotonsView } from './draftView';
import type { HeapsParams } from '../families/heaps';
import type { WelterParams } from '../families/welter';
import type { FlipsParams } from '../families/flips';
import type { BranchesParams } from '../families/branches';
import type { ChocobarParams } from '../families/chocobar';
import { createSpineView } from './spineView';
import { createWelterView, createFlipsView, createBranchesView, createChocobarView } from './trialView';
import type { BoardView } from './types';

export function createView(familyId: string, params: unknown, /** 런에서 배경 사진을 섞는 수 */ scenery?: number): BoardView {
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
    case 'spacing':
      return createEyeView(params as SpacingParams);
    case 'keyhole':
      return createFertilizationView((params as KeyholeParams).cols);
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
      return createGraveView(params as DomineeringParams);
    case 'hackenbush':
      return createBoneView(params as HackenbushParams, scenery);
    case 'territory': {
      const p = params as SpacingParams;
      return createSpacingView(p.rows, p.cols, territory);
    }
    case 'toads':
      return createToadsView((params as ToadsParams).board.length);
    case 'foxhounds':
      return createFoxView((params as FoxParams).size);
    case 'staircase':
      return createStaircaseView(params as StaircaseParams);
    case 'cars':
      return createCarsView(params as CarsParams);
    case 'robots':
      return createRobotsView(params as RobotsParams);
    case 'photons':
      return createPhotonsView(params as PhotonsParams);
    case 'pins':
      return createConeView(params as PinsParams, scenery);
    case 'heaps':
      return createSpineView(params as HeapsParams);
    case 'welter':
      return createWelterView(params as WelterParams);
    case 'flips':
      return createFlipsView(params as FlipsParams);
    case 'branches':
      return createBranchesView(params as BranchesParams);
    case 'chocobar':
      return createChocobarView(params as ChocobarParams);
    default:
      throw new Error(`판 화면이 없는 계열: ${familyId}`);
  }
}
