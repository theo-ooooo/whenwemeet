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

/** 혼자 쓰는 사람에게 초대 권하기 (#586, D-306) */
describe('초대 권유 (e2e)', () => {
  let app: TestApp;
  let alice: Session;
  let bob: Session;

  async function nudgeOf(session: Session): Promise<string> {
    return (await api(app).get('/v1/me').set(auth(session)).expect(200)).body
      .data.inviteNudge;
  }
  async function personalOf(session: Session): Promise<number> {
    const groups = (
      await api(app).get('/v1/groups').set(auth(session)).expect(200)
    ).body.data as { id: number; type: string }[];
    return groups.find((g) => g.type === 'PERSONAL')!.id;
  }
  async function addEvents(session: Session, groupId: number, count: number) {
    for (let i = 0; i < count; i += 1)
      await api(app)
        .post(`/v1/groups/${groupId}/events`)
        .set(auth(session))
        .send({
          title: '일정',
          startsAt: '2027-01-05T01:00:00.000Z',
          endsAt: '2027-01-05T02:00:00.000Z',
          allDay: false,
        })
        .expect(201);
  }
  async function createTeam(owner: Session) {
    return (
      await api(app)
        .post('/v1/groups')
        .set(auth(owner))
        .send({ name: '우리' })
        .expect(201)
    ).body.data as { id: number; inviteCode: string };
  }
  function join(session: Session, code: string) {
    return api(app)
      .post('/v1/groups/join')
      .set(auth(session))
      .send({ code })
      .expect(200);
  }

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(app);
    alice = await devLogin(app, '앨리스');
    bob = await devLogin(app, '밥');
  });
  afterAll(async () => {
    await resetDb(app);
    await app.close();
  });

  it('일정 3개째부터 권하고, 닫으면 CLOSED, 30일이 지나면 다시 권한다', async () => {
    const personal = await personalOf(alice);
    await addEvents(alice, personal, 2);
    expect(await nudgeOf(alice)).toBe('NONE');
    await addEvents(alice, personal, 1);
    expect(await nudgeOf(alice)).toBe('SHOW');
    expect(await nudgeOf(bob)).toBe('NONE');

    await api(app)
      .post('/v1/me/invite-nudge/close')
      .set(auth(alice))
      .expect(200);
    expect(await nudgeOf(alice)).toBe('CLOSED');
    await app.get(PrismaService).user.updateMany({
      where: { nickname: '앨리스' },
      data: {
        inviteNudgeClosedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      },
    });
    expect(await nudgeOf(alice)).toBe('SHOW');
  });

  it('기념일 하나면 권한다', async () => {
    await api(app)
      .post(`/v1/groups/${await personalOf(alice)}/anniversaries`)
      .set(auth(alice))
      .send({ name: '처음 만난 날', date: '2026-01-01', kind: 'COUNT_UP' })
      .expect(201);
    expect(await nudgeOf(alice)).toBe('SHOW');
  });

  it('혼자인 팀이면 권하고, 누가 합류하면 둘 다 권하지 않는다. 떠난 팀에 남은 일정은 세지 않는다', async () => {
    const team = await createTeam(alice);
    await addEvents(alice, team.id, 3);
    expect(await nudgeOf(alice)).toBe('SHOW');
    await join(bob, team.inviteCode);
    await addEvents(bob, team.id, 3);
    expect(await nudgeOf(alice)).toBe('NONE');
    expect(await nudgeOf(bob)).toBe('NONE');

    await api(app)
      .delete(`/v1/groups/${team.id}/me`)
      .set(auth(bob))
      .expect(200);
    expect(await nudgeOf(alice)).toBe('SHOW');
    expect(await nudgeOf(bob)).toBe('NONE');
  });

  it('로그인하지 않으면 401', () =>
    api(app).post('/v1/me/invite-nudge/close').expect(401));
});
