// 라플라스 스프라이트 묶음. 얼굴 초상화(112×131)와 전신 입상(199×406), 표정 5종.
import portraitNormal from '../assets/laplace/portrait-normal.svg?sprite';
import portraitConfident from '../assets/laplace/portrait-confident.svg?sprite';
import portraitLaugh from '../assets/laplace/portrait-laugh.svg?sprite';
import portraitPouty from '../assets/laplace/portrait-pouty.svg?sprite';
import portraitScary from '../assets/laplace/portrait-scary.svg?sprite';
import standingNormal from '../assets/laplace/standing-normal.svg?sprite';
import standingConfident from '../assets/laplace/standing-confident.svg?sprite';
import standingLaugh from '../assets/laplace/standing-laugh.svg?sprite';
import standingPouty from '../assets/laplace/standing-pouty.svg?sprite';
import standingScary from '../assets/laplace/standing-scary.svg?sprite';
import type { Sprite } from './sprite';

export type Face = 'normal' | 'confident' | 'laugh' | 'pouty' | 'scary';

export const portraits: Record<Face, Sprite> = {
  normal: portraitNormal, confident: portraitConfident, laugh: portraitLaugh,
  pouty: portraitPouty, scary: portraitScary,
};

export const standing: Record<Face, Sprite> = {
  normal: standingNormal, confident: standingConfident, laugh: standingLaugh,
  pouty: standingPouty, scary: standingScary,
};
