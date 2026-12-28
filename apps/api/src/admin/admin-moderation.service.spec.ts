import { NotificationPreferencesRepository } from '../notification-preferences/notification-preferences.repository.js';
import { PREFERENCE_DEFAULTS } from '../notification-preferences/notification-preferences.js';
import { mockRepository, RepositoryMock } from '../testing/repository-mock.js';
import { UsersRepository } from '../users/users.repository.js';
import {
  type AdminEventDetail,
  type AdminGroupDetail,
  AdminModerationRepository,
} from './admin-moderation.repository.js';
import { AdminModerationService } from './admin-moderation.service.js';

const at = new Date('2026-11-25T00:00:00.000Z');
const group: AdminGroupDetail = {
  id: 5,
  name: '팀',
  type: 'TEAM',
  owner: null,
  memberPreview: [],
  memberCount: 2,
  eventCount: 1,
  createdAt: at,
  hidden: null,
  members: [],
  recentEvents: [],
};
const event: AdminEventDetail = {
  id: 9,
  title: '광고',
  group: { id: 5, name: '팀', hidden: false, type: 'TEAM', owner: null },
  startsAt: at,
  endsAt: at,
  allDay: false,
  repeat: null,
  creator: null,
  createdAt: at,
  hidden: null,
  memo: null,
  place: null,
};

describe('AdminModerationService (#515, D-286)', () => {
  let repo: RepositoryMock<AdminModerationRepository>;
  let users: RepositoryMock<UsersRepository>;
  let preferences: RepositoryMock<NotificationPreferencesRepository>;
  let service: AdminModerationService;

  beforeEach(() => {
    repo = mockRepository(AdminModerationRepository);
    users = mockRepository(UsersRepository);
    preferences = mockRepository(NotificationPreferencesRepository);
    service = new AdminModerationService(
      repo as never,
      users as never,
      preferences as never,
    );
  });

  const closing = (
    targetType: 'group' | 'event',
    targetId: number,
    resolution: string,
    closedAt: unknown = at,
  ) => ({
    targetType,
    targetId,
    status: 'resolved',
    adminId: 1,
    resolution,
    at: closedAt,
  });

  it('팀 숨기기: 사유와 관리자, 시각, group_hide 기록, 그 팀 신고 닫기를 한 번에 넘긴다. 없는 팀은 404', async () => {
    repo.setGroupHiddenTx.mockResolvedValueOnce(true);
    repo.findGroup.mockResolvedValue(group);
    await service.hideGroup(1, 5, '광고', at);
    expect(repo.setGroupHiddenTx).toHaveBeenCalledWith(
      5,
      { reason: '광고', hiddenAt: at, hiddenById: 1 },
      {
        action: {
          adminId: 1,
          action: 'group_hide',
          targetType: 'group',
          targetId: 5,
          reason: '광고',
        },
        closeReports: closing('group', 5, '숨김: 광고'),
      },
    );
    repo.setGroupHiddenTx.mockResolvedValueOnce(false);
    await expect(service.hideGroup(1, 6, '광고', at)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('해제는 null 로, 기록 group_unhide / event_unhide. 신고는 건드리지 않는다', async () => {
    repo.setGroupHiddenTx.mockResolvedValue(true);
    repo.findGroup.mockResolvedValue(group);
    await service.unhideGroup(1, 5);
    expect(repo.setGroupHiddenTx).toHaveBeenCalledWith(5, null, {
      action: {
        adminId: 1,
        action: 'group_unhide',
        targetType: 'group',
        targetId: 5,
      },
      closeReports: null,
    });
    repo.setEventHiddenTx.mockResolvedValue(true);
    repo.findEvent.mockResolvedValue(event);
    await service.unhideEvent(1, 9);
    expect(repo.setEventHiddenTx).toHaveBeenCalledWith(9, null, {
      action: {
        adminId: 1,
        action: 'event_unhide',
        targetType: 'event',
        targetId: 9,
      },
      closeReports: null,
    });
  });

  it('삭제: 이름(제목)을 reason 에 남기고 신고를 닫는다. 없으면 404', async () => {
    repo.findGroup.mockResolvedValueOnce(group);
    repo.deleteGroupTx.mockResolvedValueOnce(true);
    expect(await service.deleteGroup(1, 5)).toEqual({ ok: true });
    expect(repo.deleteGroupTx).toHaveBeenLastCalledWith(5, {
      action: {
        adminId: 1,
        action: 'group_delete',
        targetType: 'group',
        targetId: 5,
        reason: '팀',
      },
      closeReports: closing('group', 5, '삭제', expect.any(Date)),
    });
    repo.findEvent.mockResolvedValueOnce(event);
    repo.deleteEventTx.mockResolvedValueOnce(true);
    await service.deleteEvent(1, 9);
    expect(repo.deleteEventTx).toHaveBeenLastCalledWith(9, {
      action: {
        adminId: 1,
        action: 'event_delete',
        targetType: 'event',
        targetId: 9,
        reason: '광고',
      },
      closeReports: closing('event', 9, '삭제', expect.any(Date)),
    });
    repo.findGroup.mockResolvedValueOnce(null);
    await expect(service.deleteGroup(1, 7)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(repo.deleteGroupTx).toHaveBeenCalledTimes(1);
    // 읽은 뒤 다른 관리자가 먼저 지웠으면 404
    repo.findEvent.mockResolvedValueOnce(event);
    repo.deleteEventTx.mockResolvedValueOnce(false);
    await expect(service.deleteEvent(1, 9)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('(#536) 신고에 남기는 메모는 200자로 자른다', async () => {
    repo.setEventHiddenTx.mockResolvedValueOnce(true);
    repo.findEvent.mockResolvedValue(event);
    await service.hideEvent(1, 9, 'x'.repeat(200), at);
    const trail = repo.setEventHiddenTx.mock.lastCall![2];
    expect(trail.closeReports?.resolution).toHaveLength(200);
  });

  it('일정 숨기기와 사용자 상세', async () => {
    repo.setEventHiddenTx.mockResolvedValueOnce(true);
    repo.findEvent.mockResolvedValue(event);
    await service.hideEvent(2, 9, '스팸', at);
    expect(repo.setEventHiddenTx).toHaveBeenCalledWith(
      9,
      { reason: '스팸', hiddenAt: at, hiddenById: 2 },
      expect.objectContaining({
        action: expect.objectContaining({ action: 'event_hide' }),
      }),
    );
    users.findForAdmin.mockResolvedValueOnce(null);
    await expect(service.user(3)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    users.findForAdmin.mockResolvedValueOnce({
      id: 3,
      nickname: 'a',
      role: 'user',
      profileImageUrl: null,
      createdAt: at,
      providers: [],
      platforms: ['web'],
      platformLastSeen: [],
      lastAppLoginAt: null,
    });
    repo.listGroupsOfUser.mockResolvedValueOnce([group]);
    preferences.find.mockResolvedValueOnce({ ...PREFERENCE_DEFAULTS });
    repo.listPushDevicesOfUser.mockResolvedValueOnce([]);
    expect((await service.user(3)).teams).toEqual([group]);
  });

  it('(#528) 사용자 상세: 알림 설정은 내 정보 > 알림 과 같은 키(공지 포함), 기기는 토큰 없이', async () => {
    users.findForAdmin.mockResolvedValueOnce({
      id: 3,
      nickname: 'a',
      role: 'user',
      profileImageUrl: null,
      createdAt: at,
      providers: [],
      platforms: ['web'],
      platformLastSeen: [],
      lastAppLoginAt: null,
    });
    repo.listGroupsOfUser.mockResolvedValueOnce([]);
    preferences.find.mockResolvedValueOnce({
      ...PREFERENCE_DEFAULTS,
      NOTICE: false,
      CHANGE: false,
    });
    const device = {
      platform: 'IOS' as const,
      appVersion: '1.3.0',
      createdAt: at,
      lastSeenAt: at,
    };
    repo.listPushDevicesOfUser.mockResolvedValueOnce([device]);
    const { notifications } = await service.user(3);
    expect(preferences.find).toHaveBeenCalledWith(3);
    expect(notifications).toEqual({
      settings: {
        reminder: true,
        change: false,
        anniversary: true,
        join: true,
        weekly: true,
        weeklyNudge: false,
        poll: true,
        notice: false,
        morning: false,
      },
      devices: [device],
    });
  });
});
