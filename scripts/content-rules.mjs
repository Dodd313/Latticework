// 앱 학습 내용의 글 규칙 검사(ops/CLAUDE.md 1, 3, 6). add-cards, extend-cards, add-facts, check-content 가 함께 쓴다.
// 공부 경로(강의, 노트, 일지, 수집함, 원자료, 메모, 소유자, 날짜와 기록)를 가리키는 말과 줄표, 화살표, 주소를 찾는다.

/** [정규식, 이유] 목록. 단일지수모형의 '일지', 소유자산의 '소유자' 처럼 낱말 일부로 들어간 경우는 피한다. */
export const STUDY_PATH = [
  [/강의/, '"강의" 는 공부 경로다. 학문의 말로 쓴다'],
  [/(?<!단)일지/, '"일지" 는 공부 경로다. 사실 자체를 묻는다'],
  [/노트(?!북)/, '"노트" 는 공부 경로다'],
  [/수집함/, '"수집함" 은 공부 경로다'],
  [/원자료/, '"원자료" 는 공부 경로다'],
  [/메모/, '"메모" 는 공부 경로다'],
  [/소유자(?!산|권|는 주주)/, '"소유자" 는 앱 주인을 가리키는 말이라 쓰지 않는다'],
  [/기록(에서|에 따르면|한 바)/, '"기록에서" 는 공부 경로다'],
  [/자료(에서|에 따르면)/, '"자료에 따르면" 은 공부 경로다. 출처 기관이나 법을 이름으로 쓴다'],
  [/\d{1,2}\/\d{1,2}\s*(일지|기록|메모|노트|기준|자료)/, '공부한 날짜를 붙이지 않는다'],
  [/\d{1,2}월\s*\d{1,2}일\s*(일지|기록|메모|노트|자료)/, '공부한 날짜를 붙이지 않는다'],
];
export const FORM = [
  [/[—⇒→]|->/, '줄표나 화살표'],
  [/https?:\/\//, '주소는 src 에만'],
];

/** 글 하나를 검사해 걸린 이유들을 돌려준다. */
export function problemsOf(text) {
  if (!text || typeof text !== 'string') return [];
  const out = [];
  for (const [re, why] of [...STUDY_PATH, ...FORM]) if (re.test(text)) out.push(why);
  return out;
}

/** 카드(입력 형식이든 study.json 형식이든)의 본문 글들. [필드 이름, 글] */
export function cardTexts(c) {
  const card = c.card ?? c;
  const out = [];
  const add = (k, v) => v && out.push([k, v]);
  add('name', c.name);
  add('def', card.def);
  (card.traits ?? []).forEach((t, i) => add(`traits[${i}]`, t));
  add('measure', card.measure);
  (card.contrast ?? []).forEach((x, i) => (add(`contrast[${i}].with`, x?.with), add(`contrast[${i}].diff`, x?.diff)));
  add('example', card.example);
  add('analogy', card.analogy);
  (card.sections ?? []).forEach((sc, i) => {
    add(`sections[${i}].title`, sc.title);
    (sc.items ?? []).forEach((t, j) => add(`sections[${i}].items[${j}]`, t));
  });
  (card.sub ?? []).forEach((sb, i) => {
    add(`sub[${i}].name`, sb.name);
    add(`sub[${i}].def`, sb.def);
    (sb.traits ?? []).forEach((t, j) => add(`sub[${i}].traits[${j}]`, t));
  });
  return out;
}

/** 문제 하나의 글들 */
export function questionTexts(q) {
  const out = [];
  for (const k of ['q', 'pre', 'h', 'w']) if (q[k]) out.push([k, q[k]]);
  (q.o ?? []).forEach((o, i) => out.push([`o[${i}]`, o]));
  return out;
}

/** Research 사실 하나의 글들 */
export function factTexts(f) {
  const out = [];
  for (const k of ['q', 'a', 'w']) if (f[k]) out.push([k, f[k]]);
  (f.o ?? []).forEach((o, i) => out.push([`o[${i}]`, o]));
  return out;
}

/** Research 대상 카드 하나의 글들 */
export function entityTexts(e) {
  const out = [];
  for (const k of ['name', 'def', 'use', 'relation']) if (e[k]) out.push([k, e[k]]);
  (e.traits ?? []).forEach((t, i) => out.push([`traits[${i}]`, t]));
  return out;
}

/**
 * 금융 실무 카드의 절 제목(2026-12-01 소유자 결정). 카드의 sections 는 이 제목만 쓴다.
 * "답하는 질문", "바뀌는 규칙", "두려워하는 것" 같은 추상적이고 비전문적인 말을 막기 위해 목록으로 묶는다.
 */
export const SECTION_TITLES = [
  '사업 구조', '자금 조달', '자산 운용', '수익 구조', '규제와 제약', '주요 리스크', '거래 상대방', '이해상충',
  '셀사이드 관점', '바이사이드 관점', '주요 지표', '데이터 출처', '최근 제도 변화',
  '거래 절차', '참가자별 역할', '수수료와 보수', '위험 부담', '운영상 쟁점', '시장 참가자', '실무 활용', '유의점',
];

/** 문제와 보기에 조문 번호, 시행령 항호를 쓰지 않는다(2026-12-01). 법령 근거는 카드의 src 에만 둔다. */
export const LAW_REF = [
  [/제\s?\d+조(의\d+)?/, '조문 번호는 문제에 쓰지 않는다. 법이 정한 행동과 결과를 묻는다'],
  [/시행령|감독규정 제/, '시행령, 규정의 항호는 문제에 쓰지 않는다'],
  [/(CFA|한국은행|금융위원회)\s?(설명|기준)(으로는|에 따르면|상)/, '출처 머리말로 문제를 시작하지 않는다'],
];
export function lawRefProblems(text) {
  if (!text || typeof text !== 'string') return [];
  return LAW_REF.filter(([re]) => re.test(text)).map(([, why]) => why);
}
