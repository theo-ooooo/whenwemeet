import { IsIn, ValidateIf } from 'class-validator';
import {
  ALL_DAY_REMINDERS,
  type EventReminder,
  TIMED_REMINDERS,
} from '../../push/remind-at.js';

/** PATCH /me/default-reminders (#620, D-304). 보낸 칸만 바꾼다. null 은 400 */
export class UpdateDefaultRemindersDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(TIMED_REMINDERS, {
    message: '시간 일정에는 고를 수 없는 알림이에요',
  })
  timed?: EventReminder;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(ALL_DAY_REMINDERS, {
    message: '종일 일정에는 고를 수 없는 알림이에요',
  })
  allDay?: EventReminder;
}
