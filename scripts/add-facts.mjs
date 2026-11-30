// Research 대상 카드와 그 문제를 docs/data/research.json 에 더한다. 수집함 처리가 기업 분석의 새 내용을 넣을 때 쓴다.
// 2026-11-30 소유자 결정: 대상 중심. 분석에 나온 "것"(등급, 가격지표, 가격평가기관, 자료 출처, 기업, 광산, 지표, 시장, 용어)마다 카드 하나와 문제 2~4개.
// 카드는 일일 학습에서 먼저 읽고, 이해했어요를 누른 다음 날부터 문제가 Research 에 나온다(앱이 처리한다).
// 사용: node scripts/add-facts.mjs <입력.json> [--dry]
// 입력 모양: { "added": "YYYY-MM-DD", "companies": [기업], "entities": [대상], "retire": [{ "id", "why" }] }
//   기업: { id(영어 소문자), name, ticker, ko?, sector?, note?, since? }. 처음 분석하는 기업만 넣는다. 이미 있는 id 는 건너뛴다.
//   대상: { key, co, type, name, en?, def, traits(1~4), use, relation?, asOf?, src[{ title, url }], links?, questions[{ q, a, o(오답 3개), w }], replaces? }
//     type: research.json 의 types(grade, index, agency, source, company, asset, metric, market, term).
//     name: 한글 이름이면 en(영어 이름)을 꼭 둔다. 약어는 "약어 (풀네임)" 꼴.
//     def: 그것이 무엇인지 한두 문장. traits: 구별되는 특징. use: 분석에서의 쓰임(이것으로 어떤 질문에 답하나, 어떤 자료를 얻나).
//     relation: 이 기업과의 관계(분석에 적힌 내용 그대로, 공시로 확인한 것). asOf: 바뀌는 값(광산 상태, 점유율)의 기준일.
//     src: 바깥 출처(공시, 기관 문서). 하나 이상. 본문과 문제에는 출처 경로를 쓰지 않는다(ops/CLAUDE.md 1).
//     questions: 2~4개. 카드 글만으로 풀 수 있어야 한다. 의견, 목록 번호, 공부 경로를 묻지 않는다.
//     replaces: 내용이 바뀐 대상이면 옛 대상 id. 옛 대상과 그 문제는 지우지 않고 retired 로 물린다(새 카드는 다시 읽는다).
//   retire: 더는 묻지 않을 옛 문제나 대상의 id 와 이유. 지우지 않는다(풀이 기록이 그 id 를 쓴다).
// 검사에 하나라도 걸리면 아무것도 쓰지 않고 1 로 끝난다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { entityTexts, factTexts, problemsOf } from './content-rules.mjs';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const path = join(root, 'docs/data/research.json');
const raw = readFileSync(path, 'utf8');
const data = JSON.parse(raw);
data.entities ??= [];
const concepts = new Set(JSON.parse(readFileSync(join(root, 'docs/data/study.json'), 'utf8')).concepts.map((c) => c.id));
const input = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const dry = process.argv.includes('--dry');
const problems = [];
const bad = (where, why) => problems.push(`${where}: ${why}`);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const slug = (k) => String(k ?? '').toLowerCase().replace(/[_\s.]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
if (!DATE.test(String(input.added ?? ''))) bad('입력', 'added 는 YYYY-MM-DD');
if (input.items?.length) bad('입력', 'items(예전 사실 형식)는 더 받지 않는다. entities 로 넣는다');

const cos = new Map(data.companies.map((c) => [c.id, c]));
const addCo = [];
for (const c of input.companies ?? []) {
  if (cos.has(c.id)) continue;
  if (!/^[a-z0-9-]+$/.test(c.id ?? '')) bad(`기업 ${c.id}`, 'id 는 영어 소문자, 숫자, 하이픈');
  if (!c.name || !c.ticker) bad(`기업 ${c.id}`, 'name 과 ticker 가 있어야 한다');
  for (const t of [c.name, c.ko, c.sector, c.note]) for (const why of problemsOf(t)) bad(`기업 ${c.id}`, `${why} :: ${String(t).slice(0, 40)}`);
  cos.set(c.id, c);
  addCo.push({ id: c.id, name: c.name, ticker: c.ticker, ko: c.ko, sector: c.sector, note: c.note, since: c.since ?? input.added });
}

const entIds = new Set(data.entities.map((e) => e.id));
const entById = new Map(data.entities.map((e) => [e.id, e]));
const factIds = new Set(data.facts.map((f) => f.id));
const retire = new Map();
const addE = [];
const addF = [];
for (const [i, it] of (input.entities ?? []).entries()) {
  const key = slug(it.key);
  const where = `대상 ${i + 1} ${key || it.name || ''}`;
  if (!key) bad(where, 'key 가 없다');
  if (!cos.has(it.co)) bad(where, `없는 기업 ${it.co}`);
  if (!data.types?.[it.type]) bad(where, `모르는 종류 ${it.type} (research.json 의 types)`);
  const id = `rse-${it.co}-${key}`;
  if (entIds.has(id)) bad(where, `이미 있는 대상 id ${id}. 내용이 바뀌었으면 새 key 와 replaces 로 넣는다`);
  entIds.add(id);
  if (!it.name || !it.def) bad(where, 'name 과 def 가 있어야 한다');
  if (/[가-힣]/.test(it.name ?? '') && !/\(.+\)/.test(it.name ?? '') && !it.en) bad(where, `한글 이름 ${it.name} 에 영어 이름(en)이 없다`);
  if (!Array.isArray(it.traits) || it.traits.length < 1 || it.traits.length > 4) bad(where, '특징은 1~4개');
  if (!it.use) bad(where, 'use(분석에서의 쓰임)가 없다');
  if (it.asOf && !DATE.test(it.asOf)) bad(where, 'asOf 는 YYYY-MM-DD');
  const src = (it.src ?? []).filter((s) => s && s.title && /^https?:\/\//.test(s.url ?? ''));
  if (!src.length) bad(where, '바깥 출처(src, 주소가 있는 것)가 하나 이상 있어야 한다');
  for (const l of it.links ?? []) if (!concepts.has(l)) bad(where, `없는 개념 id ${l}`);
  for (const [k, t] of entityTexts(it)) for (const why of problemsOf(t)) bad(where, `${k}: ${why} :: ${t.slice(0, 40)}`);
  const qs = it.questions ?? [];
  if (qs.length < 2 || qs.length > 4) bad(where, `문제는 2~4개(지금 ${qs.length})`);
  qs.forEach((q, j) => {
    const qw = `${where} 문제 ${j + 1}`;
    if (!q.q || !q.a || !q.w) bad(qw, 'q, a, w 가 있어야 한다');
    if (!Array.isArray(q.o) || q.o.length !== 3) bad(qw, '오답은 3개');
    else if (new Set([q.a, ...q.o]).size !== 4) bad(qw, '정답과 오답 4개가 서로 달라야 한다');
    for (const [k, t] of factTexts(q)) for (const why of problemsOf(t)) bad(qw, `${k}: ${why} :: ${t.slice(0, 40)}`);
    let fid;
    let n = j + 1;
    do fid = `rs-${it.co}-${key}-${n++}`; while (factIds.has(fid));
    factIds.add(fid);
    addF.push({ id: fid, co: it.co, group: it.type, entity: id, q: q.q, a: q.a, o: q.o, w: q.w, asOf: it.asOf ?? input.added, added: input.added, links: it.links ?? [] });
  });
  if (it.replaces) {
    const old = entById.get(it.replaces);
    if (!old || old.co !== it.co) bad(where, `바꿀 옛 대상 ${it.replaces} 가 그 기업에 없다`);
    else if (old.retired) bad(where, `${it.replaces} 는 이미 물린 대상이다`);
    else retire.set(it.replaces, `${id} 로 바뀜`);
  }
  addE.push({ id, co: it.co, type: it.type, name: it.name, ...(it.en ? { en: it.en } : {}), def: it.def, traits: it.traits, use: it.use, ...(it.relation ? { relation: it.relation } : {}), ...(it.asOf ? { asOf: it.asOf } : {}), src: src.map((s) => ({ title: s.title, url: s.url })), links: it.links ?? [], added: input.added, ...(it.replaces ? { replaces: it.replaces } : {}) });
}
const factById = new Map(data.facts.map((f) => [f.id, f]));
for (const r of input.retire ?? []) {
  if (!r.why) bad(`물리기 ${r.id}`, '이유가 없다');
  if (!entById.has(r.id) && !factById.has(r.id)) bad(`물리기 ${r.id}`, '없는 대상이나 문제 id');
  else retire.set(r.id, r.why);
}
if (problems.length) {
  console.log(`검사 실패 ${problems.length}건. 아무것도 쓰지 않았다.`);
  for (const p of problems) console.log(` - ${p}`);
  process.exit(1);
}
let retiredN = 0;
for (const e of data.entities) if (retire.has(e.id) && !e.retired) (e.retired = true), retiredN++;
// 물린 대상의 문제도 함께 물린다.
const goneEnt = new Set(data.entities.filter((e) => e.retired).map((e) => e.id));
for (const f of data.facts) if (!f.retired && (retire.has(f.id) || (f.entity && goneEnt.has(f.entity)))) (f.retired = true), retiredN++;
data.companies.push(...JSON.parse(JSON.stringify(addCo)));
data.entities.push(...addE);
data.facts.push(...addF);
data.version = Math.max(2, data.version ?? 1);
data.updatedAt = input.added;
console.log(`기업 ${addCo.length}, 대상 ${addE.length}, 문제 ${addF.length}, 물린 것 ${retiredN}${dry ? ' (시험, 쓰지 않음)' : ''}`);
if (!dry) writeFileSync(path, JSON.stringify(data) + (raw.endsWith('\n') ? '\n' : ''));
