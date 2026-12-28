import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';
import { MORNING_TIMES } from '../morning-time.js';

/** Expo 푸시 토큰 형식 (설계 7-1) */
export const EXPO_TOKEN_PATTERN =
  /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,180}\]$/;
const TOKEN_MESSAGE = 'token 은 Expo 푸시 토큰 형식이어야 해요';
const PLATFORMS = ['IOS', 'ANDROID'] as const;

export class RegisterPushDeviceDto {
  @IsString({ message: TOKEN_MESSAGE })
  @Matches(EXPO_TOKEN_PATTERN, { message: TOKEN_MESSAGE })
  token!: string;

  @IsIn(PLATFORMS, { message: 'platform 은 IOS, ANDROID 중 하나여야 해요' })
  platform!: 'IOS' | 'ANDROID';

  @IsString({ message: 'appVersion 은 문자열이어야 해요' })
  @Length(1, 20, { message: 'appVersion 은 1~20자여야 해요' })
  appVersion!: string;
}

export class RemovePushDeviceDto {
  @IsString({ message: TOKEN_MESSAGE })
  @Matches(EXPO_TOKEN_PATTERN, { message: TOKEN_MESSAGE })
  token!: string;
}

/** 내 정보 > 알림. 토글은 불리언, 받는 시각은 "HH:MM", 빈 본문은 그대로 */
export class UpdateNotificationSettingsDto {
  @IsOptional()
  @IsBoolean({ message: 'reminder 는 true/false 여야 해요' })
  reminder?: boolean;

  @IsOptional()
  @IsBoolean({ message: 'change 는 true/false 여야 해요' })
  change?: boolean;

  @IsOptional()
  @IsBoolean({ message: 'anniversary 는 true/false 여야 해요' })
  anniversary?: boolean;

  @IsOptional()
  @IsBoolean({ message: 'join 은 true/false 여야 해요' })
  join?: boolean;

  /** (#277) 주간 요약 */
  @IsOptional()
  @IsBoolean({ message: 'weekly 는 true/false 여야 해요' })
  weekly?: boolean;

  /** (#277) 다 같이 비는 시간 (조용한 팀 깨우기, 기본 끔 D-204) */
  @IsOptional()
  @IsBoolean({ message: 'weeklyNudge 는 true/false 여야 해요' })
  weeklyNudge?: boolean;

  /** (#189) 약속 투표 (열림, 마감, 정함) */
  @IsOptional()
  @IsBoolean({ message: 'poll 은 true/false 여야 해요' })
  poll?: boolean;

  /** (#528) 공지 (D-287) */
  @IsOptional()
  @IsBoolean({ message: 'notice 는 true/false 여야 해요' })
  notice?: boolean;

  /** (#588) 오늘 일정 아침 알림 (D-311) */
  @IsOptional()
  @IsBoolean({ message: 'morning 은 true/false 여야 해요' })
  morning?: boolean;

  /** (#588) 받는 시각. null 도 400 */
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(MORNING_TIMES, {
    message: 'morningTime 은 05:00 ~ 11:30 의 30분 단위 "HH:MM" 이어야 해요',
  })
  morningTime?: string;
}
