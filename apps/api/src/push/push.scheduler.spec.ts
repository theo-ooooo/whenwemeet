import { Logger } from '@nestjs/common';
import { PushScheduler } from './push.scheduler.js';

const reportError = vi.hoisted(() => vi.fn());
vi.mock('../monitoring/sentry.js', () => ({ reportError }));

/** (#627, D-308) 저절로 낫는 실패는 로그만, 이어지는 장애는 Sentry 로 한 번 */
describe('PushScheduler 실패 보고', () => {
  const down = new Error('DB 연결 끊김');
  const acquireLease = vi.fn();
  let scheduler: PushScheduler;
  let logged: ReturnType<typeof vi.spyOn>;

  /** 틱 하나를 깨우고 끝날 때까지 기다린다 */
  async function run(outcome: 'fail' | 'ok' | 'no-lease'): Promise<void> {
    if (outcome === 'fail') acquireLease.mockRejectedValueOnce(down);
    else
      acquireLease.mockResolvedValueOnce(
        outcome === 'ok' ? { cursor: null, dailyDoneOn: '9999-12-31' } : null,
      );
    scheduler.kick();
    await new Promise((resolve) => setImmediate(resolve));
  }

  beforeEach(() => {
    reportError.mockReset();
    acquireLease.mockReset();
    logged = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const none = { plan: () => Promise.resolve([]) };
    const zero = { plan: () => Promise.resolve(0) };
    scheduler = new PushScheduler(
      { get: () => '1' } as never,
      {
        acquireLease,
        setCursor: () => Promise.resolve(),
        setDailyDone: () => Promise.resolve(),
      } as never,
      {
        createNotifications: () => Promise.resolve(0),
        deleteNotificationsCreatedBefore: () => Promise.resolve(0),
      } as never,
      none as never,
      none as never,
      zero as never,
      {
        expandDue: () =>
          Promise.resolve({ dispatched: 0, cancelled: 0, skipped: 0 }),
        sendQueued: () => Promise.resolve({ sent: 0, failed: {}, requeued: 0 }),
        checkReceipts: () => Promise.resolve(0),
      } as never,
      zero as never,
      { purgeCreatedBefore: () => Promise.resolve(0) } as never,
      none as never,
    );
  });

  afterEach(() => vi.restoreAllMocks());

  it('두 번 실패하고 복구되면 보내지 않고, 셈은 처음부터 다시 한다', async () => {
    for (const o of ['fail', 'fail', 'ok', 'fail', 'fail'] as const)
      await run(o);
    expect(acquireLease).toHaveBeenCalledTimes(5);
    expect(logged).toHaveBeenCalledTimes(4);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('세 번 이어지면 한 번 보내고, 같은 장애가 계속돼도 더 보내지 않는다', async () => {
    for (let i = 0; i < 2; i++) await run('fail');
    expect(reportError).not.toHaveBeenCalled();
    await run('fail');
    expect(reportError).toHaveBeenCalledExactlyOnceWith(down, 'push.tick');
    for (let i = 0; i < 5; i++) await run('fail');
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('복구된 뒤 다시 세 번 이어지면 또 보낸다', async () => {
    for (const o of ['fail', 'fail', 'fail', 'ok'] as const) await run(o);
    for (let i = 0; i < 3; i++) await run('fail');
    expect(reportError).toHaveBeenCalledTimes(2);
  });

  it('임대를 못 얻은 틱은 복구로 치지 않는다', async () => {
    for (const o of ['fail', 'fail', 'no-lease', 'fail'] as const) await run(o);
    expect(reportError).toHaveBeenCalledTimes(1);
  });
});
