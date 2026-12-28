import type { AuthUser } from '../auth/auth.service.js';
import { mockRepository, RepositoryMock } from '../testing/repository-mock.js';
import { FunnelRepository } from './funnel.repository.js';
import { FunnelService } from './funnel.service.js';

describe('FunnelService (#585, D-307)', () => {
  let repo: RepositoryMock<FunnelRepository>;
  let service: FunnelService;

  beforeEach(() => {
    repo = mockRepository(FunnelRepository);
    service = new FunnelService(repo as never);
    // 2026-11-25 08:30 KST = 11-24 23:30 UTC
    vi.useFakeTimers({ now: new Date('2026-11-24T23:30:00.000Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('로그인하지 않은 요청은 KST 날짜로 센다', async () => {
    await service.record({ source: 'INVITE', step: 'VIEW' }, null);
    expect(repo.increment).toHaveBeenCalledWith('2026-11-25', 'INVITE', 'VIEW');
  });

  it('로그인한 요청은 세지 않는다', async () => {
    await service.record({ source: 'WELCOME', step: 'LOGIN' }, {
      id: 1,
    } as AuthUser);
    expect(repo.increment).not.toHaveBeenCalled();
  });
});
