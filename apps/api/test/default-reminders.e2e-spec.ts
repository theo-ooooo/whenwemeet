import {
  api,
  auth,
  createTestApp,
  devLogin,
  resetDb,
  type Session,
  type TestApp,
} from './helpers.js';

/** 새 일정 기본 알림 (#620, D-304) */
describe('새 일정 기본 알림 (e2e)', () => {
  let app: TestApp;
  let alice: Session;
  let bob: Session;
  let groupId: number;

  const event = (over: object = {}) => ({
    title: '약속',
    startsAt: '2030-05-02T10:00:00.000Z',
    endsAt: '2030-05-02T11:00:00.000Z',
    allDay: false,
    ...over,
  });
  const ALL_DAY = {
    startsAt: '2030-05-01T15:00:00.000Z',
    endsAt: '2030-05-02T15:00:00.000Z',
    allDay: true,
  };
  const create = async (who: Session, body: object) =>
    (
      await api(app)
        .post(`/v1/groups/${groupId}/events`)
        .set(auth(who))
        .send(body)
        .expect(201)
    ).body.data as { id: number; reminder: string };
  const patch = (body: object) =>
    api(app).patch('/v1/me/default-reminders').set(auth(alice)).send(body);

  beforeAll(async () => {
    app = await createTestApp();
    await resetDb(app);
    alice = await devLogin(app, '앨리스');
    bob = await devLogin(app, '밥');
    const group = (
      await api(app)
        .post('/v1/groups')
        .set(auth(alice))
        .send({ name: '우리' })
        .expect(201)
    ).body.data as { id: number; inviteCode: string };
    groupId = group.id;
    await api(app)
      .post('/v1/groups/join')
      .set(auth(bob))
      .send({ code: group.inviteCode })
      .expect(200);
  });

  afterAll(async () => {
    await resetDb(app);
    await app.close();
  });

  it('정하지 않으면 없음이고, 보낸 칸만 바뀌어 GET /me 에 남는다', async () => {
    expect((await create(alice, event())).reminder).toBe('NONE');
    expect((await patch({ timed: 'HOUR_1' }).expect(200)).body.data).toEqual({
      timed: 'HOUR_1',
      allDay: 'NONE',
    });
    await patch({ allDay: 'DAY_BEFORE_0900' }).expect(200);
    const me = await api(app).get('/v1/me').set(auth(alice)).expect(200);
    expect(me.body.data.defaultReminders).toEqual({
      timed: 'HOUR_1',
      allDay: 'DAY_BEFORE_0900',
    });
  });

  it('알림을 생략한 새 일정은 만든 사람의 기본값, 직접 고른 값은 없음도 그대로', async () => {
    expect((await create(alice, event())).reminder).toBe('HOUR_1');
    expect((await create(alice, event(ALL_DAY))).reminder).toBe(
      'DAY_BEFORE_0900',
    );
    expect((await create(alice, event({ reminder: 'NONE' }))).reminder).toBe(
      'NONE',
    );
    expect((await create(bob, event())).reminder).toBe('NONE');
  });

  it('기본값을 바꿔도 이미 만든 일정은 그대로', async () => {
    const { id } = await create(alice, event());
    await patch({ timed: 'MIN_10' }).expect(200);
    const read = await api(app)
      .get(`/v1/groups/${groupId}/events/${id}`)
      .set(auth(alice))
      .expect(200);
    expect(read.body.data.reminder).toBe('HOUR_1');
  });

  it('종류에 맞지 않는 값, null 은 400, 로그인하지 않으면 401', async () => {
    await patch({ timed: 'DAY_OF_0900' }).expect(400);
    await patch({ allDay: 'HOUR_1' }).expect(400);
    await patch({ timed: null }).expect(400);
    await api(app)
      .patch('/v1/me/default-reminders')
      .send({ timed: 'NONE' })
      .expect(401);
  });
});
