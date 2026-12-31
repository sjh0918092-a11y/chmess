import { countedLevels } from './levels';
import { FIRST_TRUTH, truth } from './progression';

/**
 * 엔딩을 켤지. 레벨을 다 넣은 뒤 true로 바꾸면 마지막 진리를 얻은 승리 화면에서 엔딩으로 이어진다.
 * false인 동안은 배포본에 엔딩 화면과 그림이 들어가지 않는다. 개발 서버(npm run dev)에서는 #ending으로 언제나 볼 수 있다.
 */
export const ENDING_READY = false;

/** 모든 레벨을 다 깼을 때의 진리 */
const allTruths = () => FIRST_TRUTH + countedLevels.length;
/** 이번 승리로 모든 레벨을 다 깼는가 */
export const finishedAll = (truthBefore: number, truthNow: number, total: number) => truthBefore < total && truthNow >= total;
/** 이번 승리 뒤에 엔딩을 보여 줄 차례인가 */
export const endingDue = (truthBefore: number) => ENDING_READY && finishedAll(truthBefore, truth(), allTruths());
/** 엔딩을 다시 볼 수 있는가(#ending) */
export const endingSeen = () => truth() >= allTruths();
