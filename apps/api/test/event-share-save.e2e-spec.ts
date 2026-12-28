import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  api,
  auth,
  createTestApp,
  devLogin,
  resetDb,
  type Session,
  type TestApp,
} from './helpers.js';

/**
 * (#587) 공유받은 일정을 내 달력에 담기 (api.md 2.10, D-309). 링크를 만드는 사람 앨리스, 팀원 밥, 팀 밖에서 담는 캐럴과 데이브.
 * 2027-01 이후 날짜는 지금 이후라 "지난 회차" 에 걸리지 않는다
 */
describe('일정 공유 담기 (e2e, #587)', () => {
  let app: TestApp;
  let prisma: PrismaService;
  let alice: Session;
  let bob: Session;
  let carol: Session;
  let dave: Session;
  let groupId: number;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDb(app);
    alice = await devLogin(app, '앨리스');
    bob = await devLogin(app, '밥');
    carol = await devLogin(app, '담는캐럴');
    dave = await devLogin(app, '담는데이브');
    const team = await api(app)
      .post('/v1/groups')
      .set(auth(alice))
      .send({ name: '저녁 모임' })
      .expect(201);
    groupId = team.body.data.id;
    await api(app)
      .post('/v1/groups/join')
      .set(auth(bob))
      .send({ code: team.body.data.inviteCode })
      .expect(200);
  });

  afterAll(async () => {
    await resetDb(app);
    await app.close();
  });

  const events = () => `/v1/groups/${groupId}/events`;

  async function createEvent(extra: Record<string, unknown> = {}) {
    const res = await api(app)
      .post(events())
      .set(auth(alice))
      .send({
        title: '저녁 약속',
        startsAt: '2027-01-09T19:00:00+09:00',
        endsAt: '2027-01-09T21:00:00+09:00',
        allDay: false,
        ...extra,
      })
      .expect(201);
    return res.body.data as { id: number; publicCode: string };
  }

  async function share(eventId: number, occurrence?: string) {
    const res = await api(app)
      .post(`${events()}/${eventId}/share`)
      .set(auth(alice))
      .send(occurrence ? { occurrence } : {})
      .expect(201);
    return res.body.data.token as string;
  }

  const save = (who: Session, token: string) =>
    api(app).post(`/v1/event-shares/${token}/save`).set(auth(who));
  const saved = async (who: Session, token: string) =>
    (await save(who, token).expect(200)).body.data as {
      groupId: number;
      groupCode: string;
      eventCode: string;
      created: boolean;
    };
  const viewer = async (token: string, who?: Session) =>
    (
      await api(app)
        .get(`/v1/event-shares/${token}`)
        .set(who ? auth(who) : {})
        .expect(200)
    ).body.data.viewer;

  const personalOf = async (who: Session) =>
    (
      await prisma.membership.findFirstOrThrow({
        where: { userId: who.userId, group: { type: 'PERSONAL' } },
        select: { group: { select: { id: true, publicCode: true } } },
      })
    ).group;
  const copiesOf = async (who: Session) =>
    prisma.event.findMany({
      where: { groupId: (await personalOf(who)).id },
      include: { participants: true },
      orderBy: { id: 'asc' },
    });

  const news = async (who: Session, version = '?v=2') =>
    (
      await api(app)
        .get(`/v1/groups/${groupId}/news${version}`)
        .set(auth(who))
        .expect(200)
    ).body.data.items as Record<string, unknown>[];
  const savedNews = async (who: Session) =>
    (await news(who)).filter((item) => item.type === 'EVENT_SAVED');
  const unread = async (who: Session) =>
    (
      await api(app).get('/v1/groups').set(auth(who)).expect(200)
    ).body.data.find((g: { id: number }) => g.id === groupId)
      .unreadNewsCount as number;
  const seen = (who: Session) =>
    api(app).post(`/v1/groups/${groupId}/news/seen`).set(auth(who)).expect(200);

  it('로그인해야 담는다', async () => {
    const token = await share((await createEvent()).id);
    await api(app).post(`/v1/event-shares/${token}/save`).expect(401);
    expect(await prisma.eventShareSave.count()).toBe(0);
  });

  it('제목, 시각, 종일만 옮긴 한 번짜리 사본: 메모, 장소, 색, 반복 없음, 참여자와 등록자는 나', async () => {
    const original = await createEvent({
      memo: '비밀 메모',
      color: '#F2994A',
      place: { text: '합정 그 집' },
      participants: [alice.userId, bob.userId],
    });
    const token = await share(original.id);
    const result = await saved(carol, token);
    const personal = await personalOf(carol);
    const copies = await copiesOf(carol);
    expect(result).toEqual({
      groupId: personal.id,
      groupCode: personal.publicCode,
      eventCode: copies[0].publicCode,
      created: true,
    });
    expect(copies).toHaveLength(1);
    expect(copies[0]).toMatchObject({
      title: '저녁 약속',
      startsAt: new Date('2027-01-09T10:00:00.000Z'),
      endsAt: new Date('2027-01-09T12:00:00.000Z'),
      allDay: false,
      memo: null,
      color: null,
      placeId: null,
      placeQuery: null,
      placeText: null,
      repeat: null,
      creatorId: carol.userId,
      allMembers: false,
      participants: [{ userId: carol.userId }],
    });
    // 합류는 아니다
    expect(
      await prisma.membership.count({
        where: { userId: carol.userId, groupId },
      }),
    ).toBe(0);
    // 담은 시각은 지금 (원시 SQL 로 넣은 값이 시간대로 밀리지 않는다)
    const row = await prisma.eventShareSave.findFirstOrThrow();
    expect(Math.abs(row.createdAt.getTime() - Date.now())).toBeLessThan(60_000);
  });

  it('다시 담으면 있는 사본. 미리보기 viewer.saved 는 담은 사람에게만', async () => {
    const token = await share((await createEvent()).id);
    expect(await viewer(token, carol)).toEqual({ member: false, saved: null });
    const first = await saved(carol, token);
    const second = await saved(carol, token);
    expect(second).toEqual({ ...first, created: false });
    expect(await copiesOf(carol)).toHaveLength(1);
    expect(await viewer(token, carol)).toEqual({
      member: false,
      saved: { groupCode: first.groupCode, eventCode: first.eventCode },
    });
    expect(await viewer(token, dave)).toEqual({ member: false, saved: null });
    expect(await viewer(token)).toEqual({ member: false, saved: null });
  });

  it('동시에 담아도 일정은 하나', async () => {
    const token = await share((await createEvent()).id);
    const results = await Promise.all(
      [1, 2, 3, 4].map(() => saved(carol, token)),
    );
    expect(results.filter((r) => r.created)).toHaveLength(1);
    expect(new Set(results.map((r) => r.eventCode)).size).toBe(1);
    expect(await copiesOf(carol)).toHaveLength(1);
    expect(await prisma.eventShareSave.count()).toBe(1);
  });

  it('사본을 지우면 다시 담을 수 있고, 그때 동시에 담아도 하나', async () => {
    const token = await share((await createEvent()).id);
    const first = await saved(carol, token);
    const personal = await personalOf(carol);
    const [copy] = await copiesOf(carol);
    await api(app)
      .delete(`/v1/groups/${personal.id}/events/${copy.id}`)
      .set(auth(carol))
      .expect(200);
    expect(await viewer(token, carol)).toEqual({ member: false, saved: null });

    const results = await Promise.all([1, 2, 3].map(() => saved(carol, token)));
    expect(results.filter((r) => r.created)).toHaveLength(1);
    expect(results[0].eventCode).not.toBe(first.eventCode);
    expect(await copiesOf(carol)).toHaveLength(1);
    expect(await prisma.eventShareSave.count()).toBe(1);
  });

  it('사본 삭제를 되돌리면 담기 행이 다시 이어져 두 번 생기지 않는다', async () => {
    const token = await share((await createEvent()).id);
    const first = await saved(carol, token);
    const personal = await personalOf(carol);
    const [copy] = await copiesOf(carol);
    const removed = await api(app)
      .delete(`/v1/groups/${personal.id}/events/${copy.id}`)
      .set(auth(carol))
      .expect(200);
    await api(app)
      .post(
        `/v1/groups/${personal.id}/event-deletions/${removed.body.data.deletionId}/restore`,
      )
      .set(auth(carol))
      .expect(200);
    expect(await saved(carol, token)).toEqual({ ...first, created: false });
    expect(await copiesOf(carol)).toHaveLength(1);
  });

  it('원본을 고치거나 지워도 사본은 그대로. 지웠다 되돌리면 담기 기록도 돌아온다', async () => {
    const original = await createEvent();
    const token = await share(original.id);
    await saved(carol, token);
    await api(app)
      .patch(`${events()}/${original.id}`)
      .set(auth(alice))
      .send({
        title: '바뀐 약속',
        startsAt: '2027-01-10T19:00:00+09:00',
        endsAt: '2027-01-10T21:00:00+09:00',
      })
      .expect(200);
    const kept = {
      title: '저녁 약속',
      startsAt: new Date('2027-01-09T10:00:00.000Z'),
    };
    expect(await copiesOf(carol)).toMatchObject([kept]);

    const removed = await api(app)
      .delete(`${events()}/${original.id}`)
      .set(auth(alice))
      .expect(200);
    expect(await copiesOf(carol)).toMatchObject([kept]);
    await save(carol, token).expect(404);
    await api(app)
      .post(
        `${events().replace('/events', '/event-deletions')}/${removed.body.data.deletionId}/restore`,
      )
      .set(auth(alice))
      .expect(200);
    expect((await saved(carol, token)).created).toBe(false);
    expect(await copiesOf(carol)).toHaveLength(1);
    expect(await savedNews(alice)).toHaveLength(1);
  });

  it('없는 토큰, 끊김, 만료, 숨긴 일정, 숨긴 팀, 취소한 회차는 404 EVENT_SHARE_NOT_FOUND', async () => {
    const gone = async (token: string) => {
      const res = await save(carol, token).expect(404);
      expect(res.body.error.code).toBe('EVENT_SHARE_NOT_FOUND');
    };
    await gone('A'.repeat(22));

    const revoked = await createEvent();
    const revokedToken = await share(revoked.id);
    await api(app)
      .delete(`${events()}/${revoked.id}/share`)
      .set(auth(alice))
      .expect(200);
    await gone(revokedToken);

    const expiredToken = await share((await createEvent()).id);
    await prisma.eventShare.update({
      where: { token: expiredToken },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await gone(expiredToken);

    const series = await createEvent({ repeat: 'WEEKLY' });
    const cancelled = await share(series.id, '2027-01-16');
    await api(app)
      .delete(`${events()}/${series.id}?occurrence=2027-01-16&scope=this`)
      .set(auth(alice))
      .expect(200);
    await gone(cancelled);

    const hidden = await createEvent();
    const hiddenToken = await share(hidden.id);
    await prisma.event.update({
      where: { id: hidden.id },
      data: { hiddenAt: new Date(), hiddenReason: '신고' },
    });
    await gone(hiddenToken);

    const inHiddenGroup = await share((await createEvent()).id);
    await prisma.group.update({
      where: { id: groupId },
      data: { hiddenAt: new Date(), hiddenReason: '신고' },
    });
    await gone(inHiddenGroup);
    expect(await copiesOf(carol)).toHaveLength(0);
  });

  it('반복 공유는 그 회차의 지금 값 하나만', async () => {
    const series = await createEvent({ repeat: 'WEEKLY' });
    const token = await share(series.id, '2027-01-16');
    await api(app)
      .patch(`${events()}/${series.id}?occurrence=2027-01-16&scope=this`)
      .set(auth(alice))
      .send({
        title: '이번 주만 변경',
        startsAt: '2027-01-17T12:00:00+09:00',
        endsAt: '2027-01-17T13:00:00+09:00',
      })
      .expect(200);
    await saved(carol, token);
    expect(await copiesOf(carol)).toMatchObject([
      {
        title: '이번 주만 변경',
        startsAt: new Date('2027-01-17T03:00:00.000Z'),
        repeat: null,
      },
    ]);
  });

  it('종일 일정과 담는 사람의 기본 알림 (D-304)', async () => {
    await api(app)
      .patch('/v1/me/default-reminders')
      .set(auth(carol))
      .send({ timed: 'HOUR_1', allDay: 'DAY_BEFORE_0900' })
      .expect(200);
    const allDay = await createEvent({
      startsAt: '2027-01-09T00:00:00+09:00',
      endsAt: '2027-01-11T00:00:00+09:00',
      allDay: true,
    });
    await saved(carol, await share(allDay.id));
    await saved(carol, await share((await createEvent()).id));
    expect(await copiesOf(carol)).toMatchObject([
      {
        allDay: true,
        startsAt: new Date('2027-01-08T15:00:00.000Z'),
        endsAt: new Date('2027-01-10T15:00:00.000Z'),
        reminder: 'DAY_BEFORE_0900',
        remindAt: new Date('2027-01-08T00:00:00.000Z'),
      },
      {
        allDay: false,
        reminder: 'HOUR_1',
        remindAt: new Date('2027-01-09T09:00:00.000Z'),
      },
    ]);
  });

  it('새 소식은 링크를 만든 사람에게만, 담은 사람의 이름과 번호 없이 수만', async () => {
    const original = await createEvent();
    const token = await share(original.id);
    await seen(alice);
    await seen(bob);
    await saved(carol, token);
    await saved(dave, token);

    const [item, ...rest] = await savedNews(alice);
    expect(rest).toEqual([]);
    const latest = await prisma.eventShareSave.findFirstOrThrow({
      orderBy: { createdAt: 'desc' },
    });
    expect(item).toEqual({
      kind: 'ACTIVITY',
      id: (await prisma.eventShare.findFirstOrThrow()).id,
      type: 'EVENT_SAVED',
      actor: null,
      anniversaryId: null,
      payload: {
        count: 2,
        title: '저녁 약속',
        startsAt: '2027-01-09T10:00:00.000Z',
        endsAt: '2027-01-09T12:00:00.000Z',
        allDay: false,
        eventCode: original.publicCode,
        occurrence: null,
      },
      createdAt: latest.createdAt.toISOString(),
      isNew: true,
    });
    // 목록 어디에도 담은 사람의 이름과 번호가 없다
    const body = JSON.stringify(await news(alice));
    expect(body).not.toContain('담는');
    expect(body).not.toMatch(
      new RegExp(`"userId":(${carol.userId}|${dave.userId})[,}]`),
    );
    expect(await savedNews(bob)).toEqual([]);
    // v=2 가 아니면 예전 응답 그대로
    expect(JSON.stringify(await news(alice, ''))).not.toContain('EVENT_SAVED');
  });

  it('안 읽은 수는 담긴 공유 줄 수만큼, 읽으면 0, 다시 담기만으로는 늘지 않는다', async () => {
    const first = await share((await createEvent()).id);
    const second = await share((await createEvent()).id);
    await seen(alice);
    await seen(bob);
    expect(await unread(alice)).toBe(0);
    await saved(carol, first);
    await saved(dave, first);
    await saved(carol, second);
    expect(await unread(alice)).toBe(2);
    expect((await savedNews(alice)).filter((item) => item.isNew)).toHaveLength(
      2,
    );
    expect(await unread(bob)).toBe(0);
    await seen(alice);
    expect(await unread(alice)).toBe(0);
    await saved(carol, first);
    expect(await unread(alice)).toBe(0);
    expect((await savedNews(alice)).map((item) => item.isNew)).toEqual([
      false,
      false,
    ]);
  });

  it('끊긴 링크의 담기도 보이고, 탈퇴하면 수가 줄고, 숨긴 일정은 빠진다', async () => {
    const original = await createEvent();
    const token = await share(original.id);
    await saved(carol, token);
    await saved(dave, token);
    await api(app)
      .delete(`${events()}/${original.id}/share`)
      .set(auth(alice))
      .expect(200);
    expect(await savedNews(alice)).toMatchObject([{ payload: { count: 2 } }]);
    await api(app).delete('/v1/me').set(auth(dave)).expect(200);
    expect(await savedNews(alice)).toMatchObject([{ payload: { count: 1 } }]);
    await prisma.event.update({
      where: { id: original.id },
      data: { hiddenAt: new Date(), hiddenReason: '신고' },
    });
    expect(await savedNews(alice)).toEqual([]);
  });

  it('팀에 다시 들어오기 전과 30일 전의 담기는 줄도 배지도 없다', async () => {
    const token = await share((await createEvent()).id);
    await saved(carol, token);
    await prisma.membership.updateMany({
      where: { groupId, userId: alice.userId },
      data: {
        joinedAt: new Date(Date.now() - 90 * 86_400_000),
        lastSeenAt: new Date(Date.now() - 90 * 86_400_000),
      },
    });
    expect(await savedNews(alice)).toHaveLength(1);
    await prisma.eventShareSave.updateMany({
      data: { createdAt: new Date(Date.now() - 31 * 86_400_000) },
    });
    const before = await unread(alice);
    expect(await savedNews(alice)).toEqual([]);
    await prisma.eventShareSave.deleteMany();
    expect(await unread(alice)).toBe(before);
  });
});
