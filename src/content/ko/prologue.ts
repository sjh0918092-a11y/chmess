// 프롤로그 대본. 대사는 순서대로 진행하며, input·choice는 플레이어의 입력을 기다린다.
import type { Face } from "../../ui/laplace";

export type PrologueStep =
  | { face: Face; text: string }
  | { input: string }
  | { choice: string[] };

export const speaker = "라플라스";
export const questionMaxLength = 60;

export const prologue: PrologueStep[] = [
  { face: "normal", text: "어서 와, 기다리고 있었어." },
  { face: "confident", text: "뭘 그렇게 놀란 표정이야?" },
  {
    face: "confident",
    text: "응. 내가 바로 모든 걸 알려준다는 전지의 악마, 라플라스야.",
  },
  { face: "normal", text: "나를 찾아왔다는 건, 알고 싶은 게 있다는 거겠지?" },
  { face: "normal", text: "시시한 게 아니었으면 좋겠네. 뭐든 말해 봐." },
  { input: "알고 싶은 것을 입력하세요:" },
  { face: "normal", text: "뭐...?" },
  { face: "laugh", text: "푸흡... 하하하하하!" },
  {
    face: "laugh",
    text: "모든 걸 아는 악마를 찾아와서 묻는다는 게, 고작 그거야? 예상도 못했네!",
  },
  {
    face: "confident",
    text: "...는 거짓말이었어. 네가 그걸 물을 것도 알았지. 난 모든 걸 아니까.",
  },
  { face: "confident", text: "그래도, 재미있어. 마음에 들어." },
  {
    face: "normal",
    text: "요전에 온 녀석은 시시한 걸 묻길래 잡아먹어 버렸거든.",
  },
  { face: "normal", text: "아무튼, 알려주는 대신 조건이 있어." },
  { face: "confident", text: "내가 준비한 게임에서 나를 모두 이기는 거야." },
  {
    face: "confident",
    text: "‘모든 것을 아는 너를 어떻게 이긴다는 거야? 치사한 놈!’이라고 생각했지?",
  },
  {
    face: "normal",
    text: "그래, 카드나 주사위 놀이로는 네가 나를 절대 이길 수 없어. 나는 숨겨진 카드도, 나올 주사위 눈도 다 알 수 있거든.",
  },
  {
    face: "normal",
    text: "그래서 공평하게, 너도 나처럼 모든 걸 알 수 있는 게임들로 준비했지.",
  },
  { face: "normal", text: "숨겨진 정보도 우연도 없는 게임들 말이야." },
  {
    face: "confident",
    text: "이런 게임들은 이기는 쪽이 처음부터 정해져 있으니, 그쪽을 잡고 나를 이겨 봐.",
  },
  {
    face: "pouty",
    text: "그리고 하나 확실히 해 두면, 공짜는 없어. 나는 악마지 자원봉사자가 아니거든.",
  },
  {
    face: "confident",
    text: "네가 질 때마다, 네 영혼의 일부를 가져갈 거야. 괜찮지?",
  },
  { choice: ["네", "좋아요", "그럼요"] },
  { face: "normal", text: "그럼 계약 성사네! 첫 게임부터 가 볼까?" },
];
