// 레벨 화면에서 라플라스가 하는 말. 대사 한 줄은 표정과 글. 대사 묶음마다 처음 한 번만 나오는지는 화면 코드가 정한다.
import type { Face } from "../../ui/laplace";

export interface TalkLine {
  face: Face;
  text: string;
}

export const talks = {
  /** 연습 대국 탭에 처음 들어왔을 때 */
  firstSpar: [
    { face: "normal", text: "나랑 그냥 둬 보고 싶다고? 그것도 공짜는 아니야." },
  ],
  /** 첫 연습 대국인데 영혼이 1보다 적을 때 firstSpar에 이어 붙는다 */
  firstSparNoSoul: [
    { face: "pouty", text: "그런데 지금 영혼이 없네. 영혼이 있을 때 다시 와." },
  ],
  /** 영혼이 1보다 적은데 연습 대국 탭에 들어왔을 때 */
  noSoul: [
    { face: "pouty", text: "지금 영혼이 없네. 영혼이 있을 때 다시 와." },
  ],
} satisfies Record<string, TalkLine[]>;

export type TalkId = keyof typeof talks;
