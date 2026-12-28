import { Module } from '@nestjs/common';
import { AnniversaryPlanner } from './anniversary-planner.js';
import { ExpoPushClient } from './expo-push.client.js';
import { MorningPlanner } from './morning-planner.js';
import { PushDevicesService } from './push-devices.service.js';
import {
  NotificationSettingsController,
  PushDevicesController,
} from './push.controller.js';
import { PushDispatcher } from './push-dispatcher.js';
import { PushDeliveryRepository } from './push-delivery.repository.js';
import { PushDevicesRepository } from './push-devices.repository.js';
import { PushLeaseRepository } from './push-lease.repository.js';
import { PushNotificationsRepository } from './push-notifications.repository.js';
import { PushPlanningRepository } from './push-planning.repository.js';
import { PushRecipientsRepository } from './push-recipients.repository.js';
import { PushScheduler } from './push.scheduler.js';
import { WeeklyPlanner } from './weekly-planner.js';
import { PollPlanner } from './poll-planner.js';
import { ReminderPlanner } from './reminder-planner.js';
import { NotificationPreferencesModule } from '../notification-preferences/notification-preferences.module.js';
import { EventDeletionsDataModule } from '../event-deletions/event-deletions-data.module.js';

/**
 * 앱 푸시 알림 (#188, 설계 푸시-알림.md). 기기와 설정 API, 30초 틱 예약/발송.
 * 저장소는 역할별로 나눈다 (#485). PushNotificationsRepository 는 일정 변경(묶기)과 합류 트랜잭션이 쓰므로 내보낸다. 이 모듈은 다른 도메인 모듈을 import 하지 않는다 (알림 설정 저장소 NotificationPreferencesModule, 하루 청소용 일정 삭제 보관 저장소 EventDeletionsDataModule 만, #369, #375)
 */
@Module({
  imports: [NotificationPreferencesModule, EventDeletionsDataModule],
  controllers: [PushDevicesController, NotificationSettingsController],
  providers: [
    PushDevicesRepository,
    PushLeaseRepository,
    PushPlanningRepository,
    PushNotificationsRepository,
    PushRecipientsRepository,
    PushDeliveryRepository,
    PushDevicesService,
    ExpoPushClient,
    ReminderPlanner,
    AnniversaryPlanner,
    WeeklyPlanner,
    MorningPlanner,
    PollPlanner,
    PushDispatcher,
    PushScheduler,
  ],
  exports: [PushNotificationsRepository, PushScheduler],
})
export class PushModule {}
