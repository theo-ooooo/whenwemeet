import { addDays, kstDate } from '../src/events/recurrence.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PushScheduler } from '../src/push/push.scheduler.js';
import { FakeExpo } from './fake-expo.js';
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
 * (#588) 오늘 일정 아침 알림 e2e (설계 5-10, D-311). 실제 MySQL + 가짜 Expo.
 * 시계는 `PushScheduler.tick(now)` 로 넘긴다
 */
describe('오늘 일정 아침 알림 (e2e, #588)', () => {
  const fake = new FakeExpo();
  let app: TestApp;
  let prisma: PrismaService;
  let scheduler: PushScheduler;
  let minji: Session;
  let jihun: Session;
  let team: { id: number; publicCode: string };

  const MINJI_TOKEN = 'ExponentPushToken[minji-ios]';
  const JIHUN_TOKEN = 'ExponentPushToken[jihun-android]';
  /** 실제 지금 만든 행이 하루 청소(30일)에 안 걸리는 가까운 날 */
  const DAY = addDays(kstDate(new Date()), 3);
  const at = (time: string, days = 0) =>
    new Date(`${addDays(DAY, days)}T${time}+09:00`);

  const registerDevice = (
    session: Session,
    token: string,
    platform: 'IOS' | 'ANDROID',
  ) =>
    api(app)
      .put('/v1/me/push-devices')
      .set(auth(session))
      .send({ token, platform, appVersion: '1.3.0' })
      .expect(200);

  const settings = (session: Session, body: Record<string, unknown>) =>
    api(app)
      .patch('/v1/me/notification-settings')
      .set(auth(session))
      .send(body);

  const createTeam = async (session: Session, name: string) =>
    (
      await api(app)
        .post('/v1/groups')
        .set(auth(session))
        .send({ name })
        .expect(201)
    ).body.data as { id: number; publicCode: string; inviteCode: string };

  const createEvent = async (
    session: Session,
    groupId: number,
    title: string,
    time: string,
    extra: Record<string, unknown> = {},
    days = 0,
  ) => {
    const res = await api(app)
      .post(`/v1/groups/${groupId}/events`)
      .set(auth(session))
      .send({
        title,
        startsAt: at(time, days).toISOString(),
        endsAt: new Date(at(time, days).getTime() + 3_600_000).toISOString(),
        participants: 'ALL',
        allDay: false,
        ...extra,
      })
      .expect(201);
    // 팀원 변경 알림은 이 테스트의 대상이 아니다
    await prisma.pushNotification.updateMany({
      where: { kind: { not: 'MORNING' }, status: 'PENDING' },
      data: { status: 'SKIPPED' },
    });
    return res.body.data as { id: number };
  };

  const rows = () =>
    prisma.pushNotification.findMany({
      where: { kind: 'MORNING' },
      orderBy: { id: 'asc' },
    });
  const morningMessages = () =>
    fake.messages.filter((m) => m.data.kind === 'MORNING');

  beforeAll(async () => {
    await fake.start();
    process.env.EXPO_PUSH_URL = fake.url;
    app = await createTestApp();
    prisma = app.get(PrismaService);
    scheduler = app.get(PushScheduler);
  });

  afterAll(async () => {
    await resetDb(app);
    await app.close();
    await fake.stop();
  });

  beforeEach(async () => {
    await resetDb(app);
    fake.reset();
    minji = await devLogin(app, '민지');
    jihun = await devLogin(app, '지훈');
    const created = await createTeam(minji, '우리');
    team = created;
    await api(app)
      .post('/v1/groups/join')
      .set(auth(jihun))
      .send({ code: created.inviteCode })
      .expect(200);
    await registerDevice(minji, MINJI_TOKEN, 'IOS');
    await registerDevice(jihun, JIHUN_TOKEN, 'ANDROID');
    await prisma.pushNotification.updateMany({
      where: { status: 'PENDING' },
      data: { status: 'SKIPPED' },
    });
  });

  it('기본 꺼짐: 일정이 있어도 예약하지 않는다', async () => {
    const res = await api(app)
      .get('/v1/me/notification-settings')
      .set(auth(minji))
      .expect(200);
    expect(res.body.data).toMatchObject({
      morning: false,
      morningTime: '08:00',
    });
    await createEvent(minji, team.id, '저녁', '19:00:00');
    await scheduler.tick(at('08:00:00'));
    expect(await rows()).toHaveLength(0);
    expect(morningMessages()).toHaveLength(0);
  });

  it('일정 없는 날은 보내지 않는다 (CANCELLED)', async () => {
    await settings(minji, { morning: true }).expect(200);
    await createEvent(minji, team.id, '내일 약속', '19:00:00', {}, 1);
    await scheduler.tick(at('08:00:00'));
    expect((await rows()).map((r) => r.status)).toEqual(['CANCELLED']);
    expect(morningMessages()).toHaveLength(0);
  });

  it('여러 팀(개인 달력 포함)을 한 통으로. 알림 끈 팀, 숨긴 팀은 빠지고 내가 참여자가 아닌 일정도 넣는다', async () => {
    await settings(minji, { morning: true }).expect(200);
    const personal = await prisma.group.findFirstOrThrow({
      where: {
        type: 'PERSONAL',
        memberships: { some: { userId: minji.userId } },
      },
    });
    const muted = await createTeam(minji, '끈 팀');
    const hidden = await createTeam(minji, '숨긴 팀');
    await createEvent(jihun, team.id, '저녁', '19:00:00', {
      participants: [jihun.userId],
    });
    await createEvent(minji, personal.id, '병원', '09:30:00');
    await createEvent(minji, muted.id, '끈 일정', '10:00:00');
    await createEvent(minji, hidden.id, '숨긴 일정', '11:00:00');
    await api(app)
      .patch(`/v1/groups/${muted.id}/me`)
      .set(auth(minji))
      .send({ notify: false })
      .expect(200);
    await prisma.group.update({
      where: { id: hidden.id },
      data: { hiddenAt: new Date() },
    });

    await scheduler.tick(at('08:00:00'));

    const [row] = await rows();
    expect(row).toMatchObject({
      status: 'DISPATCHED',
      dedupeKey: `M:${minji.userId}:${DAY}`,
      groupId: null,
      scheduledAt: at('08:00:00'),
    });
    expect(row.payload).toEqual({
      title: '오늘 일정 2개',
      subtitle: null,
      body: '오전 9:30 병원, 오후 7:00 저녁',
      url: `/upcoming?team=${personal.publicCode}`,
      expiration: Math.floor(at('00:00:00', 1).getTime() / 1000),
    });
    expect(morningMessages().map((m) => m.to)).toEqual([MINJI_TOKEN]);
  });

  it('반복 회차는 넣고 취소한 회차는 뺀다', async () => {
    await settings(minji, { morning: true }).expect(200);
    await createEvent(
      minji,
      team.id,
      '운동',
      '07:00:00',
      { repeat: 'WEEKLY' },
      -7,
    );
    const study = await createEvent(
      minji,
      team.id,
      '스터디',
      '20:00:00',
      { repeat: 'WEEKLY' },
      -7,
    );
    await api(app)
      .delete(`/v1/groups/${team.id}/events/${study.id}`)
      .query({ scope: 'this', occurrence: DAY })
      .set(auth(minji))
      .expect(200);
    await prisma.pushNotification.updateMany({
      where: { status: 'PENDING' },
      data: { status: 'SKIPPED' },
    });
    await scheduler.tick(at('08:00:00'));
    expect((await rows())[0].payload).toMatchObject({
      title: '오늘 일정 1개',
      subtitle: '우리',
      body: '오전 7:00 운동',
    });
  });

  it('받는 시각을 바꿔도 하루 한 번', async () => {
    await settings(minji, { morning: true, morningTime: '07:30' }).expect(200);
    await createEvent(minji, team.id, '저녁', '19:00:00');
    await scheduler.tick(at('07:30:00'));
    expect(morningMessages()).toHaveLength(1);
    const res = await settings(minji, { morningTime: '09:00' }).expect(200);
    expect(res.body.data).toMatchObject({
      morning: true,
      morningTime: '09:00',
    });
    await scheduler.tick(at('09:00:00'));
    expect(await rows()).toHaveLength(1);
    expect(morningMessages()).toHaveLength(1);
  });

  it('40분 멈췄다 켜져도 보내고, 1시간이 넘으면 그날은 보내지 않는다', async () => {
    await settings(minji, { morning: true }).expect(200);
    await createEvent(minji, team.id, '저녁', '19:00:00');
    await createEvent(minji, team.id, '다음 저녁', '19:00:00', {}, 1);
    await scheduler.tick(at('07:50:00'));
    await scheduler.tick(at('08:40:00'));
    expect((await rows()).map((r) => r.status)).toEqual(['DISPATCHED']);
    expect(morningMessages()).toHaveLength(1);

    await scheduler.tick(at('07:50:00', 1));
    await scheduler.tick(at('09:00:01', 1));
    expect(await rows()).toHaveLength(1);
    expect(morningMessages()).toHaveLength(1);
  });

  it('잘못된 시각은 400 이고 같이 보낸 토글도 저장하지 않는다', async () => {
    for (const morningTime of ['04:30', '12:00', '08:15', '8:00', 480, null]) {
      const res = await settings(minji, {
        morning: true,
        morningTime,
      }).expect(400);
      expect(res.body.error.details[0].field).toBe('morningTime');
    }
    const res = await api(app)
      .get('/v1/me/notification-settings')
      .set(auth(minji))
      .expect(200);
    expect(res.body.data).toMatchObject({
      morning: false,
      morningTime: '08:00',
    });
  });

  it('기기가 여러 대면 모두 받고, 예약 뒤에 끄면 보내지 않는다', async () => {
    await registerDevice(minji, 'ExponentPushToken[minji-pad]', 'IOS');
    await settings(minji, { morning: true }).expect(200);
    await settings(jihun, { morning: true }).expect(200);
    await createEvent(minji, team.id, '저녁', '19:00:00');
    await scheduler.tick(at('08:00:00'));
    expect(
      morningMessages()
        .map((m) => m.to)
        .sort(),
    ).toEqual(
      [MINJI_TOKEN, 'ExponentPushToken[minji-pad]', JIHUN_TOKEN].sort(),
    );
    expect(morningMessages().find((m) => m.to === JIHUN_TOKEN)?.title).toBe(
      '[우리] 오늘 일정 1개',
    );

    fake.reset();
    await createEvent(minji, team.id, '다음', '19:00:00', {}, 1);
    await prisma.pushNotification.create({
      data: {
        kind: 'MORNING',
        dedupeKey: `M:${jihun.userId}:${addDays(DAY, 1)}`,
        scheduledAt: at('08:00:00', 1),
      },
    });
    await settings(jihun, { morning: false }).expect(200);
    await scheduler.tick(at('08:00:00', 1));
    expect(
      (await rows()).filter((r) => r.scheduledAt > at('00:00:00', 1)),
    ).toMatchObject([{ status: 'CANCELLED' }, { status: 'DISPATCHED' }]);
    expect(
      morningMessages()
        .map((m) => m.to)
        .sort(),
    ).toEqual([MINJI_TOKEN, 'ExponentPushToken[minji-pad]'].sort());
  });
});
