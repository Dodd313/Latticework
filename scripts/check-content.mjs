// 앱 자료 전체(docs/data/study.json 의 카드와 문제, docs/data/research.json 의 대상 카드와 문제)를 ops/CLAUDE.md 규칙으로 훑는다.
// 사용: node scripts/check-content.mjs   걸린 곳이 있으면 목록을 찍고 1 로 끝난다. 물린 문제(retired)는 보지 않는다.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTION_TITLES, cardTexts, entityTexts, factTexts, lawRefProblems, problemsOf, questionTexts } from './content-rules.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const study = JSON.parse(readFileSync(join(root, 'docs/data/study.json'), 'utf8'));
const research = JSON.parse(readFileSync(join(root, 'docs/data/research.json'), 'utf8'));
const found = [];
const check = (where, pairs) => {
  for (const [k, t] of pairs) for (const why of problemsOf(t)) found.push(`${where} ${k}: ${why} :: ${t.slice(0, 60)}`);
};
for (const c of study.concepts) if (c.card) check(`개념 ${c.id}`, cardTexts(c));
for (const q of study.questions) if (!q.retired) check(`문제 ${q.id}`, questionTexts(q));
// 조문 번호와 시행령 항호는 문제에 쓰지 않는다(2026-12-01). 2026-12-01 뒤에 넣은 문제부터 본다(그 전 문제는 금융 재작성으로 지웠다).
for (const q of study.questions) if (!q.retired && (q.added ?? '') >= '2026-12-01') for (const [k, t] of questionTexts(q)) for (const why of lawRefProblems(t)) found.push(`문제 ${q.id} ${k}: ${why} :: ${t.slice(0, 60)}`);
for (const c of study.concepts) for (const sc of c.card?.sections ?? []) if (!SECTION_TITLES.includes(sc.title)) found.push(`개념 ${c.id} 절 제목 "${sc.title}" 은 정해진 용어가 아니다`);
for (const e of research.entities ?? []) if (!e.retired) check(`대상 ${e.id}`, entityTexts(e));
for (const f of research.facts) if (!f.retired) check(`문제 ${f.id}`, factTexts(f));
for (const x of found) console.log(` - ${x}`);
console.log(`규칙에 걸린 곳 ${found.length}`);
process.exit(found.length ? 1 : 0);
