// 레벨 화면의 안내 글. 말하는 사람은 프롤로그와 같은 '나'이고, 악마는 말하지 않는다.

/** 글과 함께 점선으로 짚는 화면 요소 */
export type TalkTarget = "soul" | "solo" | "spar" | "challenge";

export interface TalkLine {
  text: string;
  target?: TalkTarget;
}

/** 처음 레벨에 들어왔을 때 규칙 카드를 닫은 뒤 한 번 나오는 시스템 설명 */
export const intro: TalkLine[] = [
  { text: "이 숫자가 내게 남은 영혼이다.", target: "soul" },
  { text: "두기 전에, 혼자서 얼마든지 연구해 볼 수 있다.", target: "solo" },
  { text: "영혼 1을 내면 그것과 연습으로 두어 볼 수도 있다.", target: "spar" },
  { text: "어느 쪽이 이기는지 알아내면 여기서 도전한다.", target: "challenge" },
  { text: "이기면 영혼 3을 돌려받고, 지면 2를 빼앗긴다. 영혼은 10을 넘지 않는다." },
];
