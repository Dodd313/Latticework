import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { cheerHome, seedOf } from '../cheer';
import { addDays, kstDate, kstHour, todayKST, weekdaysOf } from '../dates';
import { LattiSays, useLattiSay } from '../latti';
import { EASE_OUT, MView, NATIVE_DRIVER, Pulse, Rise, WEB, motionOff, webTween } from '../motion';
import { TabScreen, useNav } from '../nav';
import { quotesFor } from '../quotes';
import { GoalPart, STANDALONE, useGoals, useStore } from '../store';
import { conceptsWithNewQuestions, researchStatus, sectPlan } from '../study';
import { useTheme } from '../theme';
import { Box, DayMark, Icon, IconName, Pill, PrimaryButton, ReadMark, T, Tap, TaskRow } from '../ui';
import { dayQuiz, quizOpen } from './DayQuiz';
import { UnlockBand, useBandValue, useHomeBand } from './UnlockBand';

const WEEK = ['월', '화', '수', '목', '금', '토', '일'];

/** '2026-11-20' → '11월 20일' */
function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${m}월 ${d}일`;
}

// 웹에서만: 쪽 표시 점의 폭과 색이 부드럽게 바뀐다.
const DOT_EASE: any = Platform.OS === 'web' ? { transitionProperty: 'width, background-color', transitionDuration: '200ms' } : null;

/** 큰 따옴표 표식. 글꼴에 기대지 않고 직접 그린다. */
function QuoteMark({ color }: { color: string }) {
  const one = 'M1 14.5C1 8.6 4.2 4.4 10.2 1.6l1.1 2C7.7 5.6 6.1 7.8 6 9.6z';
  return (
    <View aria-hidden style={{ height: 30, justifyContent: 'flex-end', paddingBottom: 6 }}>
      <Svg width={26} height={20} viewBox="0 0 26 20">
        <Path d={one} fill={color} />
        <Circle cx={6} cy={14.5} r={5} fill={color} />
        <Path d={one} fill={color} transform="translate(13 0)" />
        <Circle cx={19} cy={14.5} r={5} fill={color} />
      </Svg>
    </View>
  );
}

/** 한 덩어리의 나가고 들어오는 움직임: 투명도와 가로 위치. */
function useSlide() {
  const op = useRef(new Animated.Value(1)).current;
  const x = useRef(new Animated.Value(0)).current;
  return { op, x, style: { opacity: op, transform: [{ translateX: x }] } };
}

type Slide = ReturnType<typeof useSlide>;

const ease = (v: Animated.Value, toValue: number, duration: number, delay = 0) => Animated.timing(v, { toValue, duration, delay, easing: EASE_OUT, useNativeDriver: NATIVE_DRIVER });

/** 투자자의 문장. 누르면 지금 문장이 왼쪽으로 사라지고 다음 문장이 오른쪽에서 들어온다. */
function QuoteBlock({ today }: { today: string }) {
  const t = useTheme();
  const list = useMemo(() => quotesFor(today), [today]);
  const [i, setI] = useState(0);
  const text = useSlide();
  const by = useSlide();
  const busy = useRef(false);
  const q = list[i % list.length];
  // 웹: 나가기(140ms)와 들어오기(260ms, 이름은 40ms 뒤)를 브라우저에 맡긴다. 문장이 바뀐 장면을 그리기 전에 들어오기를 건다.
  const textRef = useRef<any>(null);
  const byRef = useRef<any>(null);
  const outs = useRef<(Animation | undefined)[]>([]);
  const entering = useRef(false);
  useLayoutEffect(() => {
    if (!WEB || !entering.current) return;
    entering.current = false;
    const frame = (v: number) => ({ opacity: v, transform: `translateX(${12 * (1 - v)}px)` });
    const a = webTween(textRef, { duration: 260, easing: EASE_OUT }, frame);
    const b = webTween(byRef, { duration: 260, easing: EASE_OUT }, frame, { delay: 40 });
    outs.current.forEach((x) => x?.cancel());
    outs.current = [];
    if (!b) busy.current = false;
    else b.anim.onfinish = () => (busy.current = false);
    return () => {
      a?.anim.cancel();
      b?.anim.cancel();
      busy.current = false;
    };
  }, [i]);

  const next = () => {
    if (busy.current) return;
    const step = () => setI((n) => (n + 1) % list.length);
    if (motionOff()) {
      step();
      return;
    }
    // 웹: 문장이 하나뿐이면 바뀌지 않으므로(들어오기가 걸리지 않아 사라진 채 남는다) 움직이지 않는다.
    if (WEB && list.length < 2) return;
    busy.current = true;
    if (WEB) {
      const frame = (v: number) => ({ opacity: 1 - v, transform: `translateX(${-12 * v}px)` });
      const a = webTween(textRef, { duration: 140, easing: EASE_OUT }, frame, { fill: 'forwards' });
      const b = webTween(byRef, { duration: 140, easing: EASE_OUT }, frame, { fill: 'forwards' });
      outs.current = [a?.anim, b?.anim];
      const done = () => {
        entering.current = true;
        step();
      };
      if (a) a.anim.onfinish = done;
      else done();
      return;
    }
    const out = (s: Slide) => Animated.parallel([ease(s.op, 0, 140), ease(s.x, -12, 140)]);
    const into = (s: Slide, delay: number) => Animated.parallel([ease(s.op, 1, 260, delay), ease(s.x, 0, 260, delay)]);
    Animated.parallel([out(text), out(by)]).start(() => {
      step();
      text.x.setValue(12);
      by.x.setValue(12);
      Animated.parallel([into(text, 0), into(by, 40)]).start(() => {
        busy.current = false;
      });
    });
  };

  return (
    <Tap onPress={next} press="none" label={`${q.text} ${q.by}`} style={{ paddingTop: 6, paddingHorizontal: 24, paddingBottom: 18 }}>
      <QuoteMark color={t.p.blue200} />
      <MView ref={textRef} style={WEB ? null : text.style}>
        <T s={19} w="600" lh={29 / 19} c={t.body} style={{ letterSpacing: -0.4 }}>
          {q.text}
        </T>
      </MView>
      <MView ref={byRef} style={[{ marginTop: 12, paddingRight: 96 }, WEB ? null : by.style]}>
        <T s={14} w="600" c={t.sub} style={{ letterSpacing: 0 }}>
          {q.by}
        </T>
      </MView>
      <View aria-hidden style={{ position: 'absolute', right: 24, bottom: 24, flexDirection: 'row', gap: 4 }}>
        {list.map((_, k) => (
          <View key={k} style={[DOT_EASE, { width: k === i ? 12 : 5, height: 5, borderRadius: 3, backgroundColor: k === i ? t.sub : t.p.grey300 }]} />
        ))}
      </View>
    </Tap>
  );
}

const HINT_KEY = 'lw.installHint.v1';

/** 자체 주소를 사파리 탭으로 열었을 때만 한 번 보인다. */
function InstallHint() {
  const t = useTheme();
  const g = globalThis as any;
  const installed = !!g.navigator?.standalone || !!g.matchMedia?.('(display-mode: standalone)')?.matches;
  const [hidden, setHidden] = useState<boolean>(() => {
    try {
      return g.localStorage?.getItem(HINT_KEY) === '1';
    } catch {
      return false;
    }
  });
  if (!STANDALONE || installed || hidden) return null;
  const close = () => {
    setHidden(true);
    try {
      g.localStorage?.setItem(HINT_KEY, '1');
    } catch {
      // 저장을 못 해도 이번에는 닫는다.
    }
  };
  return (
    <Box style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12 }}>
      <T s={16} w="600" style={{ flexShrink: 1 }}>
        홈 화면에 추가
      </T>
      <Tap onPress={close} label="안내 닫기" style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 10, backgroundColor: t.blueWeak, justifyContent: 'center' }}>
        <T s={15} w="600" c={t.blueText}>
          확인
        </T>
      </Tap>
    </Box>
  );
}

/** 불러오는 동안의 자리 */
function Placeholder() {
  const t = useTheme();
  return (
    <Box>
      <Pulse style={{ gap: 14 }}>
        <View style={{ width: 72, height: 20, borderRadius: 6, backgroundColor: t.p.grey100 }} />
        <View style={{ height: 40, borderRadius: 12, backgroundColor: t.p.grey100 }} />
        <View style={{ width: '72%', height: 40, borderRadius: 12, backgroundColor: t.p.grey100 }} />
      </Pulse>
    </Box>
  );
}

const PART: Record<GoalPart['key'], { name: string; icon: IconName }> = {
  news: { name: '뉴스', icon: 'news' },
  voc: { name: '영단어', icon: 'word' },
  read: { name: '일일 학습', icon: 'note' },
  lat: { name: 'Latticework', icon: 'lattice' },
  num: { name: '수리', icon: 'calc' },
};

/**
 * 밀림 회복 띠(해결 4, 2026-11-27 소유자 결정). 쉬고 돌아와 밀린 복습이 하루 예산을 넘은 날, 그날 기록의 recover 가 켜진다.
 * 새 항목은 멈추고 예산의 1.5배까지 기억이 약한 것부터 풀어, 며칠에 나눠 갚는다.
 */
function RecoverBand() {
  const t = useTheme();
  const { studyData, study } = useStore();
  const today = todayKST();
  const rec = study.days[today];
  const info = useMemo(() => {
    if (!studyData || !rec?.recover) return null;
    let due = 0;
    let days = 1;
    // 며칠은 구역마다 따로 세어 가장 오래 걸리는 구역을 따른다(합으로 나누면 짧게 나온다).
    for (const k of ['lat', 'voc'] as const) {
      if (!rec.recover[k]) continue;
      const p = sectPlan(studyData, study, today, k);
      due += p.due;
      days = Math.max(days, Math.ceil(p.due / Math.max(1, p.cap)));
    }
    if (due === 0) return null;
    return { due, days };
  }, [studyData, study, rec, today]);
  if (!info) return null;
  return (
    <View accessible accessibilityLabel={`밀린 복습 ${info.due}개를 ${info.days}일에 나눠 풀어요`} style={{ backgroundColor: t.orangeWeak, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 8 }}>
      <T s={14} w="700" c={t.orangeText} lh={20 / 14}>
        {`쉬는 동안 밀린 복습 ${info.due}개`}
      </T>
      <T s={13} w="500" c={t.orangeText} lh={19 / 13}>
        {info.days > 1 ? `${info.days}일에 나눠 풀어요. 그동안 새 항목은 잠시 멈춰요.` : '오늘 조금 더 풀어 갚아요. 새 항목은 내일부터 다시 들어와요.'}
      </T>
    </View>
  );
}

/**
 * 해금 띠. useHomeBand 는 화면이 보이는지(ShownCtx)를 구독하므로, 탭을 바꾸거나 안쪽 화면을 여닫을 때마다 바뀐다.
 * 홈 전체가 아니라 이 작은 자리만 다시 그리게 따로 둔다(렉 개선, 2026-11-27).
 */
function HomeBandSlot() {
  const band = useHomeBand();
  return band ? <UnlockBand key={band.item.id} band={band} /> : null;
}

/** 흐린 점선(일일 학습과 나머지 과제 사이) */
function DashLine() {
  const t = useTheme();
  return (
    <View aria-hidden style={{ height: 9, justifyContent: 'center' }}>
      <Svg width="100%" height={2}>
        <Line x1={0} y1={1} x2="100%" y2={1} stroke={t.p.grey300} strokeWidth={1.2} strokeDasharray="3 5" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/**
 * 수리 아래의 Research 줄(2026-11-24 소유자 결정). 분석 중인 기업의 사실 복습이다. 선택 과제라 하루 목표(오늘 n/m)에 들지 않는다.
 * 오른쪽에 오늘 복습할 사실 수(없으면 아직 안 본 사실 수)를 보인다. 누르면 기업 고르기 화면.
 */
function ResearchRow() {
  const t = useTheme();
  const nav = useNav();
  const { researchData, study } = useStore();
  const today = todayKST();
  const info = useMemo(() => {
    if (!researchData?.companies.length) return null;
    let due = 0;
    let fresh = 0;
    let toRead = 0;
    for (const c of researchData.companies) {
      const s = researchStatus(researchData, study, c.id, today);
      due += s.due;
      fresh += s.total - s.seen;
      toRead += s.toRead;
    }
    const names = researchData.companies.map((c) => c.ticker).join(', ');
    // 문제는 일일 학습에서 대상 카드를 읽은 다음 날부터 열린다. 열린 문제가 없으면 읽을 카드 수를 보인다.
    return { names, aside: due > 0 ? `복습 ${due}` : fresh > 0 ? `새 문제 ${fresh}` : toRead > 0 ? `읽을 카드 ${toRead}` : '모두 봄', hot: due > 0 };
  }, [researchData, study, today]);
  if (!info) return null;
  return (
    <Tap press="soft" onPress={() => nav.push({ name: 'research' })} label="Research 열기">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.layer, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="search" size={22} color={t.ink} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T s={16} w="600" lines={1}>
            Research
          </T>
          <T s={13} w="500" c={t.mute} lines={1} style={{ marginTop: 1 }}>
            {info.names} · 선택
          </T>
        </View>
        <T s={14} w="600" c={info.hot ? t.orangeText : t.mute} mono lines={1}>
          {info.aside}
        </T>
        <Icon name="chev" size={16} color={t.p.grey400} />
      </View>
    </Tap>
  );
}

export function TodayScreen() {
  const t = useTheme();
  const nav = useNav();
  const { days, user, status, studyData, study } = useStore();
  const goals = useGoals();
  const { today, parts, streak } = goals;
  const day = days[0];
  const todayDay = day && day.date === today ? day : undefined;
  const doneCount = parts.filter((p) => p.complete).length;
  const allDone = parts.length > 0 && doneCount === parts.length;

  const tint: Record<GoalPart['key'], { color: string; ink: string; bg: string }> = {
    news: { color: t.blue, ink: t.blueText, bg: t.blueWeak },
    voc: { color: t.purple, ink: t.purple, bg: t.purpleWeak },
    // 일일 학습(새 개념 읽기)은 Latticework 의 첫 단계라 같은 색
    read: { color: t.green, ink: t.greenText, bg: t.greenWeak },
    lat: { color: t.green, ink: t.greenText, bg: t.greenWeak },
    num: { color: t.orange, ink: t.orangeText, bg: t.orangeWeak },
  };

  const open = (key: GoalPart['key']) => {
    if (key === 'news') nav.push({ name: 'news' });
    else if (key === 'num') nav.push({ name: 'num', start: true }); // 수리는 다른 과제처럼 누르면 바로 문제(할당을 채웠으면 추가 학습)
    else if (key === 'read') nav.push({ name: 'read' });
    else nav.push({ name: 'study', sect: key });
  };

  // 이어서 하기: 아직 안 끝난 첫 과제. 뉴스는 안 읽은 첫 기사를 바로 연다.
  const next = parts.find((p) => !p.complete);
  const goNext = () => {
    if (!next) return;
    if (next.key === 'news') {
      const unread = todayDay?.articles.find((a) => !user.read[a.id]);
      if (unread) nav.push({ name: 'article', id: unread.id });
      else nav.push({ name: 'news' });
    } else if (next.key === 'num') nav.push({ name: 'num', start: true });
    else open(next.key);
  };

  // 저녁 퀴즈: 열렸고 기사를 다 읽었거나, 이미 다 풀었을 때만 뉴스 카드 아래에 둔다.
  const quiz = dayQuiz(todayDay);
  const quizAnswers = quiz ? (user.quiz[quiz.id] ?? {}) : {};
  const quizTotal = quiz?.questions.length ?? 0;
  const quizAnswered = quiz ? quiz.questions.filter((_, i) => quizAnswers[String(i)] !== undefined).length : 0;
  const quizCorrect = quiz ? quiz.questions.filter((q, i) => quizAnswers[String(i)] === q.answer).length : 0;
  const quizDone = !!quiz && quizAnswered === quizTotal;
  const allRead = !!todayDay && todayDay.articles.every((a) => !!user.read[a.id]);
  const showQuiz = !!quiz && (quizDone || (quizOpen(today) && allRead));

  // 오늘 카드 머리 아래의 Latti 한 줄. 숫자와 이름은 모두 오늘 기록에서 온다.
  const rec = study.days[today];
  const solvedToday = rec ? rec.lat + rec.voc + (rec.extra ?? 0) : 0;
  const readToday = todayDay ? todayDay.articles.filter((a) => !!user.read[a.id]).length : 0;
  const hourKST = kstHour();
  // 할당을 넘겨 더 푼 문제 수(영단어, Latticework, 수리)
  const extraToday = goals.extraOf(today);
  const numStarted = (parts.find((p) => p.key === 'num')?.done ?? 0) > 0;
  const homeCtx = useMemo(() => {
    const yesterday = addDays(today, -1);
    const tomorrow = addDays(today, 1);
    const latPart = parts.find((p) => p.key === 'lat');
    const vocPart = parts.find((p) => p.key === 'voc');
    let latDue = 0;
    let vocDue = 0;
    let dueName: string | undefined;
    let lastName: string | undefined;
    let lastAt = '';
    let nextName: string | undefined;
    let yName: string | undefined;
    if (studyData) {
      const grown = conceptsWithNewQuestions(studyData, study);
      for (const c of studyData.concepts) {
        const card = study.cards[c.id];
        if (!card) continue;
        if (card.due <= today || grown.has(c.id)) {
          latDue += 1;
          dueName ??= c.name;
        }
        if (kstDate(card.last) === today && card.last > lastAt) {
          lastAt = card.last;
          lastName = c.name;
          if (card.due === tomorrow) nextName = c.name;
        }
        if (card.first === yesterday) yName ??= c.name;
      }
      for (const v of studyData.vocab) {
        const card = study.cards[v.id];
        if (card && card.due <= today) vocDue += 1;
      }
    }
    if (!latPart || latPart.complete) latDue = 0;
    if (!vocPart || vocPart.complete) vocDue = 0;
    const started = doneCount > 0 || solvedToday > 0 || readToday > 0 || numStarted;
    const quota = allDone ? (extraToday > 0 ? 'extra' : 'done') : started ? 'partial' : 'none';
    const newsToday = todayDay ? todayDay.articles.length - readToday : 0;
    return {
      quota,
      solved: solvedToday,
      read: readToday,
      doneParts: doneCount,
      totalParts: parts.length,
      extra: extraToday,
      streak,
      newsToday,
      latDue,
      vocDue,
      hour: hourKST,
      // 이름: 처음이면 오늘 다시 나올 개념, 하는 중이면 마지막에 푼 개념, 다 했으면 내일 다시 나올 개념
      concept: quota === 'none' ? (latDue > 0 ? dueName : undefined) : quota === 'partial' ? lastName : nextName,
      yConcept: yName,
    };
  }, [today, parts, study, studyData, doneCount, allDone, solvedToday, readToday, extraToday, numStarted, streak, todayDay, hourKST]);
  const home = useLattiSay(
    ['home', 'greet'],
    homeCtx,
    parts.length > 0 && !(STANDALONE && !studyData) ? `home:${today}:${doneCount}:${allDone}` : null,
    () => cheerHome({ doneParts: doneCount, totalParts: parts.length, solvedToday, readToday, streakDays: streak, allDone, hourKST, seed: seedOf(today, 'home', doneCount, allDone) }),
  );
  // 해금 띠가 떠 있는 동안은 이 줄을 숨긴다(한 화면에 한 줄).
  const quiet = !!useBandValue();
  const homeLine = quiet ? null : home.text;

  const monday = weekdaysOf(today)[0];
  const week = WEEK.map((label, i) => {
    const date = addDays(monday, i);
    const st = date > today ? ('future' as const) : goals.statusOf(date);
    return { label, date, st, extra: goals.extraOf(date), isToday: date === today };
  });
  const weekDone = week.filter((d) => d.st === 'done').length;

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginRight: -8 }}>
      <Pill label="연속" value={`${streak}일`} hot={goals.status === 'done'} a11yLabel={`연속 ${streak}일`} />
      <Tap onPress={() => nav.push({ name: 'settings' })} label="설정" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="gear" size={22} color={t.mute} bold />
      </Tap>
    </View>
  );

  const loading = status === 'loading' && !day;

  return (
    <TabScreen title="Latticework" brand right={header} top={<QuoteBlock today={today} />}>
      <HomeBandSlot />
      <InstallHint />
      {loading ? (
        <Placeholder />
      ) : (
        <>
          {parts.length > 0 ? (
            <Rise delay={40}>
              <Box title="오늘" aside={`${doneCount}/${parts.length}`}>
                {homeLine && home.latti ? (
                  <LattiSays text={homeLine} size={28} bubble="s" delay={220} style={{ marginTop: 4, marginBottom: 8 }} />
                ) : homeLine ? (
                  <T s={15} w="600" lh={22.5 / 15} c={allDone ? t.blueText : t.deck} style={{ marginTop: -2, marginBottom: 6 }}>
                    {homeLine}
                  </T>
                ) : null}
                <RecoverBand />
                {parts.map((p) => (
                  <React.Fragment key={p.key}>
                    <TaskRow
                      name={PART[p.key].name}
                      value={p.complete ? p.total : p.done}
                      of={p.total}
                      color={tint[p.key].color}
                      icon={PART[p.key].icon}
                      iconColor={tint[p.key].ink}
                      iconBg={tint[p.key].bg}
                      onPress={() => open(p.key)}
                      a11yLabel={`${PART[p.key].name} 열기`}
                      doneLabel={p.key === 'news' ? undefined : p.key === 'read' ? '더 읽기' : '추가 학습'}
                    />
                    {/* 일일 학습은 맨 위에 두고, 나머지 과제와 흐린 점선으로 나눈다 */}
                    {p.key === 'read' && parts.length > 1 ? <DashLine /> : null}
                  </React.Fragment>
                ))}
                <ResearchRow />
                {!allDone && next ? <PrimaryButton label="이어서 하기" onPress={goNext} style={{ marginTop: 10 }} /> : null}
              </Box>
            </Rise>
          ) : STANDALONE && !studyData ? (
            <Placeholder />
          ) : null}

          <Rise delay={100}>
            {todayDay ? (
              <Box title="오늘의 뉴스" aside={shortDate(todayDay.date)}>
                {todayDay.articles.map((a) => {
                  const read = !!user.read[a.id];
                  return (
                    <Tap key={a.id} onPress={() => nav.push({ name: 'article', id: a.id })} label={`${a.title} 읽기`} press="soft" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12 }}>
                      <ReadMark read={read} />
                      <T s={17} w="600" lh={1.5} c={read ? t.sub : t.ink} style={{ flex: 1 }}>
                        {a.title}
                      </T>
                    </Tap>
                  );
                })}
                {showQuiz && quiz ? (
                  <Tap onPress={() => nav.push({ name: 'quiz', date: todayDay.date })} label="저녁 퀴즈 풀기" press="soft" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12 }}>
                    <ReadMark read={quizDone} />
                    <T s={17} w="600" lh={1.5} c={quizDone ? t.sub : t.ink} style={{ flex: 1 }}>
                      저녁 퀴즈
                    </T>
                    <T s={15} w="600" lh={25.5 / 15} c={quizDone ? t.greenText : t.mute} mono>
                      {quizDone ? quizCorrect : quizAnswered}/{quizTotal}
                    </T>
                  </Tap>
                ) : null}
              </Box>
            ) : (
              <Box title="오늘의 뉴스" aside={day ? shortDate(day.date) : undefined} chevron={!!day} onPress={day ? () => nav.push({ name: 'news' }) : undefined} label="뉴스 열기" style={{ paddingBottom: 14 }} />
            )}
          </Rise>

          <Rise delay={160}>
            <Box title="이번 주" aside={`${weekDone}/7`} chevron onPress={() => nav.setTab('archive')} label={`이번 주 ${weekDone}/7`}>
              <View style={{ marginTop: 6, gap: 6 }}>
                <View style={{ flexDirection: 'row' }}>
                  {week.map((d) => (
                    <View key={d.date} style={{ flex: 1, alignItems: 'center' }}>
                      <T s={12} w={d.isToday ? '700' : '600'} c={d.isToday ? t.ink : t.mute} lh={1.5}>
                        {d.label}
                      </T>
                    </View>
                  ))}
                </View>
                <View style={{ flexDirection: 'row' }}>
                  {week.map((d) => (
                    <View key={d.date} style={{ flex: 1, alignItems: 'center' }}>
                      <DayMark variant="week" status={d.st} label={d.label} today={d.isToday} extra={d.extra} a11yLabel={`${d.label}요일${d.st === 'done' ? ' 완료' : ''}`} />
                    </View>
                  ))}
                </View>
              </View>
            </Box>
          </Rise>
        </>
      )}
    </TabScreen>
  );
}
