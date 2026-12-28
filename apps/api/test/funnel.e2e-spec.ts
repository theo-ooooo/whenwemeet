import { AdminStatsClock } from '../src/admin/admin-stats.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  api,
  auth,
  createTestApp,
  devLogin,
  freezeDateForTest,
  resetDb,
  type Session,
  type TestApp,
} from './helpers.js';

/** (#585) 초대 깔때기 (api.md 2.19, 2.20, D-307) */
describe('초대 깔때기 (e2e, #585)', () => {
  let app: TestApp;
  let prisma: PrismaService;

  const rows = async () =>
    (await prisma.funnelDaily.findMany({ orderBy: { step: 'asc' } })).map(
      (r) => ({ ...r, day: r.day.toISOString().slice(0, 10) }),
    );

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await resetDb(app);
    await app.close();
  });

  describe('POST /funnel', () => {
    beforeEach(() => resetDb(app));

    it('비로그인 요청은 KST 날짜의 합계를 올린다', async () => {
      // 2027-01-10 00:30 KST
      freezeDateForTest('2027-01-09T15:30:00.000Z');
      for (const step of ['VIEW', 'VIEW', 'LOGIN']) {
        const res = await api(app)
          .post('/v1/funnel')
          .send({ source: 'INVITE', step })
          .expect(200);
        expect(res.body.data).toEqual({ ok: true });
      }
      expect(await rows()).toEqual([
        { day: '2027-01-10', source: 'INVITE', step: 'VIEW', count: 2 },
        { day: '2027-01-10', source: 'INVITE', step: 'LOGIN', count: 1 },
      ]);
    });

    it('로그인한 요청은 200 이지만 세지 않는다. 틀린 토큰은 비로그인으로 센다', async () => {
      const user = await devLogin(app, '로그인함');
      const body = { source: 'WELCOME', step: 'VIEW' };
      await api(app).post('/v1/funnel').set(auth(user)).send(body).expect(200);
      expect(await rows()).toEqual([]);
      await api(app)
        .post('/v1/funnel')
        .set({ Authorization: 'Bearer wrong' })
        .send(body)
        .expect(200);
      expect(await rows()).toMatchObject([{ count: 1 }]);
    });

    it('모르는 값, 빠진 값, 더 실은 값은 400', async () => {
      for (const body of [
        { source: 'KAKAO', step: 'VIEW' },
        { source: 'INVITE', step: 'JOIN' },
        { source: 'INVITE' },
        { source: 'INVITE', step: 'VIEW', userId: 1 },
      ])
        await api(app).post('/v1/funnel').send(body).expect(400);
      expect(await rows()).toEqual([]);
    });

    it('행이 없을 때 동시에 20번 들어와도 모두 성공하고 합계는 20', async () => {
      const results = await Promise.all(
        Array.from({ length: 20 }, () =>
          api(app)
            .post('/v1/funnel')
            .send({ source: 'EVENT_SHARE', step: 'VIEW' }),
        ),
      );
      expect(results.map((r) => r.status)).toEqual(Array(20).fill(200));
      expect(await rows()).toMatchObject([{ count: 20 }]);
    });

    it('IP 당 1분 60번', async () => {
      const limited = await createTestApp({ rateLimit: {} });
      try {
        const send = () =>
          api(limited)
            .post('/v1/funnel')
            .send({ source: 'INVITE', step: 'VIEW' });
        for (let i = 0; i < 60; i++) await send().expect(200);
        await send().expect(429);
      } finally {
        await limited.close();
      }
    });
  });

  describe('GET /admin/stats 의 funnel', () => {
    /** 2027-01-10 12:00 KST. 7일 첫날은 01-04 KST = 01-03 15:00 UTC */
    const NOW = Date.parse('2027-01-10T03:00:00.000Z');
    const HOUR = 3600_000;
    let now = NOW;
    let admin: Session;

    const at = (iso: string) => new Date(iso);
    const plus = (base: Date, hours: number) =>
      new Date(base.getTime() + hours * HOUR);

    const person = async (name: string, createdAt: Date) => {
      const session = await devLogin(app, name);
      await prisma.user.update({
        where: { id: session.userId },
        data: { createdAt },
      });
      return session;
    };
    const team = async (name: string) =>
      (
        await prisma.group.create({
          data: { type: 'TEAM', name, publicCode: name.padEnd(8, 'x') },
        })
      ).id;
    const joined = (
      user: Session,
      groupId: number,
      createdAt: Date,
      via?: 'EVENT_SHARE',
    ) =>
      prisma.groupActivity.create({
        data: {
          groupId,
          type: 'MEMBER_JOINED',
          actorId: user.userId,
          actorName: user.nickname,
          payload: via ? { via } : undefined,
          createdAt,
        },
      });
    const added = (
      user: Session,
      groupId: number,
      createdAt: Date,
      action: 'CREATED' | 'UPDATED' = 'CREATED',
    ) =>
      prisma.eventLog.create({
        data: {
          groupId,
          actorId: user.userId,
          action,
          title: '일정',
          startsAt: createdAt,
          endsAt: plus(createdAt, 1),
          allDay: false,
          createdAt,
        },
      });
    const funnel = async () => {
      now += 60_000;
      const res = await api(app)
        .get('/v1/admin/stats')
        .set(auth(admin))
        .expect(200);
      return res.body.data.funnel;
    };

    beforeAll(async () => {
      app.get(AdminStatsClock).now = () => now;
    });

    beforeEach(async () => {
      await resetDb(app);
      // 관리자는 기간 밖 가입이라 어느 줄에도 들지 않는다
      admin = await person('운영자', at('2026-12-01T00:00:00.000Z'));
      await prisma.user.update({
        where: { id: admin.userId },
        data: { role: 'admin' },
      });
    });

    it('기록이 없으면 세 줄 모두 0, 센 날 null', async () => {
      const zero = { views: 0, logins: 0, signups: 0, activated: 0 };
      expect(await funnel()).toEqual({
        countedSince: null,
        sources: [
          { source: 'INVITE', joins: 0, saves: null, ...zero },
          { source: 'EVENT_SHARE', joins: 0, saves: 0, ...zero },
          { source: 'WELCOME', joins: null, saves: null, ...zero },
        ],
      });
    });

    it('열람과 로그인은 기간 첫날부터의 합, 센 날은 전체에서 가장 이른 날', async () => {
      const day = (d: string) => at(`${d}T00:00:00.000Z`);
      await prisma.funnelDaily.createMany({
        data: [
          {
            day: day('2027-01-03'),
            source: 'INVITE',
            step: 'VIEW',
            count: 100,
          },
          { day: day('2027-01-04'), source: 'INVITE', step: 'VIEW', count: 3 },
          { day: day('2027-01-10'), source: 'INVITE', step: 'VIEW', count: 4 },
          { day: day('2027-01-10'), source: 'INVITE', step: 'LOGIN', count: 2 },
          { day: day('2027-01-08'), source: 'WELCOME', step: 'VIEW', count: 9 },
        ],
      });
      const data = await funnel();
      expect(data.countedSince).toBe('2027-01-03');
      expect(data.sources).toMatchObject([
        { source: 'INVITE', views: 7, logins: 2 },
        { source: 'EVENT_SHARE', views: 0, logins: 0 },
        { source: 'WELCOME', views: 9, logins: 0 },
      ]);
    });

    it('링크 합류: 곳 나누기, 가입 24시간과 일정 7일 경계, 재합류 한 번, 기간 밖 제외', async () => {
      const joinAt = at('2027-01-05T00:00:00.000Z');
      const [a, b, c, d] = [
        await team('a'),
        await team('b'),
        await team('c'),
        await team('d'),
      ];
      // 가입 정확히 24시간 뒤 합류(가입으로 셈), 7일 정확히 뒤 일정(셈). 다시 합류, 다른 팀 합류도 있다
      const fresh = await person('새사람', plus(joinAt, -24));
      await joined(fresh, a, joinAt);
      await joined(fresh, a, plus(joinAt, 1));
      await joined(fresh, b, plus(joinAt, 2));
      await added(fresh, a, plus(joinAt, 24 * 7));
      // 24시간 + 1초 전에 가입한 사람(가입 아님). 일정은 7일 + 1초 뒤, 다른 팀, 수정뿐이라 안 셈
      const old = await person(
        '기존',
        new Date(plus(joinAt, -24).getTime() - 1000),
      );
      await joined(old, a, joinAt);
      await added(old, a, new Date(plus(joinAt, 24 * 7).getTime() + 1000));
      await added(old, c, plus(joinAt, 1));
      await added(old, a, plus(joinAt, 1), 'UPDATED');
      // 일정 공유 링크
      const shared = await person('공유', plus(joinAt, -1));
      await joined(shared, c, joinAt, 'EVENT_SHARE');
      await added(shared, c, plus(joinAt, 1));
      // 기간 첫날 자정 1초 전 합류는 빠진다
      const before = await person('지난주', at('2027-01-03T00:00:00.000Z'));
      await joined(before, d, at('2027-01-03T14:59:59.000Z'));

      expect((await funnel()).sources).toMatchObject([
        // 새사람(a, b) 2 + 기존(a) 1. 가입은 새사람 한 명
        { source: 'INVITE', joins: 3, signups: 1, activated: 1 },
        { source: 'EVENT_SHARE', joins: 1, signups: 1, activated: 1 },
        // 새사람, 공유는 24시간 안에 합류, 기존은 가입이 기간 안(01-04)이고 24시간 안에 합류가 없다
        { source: 'WELCOME', joins: null, signups: 1, activated: 1 },
      ]);
    });

    it('소개 페이지: 24시간 안에 합류 없는 가입자, 7일 안에 어느 달력에든 일정 추가', async () => {
      const signedAt = at('2027-01-03T15:00:00.000Z');
      const mine = await team('mine');
      const other = await team('other');
      // 첫날 자정에 가입, 정확히 7일 뒤 일정
      const solo = await person('혼자', signedAt);
      await added(solo, mine, plus(signedAt, 24 * 7));
      // 24시간 + 1초 뒤 합류는 링크 없이 시작한 것
      const later = await person('나중합류', signedAt);
      await joined(later, other, new Date(plus(signedAt, 24).getTime() + 1000));
      // 정확히 24시간 뒤 합류는 빠진다
      const invited = await person('초대', signedAt);
      await joined(invited, other, plus(signedAt, 24));
      await added(invited, other, plus(signedAt, 25));
      // 기간 밖 가입
      await person('예전', new Date(signedAt.getTime() - 1000));

      expect((await funnel()).sources[2]).toMatchObject({
        source: 'WELCOME',
        joins: null,
        signups: 2,
        activated: 1,
      });
    });

    it('(#587) 담기: 일정 공유 줄의 담기 수와 가입, 더 이른 쪽이 출처, 사본은 일정 추가로 세지 않는다', async () => {
      const savedAt = at('2027-01-05T00:00:00.000Z');
      const source = await team('source');
      const mine = await team('mine');
      let codes = 0;
      const event = (groupId: number, creatorId: number) =>
        prisma.event.create({
          data: {
            groupId,
            publicCode: `copy${String((codes += 1)).padStart(4, '0')}`,
            title: '일정',
            startsAt: savedAt,
            endsAt: plus(savedAt, 1),
            creatorId,
          },
        });
      const original = await event(source, admin.userId);
      const link = await prisma.eventShare.create({
        data: {
          token: 'T'.repeat(22),
          groupId: source,
          eventId: original.id,
          expiresAt: plus(savedAt, 1000),
        },
      });
      /** 담기 행 + 사본 + 사본의 CREATED 기록 (실제 담기가 남기는 모양) */
      const saves = async (user: Session, createdAt: Date) => {
        const copy = await event(mine, user.userId);
        await prisma.eventShareSave.create({
          data: {
            shareId: link.id,
            userId: user.userId,
            eventId: copy.id,
            createdAt,
          },
        });
        await prisma.eventLog.create({
          data: {
            groupId: mine,
            eventId: copy.id,
            actorId: user.userId,
            action: 'CREATED',
            title: '일정',
            startsAt: savedAt,
            endsAt: plus(savedAt, 1),
            allDay: false,
            createdAt,
          },
        });
      };

      // 담기만 (가입 정확히 24시간 뒤)
      await saves(await person('담기만', plus(savedAt, -24)), savedAt);
      // 담고 나중에 합류: 가입 한 번, 일정 공유
      const saveFirst = await person('담고합류', plus(savedAt, -1));
      await saves(saveFirst, savedAt);
      await joined(saveFirst, source, plus(savedAt, 1), 'EVENT_SHARE');
      // 초대 코드 합류가 먼저면 초대
      const inviteFirst = await person('초대먼저', plus(savedAt, -1));
      await joined(inviteFirst, source, savedAt);
      await saves(inviteFirst, plus(savedAt, 1));
      // 24시간 지나 담기: 가입은 소개 페이지 줄. 스스로 추가한 일정은 없다
      await saves(await person('늦게담기', plus(savedAt, -25)), savedAt);
      // 기간 밖 담기
      await saves(
        await person('옛담기', at('2026-12-01T00:00:00.000Z')),
        at('2027-01-03T14:59:59.000Z'),
      );

      expect((await funnel()).sources).toMatchObject([
        { source: 'INVITE', signups: 1, saves: null, joins: 1 },
        { source: 'EVENT_SHARE', signups: 2, saves: 4, joins: 1 },
        { source: 'WELCOME', signups: 1, saves: null, activated: 0 },
      ]);

      // 사본이 아닌 일정을 스스로 추가하면 센다
      const late = await prisma.user.findFirstOrThrow({
        where: { nickname: '늦게담기' },
      });
      await added(
        { token: '', userId: late.id, nickname: late.nickname },
        mine,
        plus(savedAt, 2),
      );
      expect((await funnel()).sources[2]).toMatchObject({
        signups: 1,
        activated: 1,
      });
    });
  });

  /** 시계를 고정하지 않는다: 합류, 가입, 일정이 실제 지금 시각으로 쌓인다. 앱을 새로 띄워 60초 캐시도 비어 있다 */
  it('실제 초대 링크 합류와 개인 달력 일정도 센다', async () => {
    const real = await createTestApp();
    try {
      await resetDb(real);
      const admin = await devLogin(real, '운영자');
      await real
        .get(PrismaService)
        .user.update({ where: { id: admin.userId }, data: { role: 'admin' } });
      const owner = await devLogin(real, '팀장');
      const guest = await devLogin(real, '손님');
      const solo = await devLogin(real, '혼자씀');
      const created = await api(real)
        .post('/v1/groups')
        .set(auth(owner))
        .send({ name: '팀' })
        .expect(201);
      await api(real)
        .post('/v1/groups/join')
        .set(auth(guest))
        .send({ code: created.body.data.inviteCode })
        .expect(200);
      const mine = await api(real)
        .get('/v1/groups')
        .set(auth(solo))
        .expect(200);
      expect(mine.body.data).toMatchObject([{ type: 'PERSONAL' }]);
      await api(real)
        .post(`/v1/groups/${mine.body.data[0].id}/events`)
        .set(auth(solo))
        .send({
          title: '혼자 일정',
          allDay: false,
          startsAt: '2027-01-12T19:00:00+09:00',
          endsAt: '2027-01-12T21:00:00+09:00',
        })
        .expect(201);
      const res = await api(real)
        .get('/v1/admin/stats')
        .set(auth(admin))
        .expect(200);
      expect(res.body.data.funnel.sources).toMatchObject([
        { source: 'INVITE', joins: 1, signups: 1, activated: 0 },
        { source: 'EVENT_SHARE', joins: 0 },
        // 운영자, 팀장, 혼자씀
        { source: 'WELCOME', signups: 3, activated: 1 },
      ]);
    } finally {
      await real.close();
    }
  });
});
