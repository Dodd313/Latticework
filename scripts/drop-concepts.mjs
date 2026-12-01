// 개념과 그 문제를 docs/data/study.json 에서 지운다. 개념을 새 구조로 다시 쓸 때만 쓴다(2026-12-01 소유자 결정: 금융 카드 재작성, 풀이 기록은 남기지 않아도 된다).
// 사용: node scripts/drop-concepts.mjs <id> [<id> ...] [--dry]
// 원칙: 소유자가 다시 쓰기를 승인한 개념만 지운다. 평소의 고침은 extend-cards 의 retire 로 문제만 물린다.
// 앱의 기억 상태와 읽기 표시에 남은 옛 id 는 화면이 보지 않으므로 그대로 둔다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const path = join(root, 'docs/data/study.json');
const raw = readFileSync(path, 'utf8');
const data = JSON.parse(raw);
const dry = process.argv.includes('--dry');
const ids = new Set(process.argv.slice(2).filter((a) => !a.startsWith('--')));
const missing = [...ids].filter((id) => !data.concepts.some((c) => c.id === id));
if (!ids.size || missing.length) {
  console.log(missing.length ? `없는 개념 id: ${missing.join(', ')}. 아무것도 지우지 않았다.` : '지울 개념 id 를 적는다.');
  process.exit(1);
}
const qBefore = data.questions.length;
data.concepts = data.concepts.filter((c) => !ids.has(c.id));
data.questions = data.questions.filter((q) => !ids.has(q.cid));
// 다른 개념이 was 로 가리키던 옛 id 도 걷어 낸다.
for (const c of data.concepts) if (c.was) c.was = c.was.filter((w) => !ids.has(w));
console.log(`개념 ${ids.size}, 문제 ${qBefore - data.questions.length} 지움${dry ? ' (시험, 쓰지 않음)' : ''}`);
if (!dry) writeFileSync(path, JSON.stringify(data) + (raw.endsWith('\n') ? '\n' : ''));
