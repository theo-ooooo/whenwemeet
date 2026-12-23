import {
  type AdminActionInput,
  recordActionTx,
} from '../src/admin/admin-actions.repository.js';
import { AdminModerationRepository } from '../src/admin/admin-moderation.repository.js';
import { AppReleasesRepository } from '../src/app-releases/app-releases.repository.js';
import { NoticesRepository } from '../src/notices/notices.repository.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { UsersRepository } from '../src/users/users.repository.js';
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
 * (#628) 여러 쓰기를 한 트랜잭션으로. 뒤쪽 쓰기가 실패하면 앞의 조치도 되돌아간다.
 * 실패는 없는 관리자 번호로 만든다: 조치 기록(AdminAction.adminId)과 신고(Report.resolvedById)의 FK 가 거절한다
 */
describe('관리자 조치와 가입의 되돌리기 (e2e, #628)', () => {
  const NOBODY = 999_999_999;
  const at = new Date('2026-12-23T00:00:00.000Z');
  let app: TestApp;
  let prisma: PrismaService;
  let moderation: AdminModerationRepository;
  let admin: Session;
  let member: Session;
  let groupId: number;
  let eventId: number;

  const action = (
    adminId: number,
    over: Partial<AdminActionInput> = {},
  ): AdminActionInput => ({
    adminId,
    action: 'group_hide',
    targetType: 'group',
    targetId: groupId,
    ...over,
  });
  /** 기록은 되지만 신고를 닫다가 실패한다 */
  const failsOnReports = () => ({
    action: action(admin.userId),
    closeReports: {
      targetType: 'group' as const,
      targetId: groupId,
      status: 'resolved' as const,
      adminId: NOBODY,
      resolution: null,
      at,
    },
  });
  const failsOnRecord = () => ({ action: action(NOBODY), closeReports: null });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    moderation = app.get(AdminModerationRepository);
    await resetDb(app);
    admin = await devLogin(app, '운영자');
    member = await devLogin(app, '멤버');
    const team = await api(app)
      .post('/v1/groups')
      .set(auth(member))
      .send({ name: '되돌리기 팀' })
      .expect(201);
    groupId = team.body.data.id;
    const event = await api(app)
      .post(`/v1/groups/${groupId}/events`)
      .set(auth(member))
      .send({
        title: '되돌리기 일정',
        allDay: false,
        startsAt: '2027-03-10T19:00:00+09:00',
        endsAt: '2027-03-10T21:00:00+09:00',
      })
      .expect(201);
    eventId = event.body.data.id;
    await prisma.report.create({
      data: {
        targetType: 'group',
        targetId: groupId,
        reason: 'spam',
        reporterId: member.userId,
      },
    });
  });

  afterEach(async () => {
    // 어느 실패도 기록을 남기지 않고 신고도 그대로다
    expect(await prisma.adminAction.count()).toBe(0);
    expect(await prisma.report.count({ where: { status: 'open' } })).toBe(1);
  });

  afterAll(async () => {
    await resetDb(app);
    await app.close();
  });

  it.each([
    ['기록이 실패', failsOnRecord],
    ['신고 닫기가 실패', failsOnReports],
  ])('팀, 일정 숨기기와 삭제: %s하면 그대로', async (_name, trail) => {
    const hide = { reason: '광고', hiddenAt: at, hiddenById: admin.userId };
    await expect(
      moderation.setGroupHiddenTx(groupId, hide, trail()),
    ).rejects.toThrow();
    await expect(
      moderation.setEventHiddenTx(eventId, hide, trail()),
    ).rejects.toThrow();
    await expect(moderation.deleteEventTx(eventId, trail())).rejects.toThrow();
    await expect(moderation.deleteGroupTx(groupId, trail())).rejects.toThrow();
    expect(
      await prisma.group.findUnique({
        where: { id: groupId },
        select: { hiddenAt: true, events: { select: { hiddenAt: true } } },
      }),
    ).toEqual({ hiddenAt: null, events: [{ hiddenAt: null }] });
  });

  it('역할 변경: 기록이 실패하면 역할 그대로', async () => {
    await expect(
      app
        .get(UsersRepository)
        .updateRoleTx(member.userId, 'admin', action(NOBODY)),
    ).rejects.toThrow();
    const { role } = await prisma.user.findUniqueOrThrow({
      where: { id: member.userId },
    });
    expect(role).toBe('user');
  });

  it('공지: 기록이 실패하면 고치기, 지우기, 푸시 예약 모두 그대로', async () => {
    const notices = app.get(NoticesRepository);
    const { id } = await prisma.notice.create({
      data: {
        title: '원래 제목',
        body: '본문',
        kind: 'notice',
        publishedAt: at,
        createdById: admin.userId,
      },
    });
    await expect(
      notices.updateTx(NOBODY, id, { title: '바뀐 제목' }, at),
    ).rejects.toThrow();
    await expect(notices.removeTx(NOBODY, id)).rejects.toThrow();
    expect(await prisma.notice.findUnique({ where: { id } })).toMatchObject({
      title: '원래 제목',
      pushedAt: null,
    });
    expect(
      await prisma.pushNotification.count({ where: { kind: 'NOTICE' } }),
    ).toBe(0);
  });

  it('앱 버전: 기록이 실패하면 행도 없다', async () => {
    await expect(
      app
        .get(AppReleasesRepository)
        .upsertTx('ios', { latestVersion: '9.9.9' }, () => action(NOBODY)),
    ).rejects.toThrow();
    expect(await prisma.appRelease.count()).toBe(0);
  });

  it('기록 함수 자체는 정상 번호면 저장된다 (위 실패가 FK 때문임을 확인)', async () => {
    await recordActionTx(prisma, action(admin.userId));
    expect(await prisma.adminAction.deleteMany()).toEqual({ count: 1 });
  });

  it('이메일 가입: 계정 만들기가 실패하면 티켓이 남아 다시 가입할 수 있고, 쓴 티켓은 null', async () => {
    const users = app.get(UsersRepository);
    const hash = 'a'.repeat(64);
    const now = new Date();
    await prisma.emailLoginChallenge.create({
      data: {
        email: 'rollback@example.com',
        linkTokenHash: 'b'.repeat(64),
        codeHash: 'c'.repeat(64),
        expiresAt: now,
        next: '/',
        ipHash: 'd'.repeat(64),
        sendStatus: 'SENT',
        signupTokenHash: hash,
        signupExpiresAt: new Date(now.getTime() + 60_000),
      },
    });
    const signup = (publicCode: string) =>
      users.createFromSignupTicketTx(
        { hash, now },
        {
          provider: 'EMAIL',
          providerUserId: 'rollback@example.com',
          email: 'rollback@example.com',
          rawProfile: null,
          nickname: '다시가입',
        },
        { name: '개인', color: '#FF8A65', publicCode },
      );
    // 개인 팀의 공개 코드(8자)가 길어 마지막 쓰기에서 실패
    await expect(signup('toolongcode')).rejects.toThrow();
    expect(await prisma.user.count({ where: { nickname: '다시가입' } })).toBe(
      0,
    );
    expect(await signup('rollbk01')).toMatchObject({ nickname: '다시가입' });
    expect(await signup('rollbk02')).toBeNull();
    expect(await prisma.user.count({ where: { nickname: '다시가입' } })).toBe(
      1,
    );
  });
});
