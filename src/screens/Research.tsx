// Research: 분석 중인 기업을 고르는 화면(2026-11-24 소유자 결정). 홈의 수리 아래 줄에서 연다.
// 기업을 누르면 그 기업의 문제(StudyScreen sect 'rs')로 간다. 2026-11-30 부터 대상 중심: 등급, 가격지표, 기관, 광산 같은 대상 카드를
// 일일 학습에서 먼저 읽고, 이해했어요를 누른 다음 날부터 그 대상의 문제가 열린다. 자료는 docs/data/research.json.
import React, { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { todayKST } from '../dates';
import { Rise } from '../motion';
import { BackBar, useNav } from '../nav';
import { useStore } from '../store';
import { ResearchCompany, liveEntities, researchStatus } from '../study';
import { useTheme } from '../theme';
import { Box, EmptyState, Icon, T, Tap } from '../ui';

export function ResearchScreen() {
  const t = useTheme();
  const { researchData } = useStore();
  const companies = researchData?.companies ?? [];
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <BackBar label="홈" bg={t.bg} />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ paddingTop: 8, paddingBottom: 12, paddingHorizontal: 20, gap: 4 }}>
          <T s={26} w="700" lh={1.35} role="heading" level={1}>
            Research
          </T>
          <T s={15} w="500" c={t.mute} lh={22 / 15}>
            분석에 나오는 등급, 가격지표, 기관, 광산을 일일 학습에서 카드로 읽고, 다음 날부터 문제로 익힙니다. 문제 풀이는 하루 목표에 들지 않아요.
          </T>
        </View>
        <View style={{ paddingHorizontal: 12, gap: 12 }}>
          {companies.length === 0 ? (
            <EmptyState title="분석 중인 기업이 없어요" body="기업 분석을 수집함에 넣으면 다음 날 아침에 생겨요." />
          ) : (
            companies.map((c, i) => (
              <Rise key={c.id} delay={40 + i * 60}>
                <CompanyCard c={c} />
              </Rise>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function CompanyCard({ c }: { c: ResearchCompany }) {
  const t = useTheme();
  const nav = useNav();
  const { researchData, study } = useStore();
  const today = todayKST();
  const info = useMemo(() => {
    if (!researchData) return null;
    const s = researchStatus(researchData, study, c.id, today);
    // 종류(등급과 제품, 가격지표, 광산 등)별 대상 카드 수. 자료 순서대로.
    const kinds: [string, number][] = [];
    for (const e of liveEntities(researchData, c.id)) {
      const name = researchData.types?.[e.type] ?? e.type;
      const g = kinds.find((x) => x[0] === name);
      if (g) g[1]++;
      else kinds.push([name, 1]);
    }
    return { ...s, kinds };
  }, [researchData, study, c.id, today]);
  if (!info) return null;
  const cells: [string, string, boolean][] = [
    ['열린 문제', `${info.total}개`, false],
    ['익힌 것', `${info.seen}개`, false],
    ['오늘 복습', `${info.due}개`, info.due > 0],
  ];
  const canSolve = info.total > 0;
  const label = !canSolve ? (info.toRead > 0 ? '일일 학습에서 카드 읽기' : '내일 문제가 열려요') : info.due > 0 ? `복습 ${info.due}개 풀기` : info.seen < info.total ? '새 문제 풀기' : '다시 풀기';
  const go = () => (canSolve ? nav.push({ name: 'study', sect: 'rs', focus: c.id }) : info.toRead > 0 ? nav.push({ name: 'read' }) : undefined);
  const wait = [info.toRead > 0 ? `읽을 카드 ${info.toRead}개` : null, info.tomorrow > 0 ? `내일 열릴 문제 ${info.tomorrow}개` : null].filter(Boolean).join(' · ');
  return (
    <Tap press="soft" onPress={go} label={`${c.name} ${label}`}>
      <Box>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: t.layer, alignItems: 'center', justifyContent: 'center' }}>
            <T s={13} w="700" mono>
              {c.ticker}
            </T>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T s={18} w="700" lines={1} lh={26 / 18}>
              {c.name}
            </T>
            <T s={13} w="500" c={t.mute} lines={1} lh={18 / 13}>
              {[c.ko, c.sector].filter(Boolean).join(' · ')}
            </T>
          </View>
          <Icon name="chev" size={18} color={t.p.grey400} />
        </View>
        {c.note ? (
          <T s={14} c={t.sub} lh={21 / 14} style={{ marginTop: 12 }}>
            {c.note}
          </T>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {cells.map(([a, b, hot]) => (
            <View key={a} style={{ flex: 1, backgroundColor: t.layer, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 }}>
              <T s={12} w="600" c={t.mute} lh={17 / 12}>
                {a}
              </T>
              <T s={17} w="700" c={hot ? t.orangeText : t.ink} mono lines={1} lh={24 / 17} style={{ marginTop: 2 }}>
                {b}
              </T>
            </View>
          ))}
        </View>
        {info.kinds.length ? (
          <T s={13} c={t.mute} lh={19 / 13} style={{ marginTop: 12 }}>
            {`카드 ${info.kinds.map(([g, n]) => `${g} ${n}`).join(' · ')}`}
          </T>
        ) : null}
        {wait ? (
          <T s={13} w="600" c={t.orangeText} lh={19 / 13} style={{ marginTop: 4 }}>
            {wait}
          </T>
        ) : null}
        <View style={{ marginTop: 14, height: 48, borderRadius: 14, backgroundColor: canSolve || info.toRead > 0 ? t.blue : t.layer, alignItems: 'center', justifyContent: 'center' }}>
          <T s={16} w="700" c={canSolve || info.toRead > 0 ? '#fff' : t.mute}>
            {label}
          </T>
        </View>
      </Box>
    </Tap>
  );
}
