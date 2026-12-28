import { Injectable } from '@nestjs/common';
import type { FunnelSource, FunnelStep } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * (#537) 관리자 대시보드 집계 (D-290). 지표마다 쿼리 하나. 날짜는 KST 달력 날짜 'YYYY-MM-DD' 로 묶는다
 * (DATETIME 은 UTC 로 저장되므로 +9시간 뒤 날짜). 볼까 사용량은 이미 KST 날짜(AssistantUsage.day)다
 */

/** 날짜별 수 */
export interface DayCount {
  day: string;
  count: number;
}

/** 볼까 날짜별 메시지 수와 쓴 사람 수 */
export interface AssistantDay {
  day: string;
  messages: number;
  users: number;
}

export interface StatsTotals {
  users: number;
  /** 팀(TEAM)만. 개인 달력은 따로 */
  teams: number;
  personalCalendars: number;
  events: number;
  /** 게시된 공지 (초안 제외) */
  notices: number;
  /** 접수 중 신고 수 (#536) */
  openReports: number;
  /** 기간 안에 접속 기록(UserClient.lastSeenAt)이 있는 사람 */
  activeUsers: number;
}

/**
 * 쓰는 곳 사람 수. 관리자 사용자 목록의 규칙과 같다(users.repository.ts adminPlatformsOf, D-288):
 * 접속 기록이나 푸시 기기가 있는 기종마다 세고(한 사람이 여러 기종이면 각각), 기록이 하나도 없으면 앱 로그인 기록이 없을 때 web, 있을 때 unknown
 */
export interface PlatformCounts {
  ios: number;
  android: number;
  web: number;
  unknown: number;
}

/** (#585) FunnelDaily 기간 합 */
export interface FunnelStepCount {
  source: FunnelSource;
  step: FunnelStep;
  count: number;
}

/** (#585) 링크로 팀에 합류한 곳별 수 (D-307) */
export interface LinkJoinCount {
  source: Exclude<FunnelSource, 'WELCOME'>;
  joins: number;
  signups: number;
  activated: number;
}

/** (#585) 링크 없이 시작한 가입자 수 (D-307) */
export interface DirectSignupCount {
  signups: number;
  activated: number;
}

/** COUNT, SUM 은 드라이버에 따라 bigint, 문자열(DECIMAL)로 온다 */
const num = (v: unknown): number =>
  v === null || v === undefined ? 0 : Number(v);

@Injectable()
export class AdminStatsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** 날짜별 가입자 (User.createdAt). from 은 첫날 KST 자정(UTC 시각) */
  async signupsByDay(from: Date): Promise<DayCount[]> {
    const rows = await this.prisma.$queryRaw<{ day: string; n: unknown }[]>`
      SELECT DATE_FORMAT(DATE_ADD(createdAt, INTERVAL 9 HOUR), '%Y-%m-%d') AS day, COUNT(*) AS n
      FROM \`User\` WHERE createdAt >= ${from} GROUP BY day`;
    return rows.map((r) => ({ day: r.day, count: num(r.n) }));
  }

  /**
   * 날짜별 활동 사용자. 접속 기록은 기종마다 마지막 접속만 남으므로 "그날이 마지막 접속인 사람" 이다(기종이 둘이면 날짜마다 한 번씩).
   * 같은 사람이 여러 날 들어와도 마지막 날에만 잡혀 과거 날짜일수록 적게 보인다
   */
  async activeByDay(from: Date): Promise<DayCount[]> {
    const rows = await this.prisma.$queryRaw<{ day: string; n: unknown }[]>`
      SELECT DATE_FORMAT(DATE_ADD(lastSeenAt, INTERVAL 9 HOUR), '%Y-%m-%d') AS day, COUNT(DISTINCT userId) AS n
      FROM \`UserClient\` WHERE lastSeenAt >= ${from} GROUP BY day`;
    return rows.map((r) => ({ day: r.day, count: num(r.n) }));
  }

  /** 날짜별 볼까 메시지 수, 쓴 사람 수. fromDay 는 첫날 'YYYY-MM-DD' (KST) */
  async assistantByDay(fromDay: string): Promise<AssistantDay[]> {
    const rows = await this.prisma.$queryRaw<
      { day: string; messages: unknown; users: unknown }[]
    >`
      SELECT DATE_FORMAT(day, '%Y-%m-%d') AS day, SUM(count) AS messages, COUNT(*) AS users
      FROM \`AssistantUsage\` WHERE day >= ${fromDay} AND count > 0 GROUP BY day`;
    return rows.map((r) => ({
      day: r.day,
      messages: num(r.messages),
      users: num(r.users),
    }));
  }

  /** (#585) 가장 먼저 센 날 'YYYY-MM-DD' (KST). 한 번도 안 셌으면 null */
  async funnelCountedSince(): Promise<string | null> {
    const [row] = await this.prisma.$queryRaw<{ day: string | null }[]>`
      SELECT DATE_FORMAT(MIN(day), '%Y-%m-%d') AS day FROM \`FunnelDaily\``;
    return row.day;
  }

  /** (#585) 곳, 단계별 열람과 로그인 누름 합. fromDay 는 첫날 'YYYY-MM-DD' (KST) */
  async funnelSteps(fromDay: string): Promise<FunnelStepCount[]> {
    const rows = await this.prisma.$queryRaw<
      { source: FunnelSource; step: FunnelStep; n: unknown }[]
    >`
      SELECT source, step, SUM(count) AS n FROM \`FunnelDaily\` WHERE day >= ${fromDay} GROUP BY source, step`;
    return rows.map((r) => ({
      source: r.source,
      step: r.step,
      count: num(r.n),
    }));
  }

  /**
   * (#585) 기간 안 링크 합류 (GroupActivity MEMBER_JOINED, payload.via 가 EVENT_SHARE 면 일정 공유, 아니면 초대).
   * 같은 사람의 같은 팀 재합류는 기간 안 첫 합류 하나만. signups = 합류 전 24시간 안에 가입한 사람,
   * activated = 합류 뒤 7일 안에 그 팀에 그 사람이 일정을 추가한(EventLog CREATED) 합류
   */
  async linkJoins(from: Date): Promise<LinkJoinCount[]> {
    const rows = await this.prisma.$queryRaw<
      {
        source: LinkJoinCount['source'];
        joins: unknown;
        signups: unknown;
        activated: unknown;
      }[]
    >`
      WITH ranked AS (
        SELECT groupId, actorId, createdAt,
          IF(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.via')) = 'EVENT_SHARE', 'EVENT_SHARE', 'INVITE') AS source,
          ROW_NUMBER() OVER (PARTITION BY groupId, actorId ORDER BY createdAt, id) AS nth
        FROM \`GroupActivity\`
        WHERE type = 'MEMBER_JOINED' AND actorId IS NOT NULL AND createdAt >= ${from}
      )
      SELECT j.source, COUNT(*) AS joins,
        COUNT(DISTINCT IF(u.createdAt BETWEEN DATE_SUB(j.createdAt, INTERVAL 24 HOUR) AND j.createdAt, u.id, NULL)) AS signups,
        SUM(EXISTS(SELECT 1 FROM \`EventLog\` l WHERE l.groupId = j.groupId AND l.actorId = j.actorId AND l.action = 'CREATED'
          AND l.createdAt BETWEEN j.createdAt AND DATE_ADD(j.createdAt, INTERVAL 7 DAY))) AS activated
      FROM ranked j JOIN \`User\` u ON u.id = j.actorId
      WHERE j.nth = 1
      GROUP BY j.source`;
    return rows.map((r) => ({
      source: r.source,
      joins: num(r.joins),
      signups: num(r.signups),
      activated: num(r.activated),
    }));
  }

  /**
   * (#585) 기간 안 가입자 중 가입 뒤 24시간 안에 팀 합류가 없는 사람(소개 페이지 줄, 앱에서 바로 가입한 사람 포함).
   * activated = 그중 가입 뒤 7일 안에 어느 달력에든 일정을 추가한 사람
   */
  async directSignups(from: Date): Promise<DirectSignupCount> {
    const [row] = await this.prisma.$queryRaw<
      { signups: unknown; activated: unknown }[]
    >`
      SELECT COUNT(*) AS signups,
        COALESCE(SUM(EXISTS(SELECT 1 FROM \`EventLog\` l WHERE l.actorId = u.id AND l.action = 'CREATED'
          AND l.createdAt BETWEEN u.createdAt AND DATE_ADD(u.createdAt, INTERVAL 7 DAY))), 0) AS activated
      FROM \`User\` u
      WHERE u.createdAt >= ${from}
        AND NOT EXISTS(SELECT 1 FROM \`GroupActivity\` a WHERE a.actorId = u.id AND a.type = 'MEMBER_JOINED'
          AND a.createdAt <= DATE_ADD(u.createdAt, INTERVAL 24 HOUR))`;
    return { signups: num(row.signups), activated: num(row.activated) };
  }

  /** 전체 수와 기간 활동 사용자. from 은 기간 첫날 KST 자정 */
  async totals(from: Date): Promise<StatsTotals> {
    const [row] = await this.prisma.$queryRaw<
      Record<keyof StatsTotals, unknown>[]
    >`
      SELECT
        (SELECT COUNT(*) FROM \`User\`) AS users,
        (SELECT COUNT(*) FROM \`Group\` WHERE type = 'TEAM') AS teams,
        (SELECT COUNT(*) FROM \`Group\` WHERE type = 'PERSONAL') AS personalCalendars,
        (SELECT COUNT(*) FROM \`Event\`) AS events,
        (SELECT COUNT(*) FROM \`Notice\` WHERE publishedAt IS NOT NULL) AS notices,
        (SELECT COUNT(*) FROM \`Report\` WHERE status = 'open') AS openReports,
        (SELECT COUNT(DISTINCT userId) FROM \`UserClient\` WHERE lastSeenAt >= ${from}) AS activeUsers`;
    return {
      users: num(row.users),
      teams: num(row.teams),
      personalCalendars: num(row.personalCalendars),
      events: num(row.events),
      notices: num(row.notices),
      openReports: num(row.openReports),
      activeUsers: num(row.activeUsers),
    };
  }

  /** 쓰는 곳 사람 수 (PlatformCounts 규칙). 사용자 한 바퀴, 기종마다 EXISTS */
  async platforms(): Promise<PlatformCounts> {
    const [row] = await this.prisma.$queryRaw<
      Record<keyof PlatformCounts, unknown>[]
    >`
      SELECT
        COALESCE(SUM(EXISTS(SELECT 1 FROM \`UserClient\` c WHERE c.userId = u.id AND c.platform = 'ios')
          OR EXISTS(SELECT 1 FROM \`PushDevice\` d WHERE d.userId = u.id AND d.platform = 'IOS')), 0) AS ios,
        COALESCE(SUM(EXISTS(SELECT 1 FROM \`UserClient\` c WHERE c.userId = u.id AND c.platform = 'android')
          OR EXISTS(SELECT 1 FROM \`PushDevice\` d WHERE d.userId = u.id AND d.platform = 'ANDROID')), 0) AS android,
        COALESCE(SUM(EXISTS(SELECT 1 FROM \`UserClient\` c WHERE c.userId = u.id AND c.platform = 'web')
          OR (NOT EXISTS(SELECT 1 FROM \`UserClient\` c WHERE c.userId = u.id)
            AND NOT EXISTS(SELECT 1 FROM \`PushDevice\` d WHERE d.userId = u.id) AND u.lastAppLoginAt IS NULL)), 0) AS web,
        COALESCE(SUM(NOT EXISTS(SELECT 1 FROM \`UserClient\` c WHERE c.userId = u.id)
          AND NOT EXISTS(SELECT 1 FROM \`PushDevice\` d WHERE d.userId = u.id) AND u.lastAppLoginAt IS NOT NULL), 0) AS \`unknown\`
      FROM \`User\` u`;
    return {
      ios: num(row.ios),
      android: num(row.android),
      web: num(row.web),
      unknown: num(row.unknown),
    };
  }
}
