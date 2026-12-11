// 레벨 화면에서 라플라스가 하는 말. 대사 한 줄은 표정과 글. 대사 묶음마다 처음 한 번만 나오는지는 화면 코드가 정한다.
import type { Face } from "../../ui/laplace";

/** 대사와 함께 점선으로 짚는 화면 요소 */
export type TalkTarget = "rules" | "soul" | "solo" | "spar" | "challenge";

export interface TalkLine {
  face: Face;
  text: string;
  target?: TalkTarget;
  /** 이 대사 동안 화면을 암전한다. 앞 대사와 다르면 서서히 어두워지거나 밝아진 뒤 대사가 뜬다. */
  dark?: boolean;
}

export const talks = {
  /** 처음 레벨에 들어왔을 때(규칙 카드를 닫은 뒤) 시스템 설명. 임시 대사 */
  intro: [
    {
      face: "normal",
      text: "첫 게임이야. 준비됐지?",
    },
    {
      face: "confident",
      text: "여기 보이는 게 지금 네 영혼 수치야.",
      target: "soul",
    },
    {
      face: "normal",
      text: "나랑 두기 전에는 혼자 연구해볼 시간을 줄게. 친절하지?",
      target: "solo",
    },
    {
      face: "normal",
      text: "그리고, 나와 연습해보고 싶으면 말해. 영혼 1을 주면 상대해 줄테니까.",
      target: "spar",
    },
    {
      face: "confident",
      text: "필승 전략을 찾아내면, 여기서 나한테 도전해.",
      target: "challenge",
    },
    {
      face: "normal",
      text: "이기면 영혼 3을 돌려줄게. 대신 지면 2를 가져갈 거야. 영혼은 8보다 많이 가지고 있을 수 없으니, 참고해.",
    },
    {
      face: "normal",
      text: "그럼, 건투를 빌게!",
    },
  ],
  /** 연습 대국 탭에 처음 들어왔을 때 */
  firstSpar: [
    {
      face: "normal",
      text: "나랑 연습하고 싶구나. 선공이랑 후공 중에, 어디 한 번 골라 봐.",
    },
  ],
  /** 첫 연습 대국인데 영혼이 1보다 적을 때 firstSpar에 이어 붙는다 */
  firstSparNoSoul: [
    { face: "pouty", text: "그런데 지금 영혼이 없네. 영혼이 있을 때 다시 와." },
  ],
  /** 영혼이 1보다 적은데 연습 대국 탭에 들어왔을 때(처음 한 번만. 첫 연습 대국 때 firstSparNoSoul을 들었으면 안 나옴) */
  noSoul: [
    { face: "pouty", text: "지금 영혼이 없네. 영혼이 있을 때 다시 와." },
  ],
  /** 처음 도전할 때(선후공을 고른 뒤, 대국이 시작되기 전). 임시 대사 */
  firstChallenge: [
    { face: "confident", text: "도전이구나. 좋아, 봐주는 건 없어." },
  ],
  /** 첫 레벨(두 무더기)을 깨기 전에 처음 도전에 실패했을 때(결과 카드 전). 다른 레벨에서는 나오지 않는다. 임시 대사 */
  firstFail: [
    { face: "confident", text: "내 승리야. 약속대로 영혼은 가져갈게." },
    { face: "normal", text: "다시 연구해 보고 와. 언제든 받아 줄테니까." },
  ],
  /** 처음으로 레벨을 깼을 때(결과 카드 전). 영혼이 이미 8이면 받는 양이 3보다 적을 수 있다. 임시 대사 */
  firstClear: [
    { face: "pouty", text: "…이겼네. 제법인걸." },
    {
      face: "normal",
      text: "이제 어떻게 하는지 알았지? 다음 게임도 기대할게!",
    },
  ],
  /** 영혼이 처음으로 0이 됐을 때(어느 레벨이든). 도전에 져서면 결과 카드를 띄운 채 그 위에서, 연습 대국 값을 내서면 대국 시작 전에 */
  firstZero: [
    { face: "normal", text: "어머, 영혼이 떨어졌네?" },
    { face: "confident", text: "한 번 더 지면 어떻게 될까? 기대되지?" },
  ],
  /** 영혼이 처음으로 0 아래로 내려갔을 때(어느 레벨이든, 결과 카드 전). dark가 붙은 줄 동안 화면이 암전된다 */
  firstNegative: [
    {
      face: "confident",
      text: "마지막 남은 영혼까지 바닥났잖아. 이제 끝이야.",
      dark: true,
    },
    { face: "normal", text: "...그런데, 그러면 재미가 없잖아?", dark: true },
    {
      face: "normal",
      text: "영혼을 빌려줄게. 대신, 8개 까지만 빌려줄 거야. 그 이상으로 떨어지면... 그때는 정말 끝.",
      dark: true,
    },
    {
      face: "normal",
      text: "갚을 때까지는 나랑 연습도 못 해. 잘 생각하고 도전하라고.",
    },
  ],
  /** 빚이 한도(−8)를 넘어 게임 오버가 될 때. 암전 속에서 말하고, 끝나면 그대로 GAME OVER 화면 */
  gameOver: [
    { face: "normal", text: "이제 더는 못 빌려줘. 이번 인간은 여기까지인가 보네.", dark: true },
    { face: "confident", text: "영혼 잘 먹었어! 바이바이!", dark: true },
  ],
} satisfies Record<string, TalkLine[]>;

export type TalkId = keyof typeof talks;
