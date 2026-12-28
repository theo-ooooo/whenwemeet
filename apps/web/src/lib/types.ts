// docs/설계/api.md 의 응답 타입. 필드명은 명세와 동일하게 유지한다
import type { CalendarKind } from "./lunar";
import type { AssistantMeta } from "./assistant";

export type GroupType = "PERSONAL" | "TEAM";

export type Member = {
  userId: number | null;
  displayName: string;
  color: string;
  profileImageUrl: string | null;
  joinedAt?: string;
  /** (#188) "이 팀 알림 받기". GroupDetail.me 와 PATCH /groups/:id/me 응답에만 (다른 멤버는 싣지 않는다) */
  notify?: boolean;
  /** (#305) "이 팀 달력에 내 생일 보이기". notify 와 같이 내 것에만 */
  showBirthday?: boolean;
};

export type GroupSummary = {
  id: number;
  type: GroupType;
  name: string;
  /** (#311) 주소용 공개 코드 (`?team=`). 초대 권한 없음 */
  publicCode: string;
  memberCount: number;
  me: { color: string; displayName: string };
  unreadNewsCount: number;
  /** (#515) 운영 숨김이면 사유와 시각 (D-286). 옛 API 는 없음 = 숨기지 않음 */
  hidden?: { reason: string; hiddenAt: string } | null;
};

export type GroupDetail = {
  id: number;
  type: GroupType;
  name: string;
  inviteCode: string | null;
  inviteUrl: string | null;
  /** (#196) inviteUrl + `?by=<내 표식>`. 복사, 공유는 이 주소 (lib/invite-share.ts) */
  inviteShareUrl: string | null;
  /** (#311) 주소용 공개 코드 (`?team=`) */
  publicCode: string;
  createdAt: string;
  members: Member[];
  me: Member;
};

/** 반복 주기 (#187, api.md 2.3). null 이면 한 번짜리 */
/** (#562) YEARLY_LUNAR = 매년(음력). 기준 날짜의 음력 월일로 해마다 양력 날짜 (D-297) */
export type Repeat = "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "YEARLY" | "YEARLY_LUNAR";

/** (#188) 일정 알림 시각 (푸시-알림.md 4-1, 7-2). 기본 NONE */
export type EventReminder = "NONE" | "AT_START" | "MIN_10" | "HOUR_1" | "DAY_1" | "DAY_OF_0900" | "DAY_BEFORE_0900";
/** (#620) 새 일정 기본 알림. 시간 일정, 종일 일정 따로 (D-304) */
export type ReminderDefaults = { timed: EventReminder; allDay: EventReminder };

/** (#188) 내 정보 > 알림 의 종류 토글 (7-1). 계정 단위 */
/** (#277) weekly 주간 요약(기본 켬), weeklyNudge 다 같이 비는 시간(조용한 팀 깨우기, 기본 끔 D-204) */
/** (#189) poll 약속 투표(열림, 마감, 정함). 기본 켬 */
export type NotificationSettings = {
  reminder: boolean;
  change: boolean;
  anniversary: boolean;
  join: boolean;
  weekly: boolean;
  weeklyNudge: boolean;
  poll: boolean;
  notice: boolean;
  /** (#588) 오늘 일정 아침 알림. 기본 끔 (D-311) */
  morning: boolean;
};

/** (#588) 내 설정 응답. morningTime 은 "HH:MM". 배포 순서 때문에 옛 API 응답에는 morning, morningTime 이 없을 수 있다 */
export type MyNotificationSettings = NotificationSettings & { morningTime?: string };

/** 반복 일정 수정/삭제 범위 (쿼리 값). 이 일정만 / 이후 모두 */
export type EventScope = "this" | "following";

/** (#375) 일정 삭제 응답. deletionId 로 7일 안에 되돌릴 수 있다 (D-251) */
export type EventDeleteResult = { ok: true; deletionId: number };
/** (#375) 되돌리기 응답. occurrence 는 반복 회차 삭제를 되돌렸을 때 그 날짜 */
export type EventRestoreResult = { ok: true; eventId: number; occurrence: string | null };

export type EventInput = {
  title: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  memo?: string;
  /** 생략/null = 한 번짜리. "이 일정만" 수정에는 보내지 않는다 (#187) */
  repeat?: Repeat | null;
  /** 'YYYY-MM-DD' (KST, 그날 시작하는 회차 포함). 생략/null = 계속 */
  repeatUntil?: string | null;
  /** (#188) 생략 = NONE. "이 일정만" 이면 그 회차에, "이후 모두" 면 (새) 원본에 저장 */
  reminder?: EventReminder;
  /** (#248) "ALL" = 모두(나중 합류자 포함), 배열 = 멤버 userId. 생성에서 생략 = [나], 수정에서 생략 = 그대로.
   *  "이 일정만" 수정에는 싣지 않는다 (서버 400) */
  participants?: "ALL" | number[];
  /** (#343) 일정 색 (MEMBER_COLORS 키 하나). null = 자동(참여자 색). 생성에서 생략 = 자동, 수정에서 생략 = 그대로.
   *  반복 "이 일정만" 수정에는 싣지 않는다 (서버 400, D-215). 옛 API 응답에는 없음 = 자동 */
  color?: string | null;
  /** (#199) 장소. 생성에서 생략 = 없음, 수정에서 생략 = 그대로, null = 지우기. 반복 "이 일정만" 으로도 바꿀 수 있다 */
  place?: PlaceInput | null;
  /** (#566) 날짜를 음력으로 골라 넣었는지 (D-298). 생성에서 생략 = false, 수정에서 생략 = 그대로.
   *  반복 "이 일정만" 수정에는 싣지 않는다 (서버 400, 색과 같은 원본 단위). 옛 API 응답에는 없음 = false */
  lunarInput?: boolean;
};

/**
 * (#199) 보내는 장소 (D-242, D-259). 검색 결과의 이름, 주소, 좌표는 보내지도 저장하지도 않는다.
 * 직접 적은 장소는 text, 카카오에서 고른 장소는 kakaoPlaceId + query(고를 때 사용자가 적은 검색어),
 * 네이버에서 고른 장소는 naverKey(이름 + 주소 해시, 서버가 만든 값) + query
 */
export type PlaceInput = { text?: string | null; query?: string | null; kakaoPlaceId?: string | null; naverKey?: string | null };

/** (D-259) 장소 검색 출처 */
export type PlaceProvider = "kakao" | "naver";

/**
 * (#199) 받는 장소. 이름, 주소, 좌표는 보일 때 GET /places/resolve 로 다시 찾는다. provider 는 고른 장소의 출처(직접 적은 장소는 null).
 * url 은 카카오면 카카오맵 장소 상세, 네이버면 검색어로 네이버 지도 검색. 옛 API 응답에는 naverKey, provider 가 없을 수 있다
 */
export type Place = {
  text: string | null;
  query: string | null;
  kakaoPlaceId: string | null;
  naverKey?: string | null;
  provider?: PlaceProvider | null;
  url: string | null;
};

/** (#199) GET /places/search 후보 하나. provider 가 kakao 면 kakaoPlaceId, naver 면 naverKey */
export type PlaceCandidate = {
  provider: PlaceProvider;
  kakaoPlaceId: string | null;
  naverKey: string | null;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  category: string | null;
};

/** (#199) GET /events/search 한 줄. 반복이면 event 는 회차 하나 (occurrence 채움) */
export type EventSearchItem = {
  event: Event;
  group: { id: number; name: string; publicCode: string };
  matched: ("title" | "memo" | "place")[];
  upcoming: boolean;
};
export type EventSearchResult = { items: EventSearchItem[]; hasMore: boolean };

export type Event = Omit<EventInput, "repeat" | "repeatUntil" | "reminder" | "participants" | "place"> & {
  id: number;
  groupId: number;
  /** (#311) 주소용 공개 코드 (`/events/<코드>`) */
  publicCode: string;
  creator: Member;
  createdAt: string;
  updatedAt: string;
  repeat: Repeat | null;
  repeatUntil: string | null;
  /** 회차의 원래 날짜 (KST). 한 번짜리는 null. 화면 키는 eventKey() */
  occurrence: string | null;
  /** 반복이면 원본 첫 회차 시작 ("매주 목요일" 표시용) */
  seriesStartsAt: string | null;
  /** (#228) 반복 기준 날짜 'YYYY-MM-DD'. 매월은 일, 매년은 월일. null 이면 seriesStartsAt 의 날짜 (D-71) */
  repeatAnchor: string | null;
  /** (#188) 그 회차의 실제 알림 (예외 반영). 옛 API 는 없음 */
  reminder?: EventReminder;
  /** (#248) all 이면 members 는 그 팀 지금 멤버 전원, 아니면 참여자 (0 = 참여자 없음). 가입순. 반복 회차는 원본 값.
   *  옛 API 는 없음 → lib/participants participantsOf 가 등록자로 대신한다 */
  participants?: { all: boolean; members: Member[] };
  /** (#190) 그 회차의 참석 여부 집계. 옛 API 는 없음 → 응답 줄을 그리지 않는다 */
  rsvp?: RsvpSummary;
  /** (#190) 그 회차의 반응 집계. 옛 API 는 없음 */
  reactions?: ReactionSummary;
  /** (#199) 장소 (반복 회차는 예외 반영). 옛 API 는 없음 = 장소 없음 */
  place?: Place | null;
};

/** (#190) 참석 여부. 응답 안 함은 null */
export type Rsvp = "GOING" | "NOT_GOING" | "MAYBE";
/** (#190) 짧은 반응. 화면 글자: 좋아요, 기대돼요, 확인했어요 */
export type Reaction = "LIKE" | "EXCITED" | "ACK";

/** (#190) pending = 참여자 중 아직 응답하지 않은 사람 수 */
export type RsvpSummary = { going: number; notGoing: number; maybe: number; pending: number; mine: Rsvp | null };
export type ReactionSummary = Record<Reaction, number> & { mine: Reaction | null };

/** (#190) 단건의 사람별 응답 (참여자 가입순). stale = 응답한 뒤 그 회차 시각이 바뀜 */
export type RsvpMember = { member: Member; status: Rsvp | null; respondedAt: string | null; stale: boolean };
export type ReactionMember = { member: Member; reaction: Reaction };

/** PATCH 본문. "이후 모두" 에서 날짜를 그대로 두면 startsAt, endsAt 을 빼고 보낸다 (QA3-M3) */
export type EventPatchInput = Omit<EventInput, "startsAt" | "endsAt"> & Partial<Pick<EventInput, "startsAt" | "endsAt">>;

/** 단건 GET 응답. 이 회차보다 뒤에 "이 일정만" 예외가 있는지 */
export type EventDetailData = Event & {
  hasLaterExceptions: boolean;
  /** (#190) 단건에만. 옛 API 는 없음 */
  rsvpMembers?: RsvpMember[];
  reactionMembers?: ReactionMember[];
};

/** 기념일 종류 (api.md 2.4, D-62): 함께한 날 세기(기본) / 매년 반복 / 그날만 */
export type AnniversaryKind = "COUNT_UP" | "YEARLY" | "ONCE";

/** (#269) 기념일 알림 시점: 당일 / 하루 전 / 일주일 전, 모두 오전 9시 KST. 빈 배열 = 알림 없음 */
export type AnniversaryReminder = "DAY_OF" | "DAY_BEFORE" | "WEEK_BEFORE";

export type Anniversary = {
  id: number;
  groupId: number;
  name: string;
  date: string; // YYYY-MM-DD (KST). (#562) calendar LUNAR 면 음력 연월일
  kind: AnniversaryKind;
  /** (#562) 달력 종류. 응답에 없으면(옛 캐시) SOLAR */
  calendar?: CalendarKind;
  /** (#562) 음력 윤달 */
  isLeapMonth?: boolean;
  /** (#269) 당일, 하루 전, 일주일 전 순. #269 전 API 응답에는 없다 (lib/anniversary-reminder.ts remindersOf) */
  reminders?: AnniversaryReminder[];
  creator: Member;
  createdAt: string;
  /** (#305) 멤버 생일을 기념일 모양으로 바꾼 항목이면 그 사람 userId (lib/birthday.ts). 서버 기념일에는 없다 */
  birthdayOf?: number;
};

/** (#305) GET /groups/:id/birthdays 한 줄. date 는 'MM-DD' (연도 없음). (#562) 음력이면 음력 월일 */
export type Birthday = { member: Member; date: string; calendar?: CalendarKind; isLeapMonth?: boolean };

/** (#305) GET /me, PATCH /me/birthday 의 내 생일. date 'MM-DD' 또는 null, reminders 는 팀원에게 알리는 시점. (#562) 달력 종류, 윤달 */
export type BirthdaySettings = { date: string | null; calendar?: CalendarKind; isLeapMonth?: boolean; reminders: AnniversaryReminder[] };

export type AnniversaryInput = {
  name: string;
  date: string;
  kind?: AnniversaryKind;
  reminders?: AnniversaryReminder[];
  /** (#562) */
  calendar?: CalendarKind;
  isLeapMonth?: boolean;
};

export type FreeSlots = {
  slots: { startsAt: string; endsAt: string }[];
  memberCount: number;
};

export type NewsAction = "CREATED" | "UPDATED" | "DELETED";

/** 일정 기록 한 줄. v=2 응답에서는 kind: "EVENT" 가 붙는다 (#191) */
export type NewsItem = {
  kind?: "EVENT";
  id: number;
  action: NewsAction;
  eventId: number | null;
  /** (#311) 원본의 공개 코드. 삭제됐으면 null */
  eventCode: string | null;
  title: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  /** 변경 시점의 반복 주기 (#187) */
  repeat: Repeat | null;
  /** 반복 일정에서 고른 범위. 한 번짜리, 새 반복 추가는 null */
  scope: "THIS" | "FOLLOWING" | null;
  /** 범위를 고른 회차 날짜 (KST) */
  occurrence: string | null;
  actor: Member;
  createdAt: string;
  isNew: boolean;
};

/** (#191) 팀 활동 기록 종류 (api.md 2.6). 모르는 종류는 화면에서 거른다 */
export type ActivityType =
  | "ANNIVERSARY_CREATED"
  | "ANNIVERSARY_UPDATED"
  | "ANNIVERSARY_DELETED"
  | "MEMBER_JOINED"
  | "MEMBER_LEFT"
  | "MEMBER_DELETED"
  | "GROUP_RENAMED"
  /** (#279) ICS 파일로 일정을 가져옴. payload { count } */
  | "EVENTS_IMPORTED"
  /** (#190) 참석 여부를 정하거나 바꿈. payload RsvpActivityPayload */
  | "EVENT_RSVP"
  /** (#189) 약속 투표를 열었다 { pollId, code, title }, 시간을 정했다 (+ eventCode, startsAt, endsAt, allDay) */
  | "POLL_CREATED"
  | "POLL_CLOSED"
  // (#587) 내가 만든 일정 공유를 담은 사람 수. 저장된 기록이 아니라 서버가 목록 때 만든다
  | "EVENT_SAVED";

/** (#190) 참석 여부 기록. occurrence 는 반복 회차만, 한 번짜리는 null */
export type RsvpActivityPayload = {
  eventId: number;
  eventCode: string;
  occurrence: string | null;
  title: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  status: Rsvp;
};

export type AnniversaryField = "name" | "date" | "kind";

/** 기념일 3종: 바뀐 뒤 값(삭제는 삭제 전 값). 수정이면 바뀐 필드와 그 필드의 이전 값 */
export type AnniversaryActivityPayload = {
  name: string;
  date: string;
  kind: AnniversaryKind;
  /** (#562) 음력이면 "LUNAR" (date 는 음력 연월일), 윤달이면 true. 양력 기록에는 없다 */
  calendar?: "LUNAR";
  isLeapMonth?: true;
  changed?: AnniversaryField[];
  before?: Partial<{ name: string; date: string; kind: AnniversaryKind; calendar: "LUNAR"; isLeapMonth: true }>;
};

/** (#191) 팀 활동 한 줄 (기념일 변경, 멤버 합류와 나가기, 팀 이름 변경) */
export type ActivityNewsItem = {
  kind: "ACTIVITY";
  id: number;
  type: ActivityType;
  /** 나간 사람, 탈퇴자는 기록 시점 이름 스냅샷 + 회색. (#587) EVENT_SAVED 는 null (담은 사람은 수만) */
  actor: Member | null;
  /** 기념일 3종의 대상. 삭제된 기념일이면 null */
  anniversaryId: number | null;
  /** (#587) 담기 { count, title, startsAt, endsAt, allDay, eventCode, occurrence }. 기념일 3종 AnniversaryActivityPayload, 팀 이름 { from, to }, 가져오기 { count }, 멤버 3종 {} (#274 일정 링크 합류는 { via: "EVENT_SHARE" }) */
  payload: Partial<AnniversaryActivityPayload> & { from?: string; to?: string; count?: number; via?: string } & Partial<Omit<RsvpActivityPayload, "title">> &
    Partial<PollActivityPayload>;
  createdAt: string;
  isNew: boolean;
};

/** (#189) 투표 기록 payload. title 은 투표 제목(정하면 일정 제목) */
export type PollActivityPayload = {
  pollId: number;
  code: string;
  title: string;
  eventId: number;
  eventCode: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
};

/** 새 소식 한 줄. 키는 `${kind}:${id}` (두 기록의 id 가 겹칠 수 있다) */
export type NewsEntry = NewsItem | ActivityNewsItem;

export type News = { items: NewsEntry[]; lastSeenAt: string | null };

/** (#300) 처음 여는 달력. LAST 마지막에 본 달력, PERSONAL 내 달력, GROUP 고정한 팀 (groupId 는 GROUP 일 때만) */
export type StartCalendarMode = "LAST" | "PERSONAL" | "GROUP";
export type StartCalendar = { mode: StartCalendarMode; groupId: number | null };

/** (#586) 초대 권유. NONE 권할 때가 아님, SHOW 권한다, CLOSED 닫은 지 30일 안 */
export type InviteNudge = "NONE" | "SHOW" | "CLOSED";

export type Me = {
  id: number;
  nickname: string;
  profileImageUrl: string | null;
  createdAt: string;
  /** (#300) GET /me 에만 있다. PATCH /me 응답에는 없어 화면이 앞 값을 이어 쓴다 */
  startCalendar?: StartCalendar;
  /** (#305) GET /me 에만 있다 (PATCH /me 응답에는 없어 앞 값을 이어 쓴다) */
  birthday?: BirthdaySettings;
  /** (#562) 달력 칸에 음력 날짜 보이기 (D-297). GET /me 에만, 옛 API 는 없음 = 끔 */
  showLunar?: boolean;
  /** (#620) 새 일정 기본 알림 (D-304). 옛 API 는 없음 */
  defaultReminders?: ReminderDefaults;
  /** (#586) 달력 위 초대 권유 (D-306). GET /me 에만, 옛 API 는 없음 = NONE */
  inviteNudge?: InviteNudge;
  /** (#450) AI 비서. GET /me 에만 있다. 옛 API 는 없음 = 버튼을 그리지 않는다 */
  assistant?: AssistantMeta;
  /** (#515) 역할과 관리자 여부, 안 본 공지가 있는지. GET /me 에만 있다 (D-285) */
  role?: UserRole;
  isAdmin?: boolean;
  hasUnreadNotice?: boolean;
};

/** (#515) 사용자 역할 (D-285) */
export type UserRole = "user" | "admin";

/** (#515) 공지 종류 */
export type NoticeKind = "notice" | "update" | "maintenance";

/** (#515) 공개 목록 한 줄. unread 는 로그인했을 때만 true 가 될 수 있다 */
export type NoticeListItem = { id: number; title: string; kind: NoticeKind; pinned: boolean; publishedAt: string; unread: boolean };

/** (#515) 공지 상세, 관리자 목록 한 줄. publishedAt null = 초안 */
export type Notice = {
  id: number;
  title: string;
  body: string;
  kind: NoticeKind;
  pinned: boolean;
  publishedAt: string | null;
  /** (#528) 푸시를 보낸 시각. null = 안 보냄. 한 공지는 한 번만 (D-287) */
  pushedAt: string | null;
  /** (#538) 앱, 웹을 열 때 한 번 창으로 띄운다 (D-291). 옛 API 응답에는 없다 */
  popup?: boolean;
  createdAt: string;
  updatedAt: string;
};

/** (#538) 달력 위 "새 공지: 제목" 띠 (D-291) */
export type NoticeBanner = { id: number; title: string; kind: NoticeKind; publishedAt: string };
/** (#538) 팝업 공지. preview 는 본문 첫 문단 (서버가 200자에서 자른다) */
export type NoticePopup = NoticeBanner & { preview: string };
/** (#538) GET /notices/attention */
export type NoticeAttention = { popup: NoticePopup | null; banner: NoticeBanner | null };

/** (#544) 공지를 처음 연 경로 (D-293). detail = 경로를 모름(주소 직접, 공유 링크, 옛 푸시) */
export type NoticeReadVia = "list" | "detail" | "push" | "popup" | "banner";

/** (#544) 관리자 공지 목록 한 줄. readCount = 읽은 사람 수 (옛 API 응답에는 없다) */
export type AdminNotice = Notice & { readCount?: number };

/** (#544) GET /admin/notices/:id/stats. 비율 기준: push = 푸시 대상 사용자 중, users = 전체 사용자 중 (푸시를 보내지 않은 공지) */
export type NoticeStats = {
  noticeId: number;
  publishedAt: string | null;
  pushedAt: string | null;
  /** 푸시를 보내지 않았으면 null. status PENDING 이면 아직 펼치기 전 (대상 0) */
  push: {
    status: "PENDING" | "DISPATCHED" | "CANCELLED" | "SKIPPED";
    dispatchedAt: string | null;
    targetUsers: number;
    devices: number;
    sent: number;
    delivered: number;
    failed: number;
    pending: number;
  } | null;
  reads: { total: number; byVia: Record<NoticeReadVia, number>; pushOpened: number };
  /** 0~1. 기준 수가 0 이면 null */
  readRate: number | null;
  readRateBasis: { of: "push" | "users"; read: number; total: number };
};

/** (#544) 읽은 사람(또는 푸시 대상 중 안 읽은 사람) 한 줄. id 는 사용자 id. 안 읽은 사람은 firstReadAt, via 가 null */
export type NoticeReader = { id: number; nickname: string; profileImageUrl: string | null; firstReadAt: string | null; via: NoticeReadVia | null };

/** (#539) 기종별 앱 최신, 최소 버전 (D-292). 버전 null = 그 안내를 하지 않음. storeUrl 은 정하지 않았으면 기본 스토어 주소 */
export type AppRelease = { platform: "ios" | "android"; latestVersion: string | null; minVersion: string | null; storeUrl: string; updatedAt: string | null };

/** (#515) 페이지 응답. nextCursor 가 null 이면 끝 */
export type Page<T> = { items: T[]; nextCursor: number | null };

/** (#515) 관리자 사용자 목록 한 줄 */
/** (#528) 관리자 화면의 쓰는 곳. (#532) 접속 기록(UserClient)을 먼저, 없으면 푸시 기기 */
export type AdminPlatform = "ios" | "android" | "web";
/** (#532) 기종 하나의 마지막 접속. appVersion 은 앱만 (web 은 null) */
export type AdminPlatformSeen = { platform: AdminPlatform; appVersion: string | null; lastSeenAt: string };

export type AdminUser = {
  id: number;
  nickname: string;
  role: UserRole;
  profileImageUrl: string | null;
  createdAt: string;
  providers: string[];
  /** (#528, #532) 접속 기록이나 푸시 기기가 있는 기종(ios, android, web 순). 아무 기록도 앱 로그인도 없으면 ["web"], 앱 로그인만 있으면 [] (기종 모름) */
  platforms: AdminPlatform[];
  /** (#528, #532) 기종마다 앱 버전과 마지막 접속 */
  platformLastSeen: AdminPlatformSeen[];
  /** (#528) 마지막 앱 로그인. 없으면 null */
  lastAppLoginAt: string | null;
};

/** (#515) 운영 숨김 상태 (D-286) */
export type HiddenState = { reason: string; hiddenAt: string; hiddenBy: { id: number; nickname: string } | null };

/** (#528) 관리자 화면의 사람 요약 (개인 달력 주인, 팀 멤버 미리 보기) */
export type AdminPerson = { id: number; nickname: string; profileImageUrl: string | null };

/** (#515) 관리자 팀 목록 한 줄. (#528) owner 는 개인 달력의 주인(팀은 null), memberPreview 는 먼저 들어온 3명까지 */
export type AdminGroup = {
  id: number;
  name: string;
  type: GroupType;
  owner: AdminPerson | null;
  memberPreview: AdminPerson[];
  memberCount: number;
  eventCount: number;
  createdAt: string;
  hidden: HiddenState | null;
};

/** (#515) 관리자 팀 상세 */
export type AdminGroupDetail = AdminGroup & {
  members: { userId: number; nickname: string; displayName: string | null; joinedAt: string }[];
  recentEvents: { id: number; title: string; startsAt: string; allDay: boolean; repeat: string | null; hidden: boolean }[];
};

/** (#515) 관리자 일정 목록 한 줄 (제목만, 메모와 장소는 상세) */
export type AdminEvent = {
  id: number;
  title: string;
  /** (#528) type, 개인 달력이면 주인 */
  group: { id: number; name: string; hidden: boolean; type: GroupType; owner: AdminPerson | null };
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  repeat: string | null;
  creator: { id: number; nickname: string } | null;
  createdAt: string;
  hidden: HiddenState | null;
};

export type AdminEventDetail = AdminEvent & { memo: string | null; place: string | null };

/** (#515) 관리자 사용자 상세 */
/** (#528) 관리자 사용자 상세의 푸시 기기 한 줄 (토큰 없음) */
export type AdminPushDevice = { platform: "IOS" | "ANDROID"; appVersion: string; createdAt: string; lastSeenAt: string };

/** (#528) 관리자 사용자 상세의 알림 설정 (읽기 전용). settings 는 그 사람의 내 정보 > 알림 과 같은 모양 */
export type AdminUserNotifications = { settings: NotificationSettings; devices: AdminPushDevice[] };

export type AdminUserDetail = { user: AdminUser; teams: AdminGroup[]; notifications: AdminUserNotifications };

/** (#515) 관리자 조치 기록 한 줄 (D-286) */
export type AdminActionLog = {
  id: number;
  action: string;
  /** (#536) 신고 처리(report_resolve, report_dismiss)는 신고 대상의 종류와 번호 */
  targetType: "notice" | "user" | "group" | "event" | "app_release";
  targetId: number;
  reason: string | null;
  createdAt: string;
  admin: { id: number; nickname: string } | null;
};

/** (#536) 신고 (api.md 2.18, D-289) */
export type ReportTargetType = "group" | "event" | "user";
export type ReportReason = "spam" | "abuse" | "illegal" | "privacy" | "other";
export type ReportStatus = "open" | "resolved" | "dismissed";

/** (#536) POST /reports 응답. duplicate 면 접수 중인 내 신고가 이미 있어 새로 만들지 않았다 */
export type ReportReceipt = {
  id: number;
  targetType: ReportTargetType;
  targetId: number;
  reason: ReportReason;
  status: ReportStatus;
  createdAt: string;
  duplicate: boolean;
};

/** (#536) 관리자 신고 목록 한 줄 = 대상 하나. target 은 지워졌으면 null */
export type AdminReportGroup = {
  targetType: ReportTargetType;
  targetId: number;
  target: { title: string; hidden: boolean; group: { id: number; name: string; type: GroupType } | null } | null;
  count: number;
  openCount: number;
  reasons: { reason: ReportReason; count: number }[];
  status: ReportStatus;
  firstReportedAt: string;
  lastReportedAt: string;
  latestReportId: number;
};

/** (#536) 대상 상세의 신고 한 건 */
export type AdminReport = {
  id: number;
  reason: ReportReason;
  detail: string | null;
  status: ReportStatus;
  createdAt: string;
  reporter: { id: number; nickname: string } | null;
  resolvedBy: { id: number; nickname: string } | null;
  resolvedAt: string | null;
  resolution: string | null;
};

/** (#536) 대상 미리 보기. 팀, 일정은 관리자 상세와 같은 모양, 사용자는 그 사람의 팀 */
export type AdminReportTargetDetail =
  { type: "group"; group: AdminGroupDetail } | { type: "event"; event: AdminEventDetail } | { type: "user"; user: AdminUser; teams: AdminGroup[] };

export type AdminReportTarget = {
  targetType: ReportTargetType;
  targetId: number;
  target: AdminReportTargetDetail | null;
  openCount: number;
  reports: AdminReport[];
};

/** (#537) 관리자 대시보드 (api.md 2.19, D-290) */
export type AdminStatsRange = 7 | 30;
export type AdminStatsDay = { day: string; signups: number; activeUsers: number; assistantMessages: number; assistantUsers: number };
/** (#585) 초대 깔때기에서 센 곳과 단계 (api.md 2.20, D-307) */
export type FunnelSource = "INVITE" | "EVENT_SHARE" | "WELCOME";
export type FunnelStep = "VIEW" | "LOGIN";
export type AdminFunnelSource = {
  source: FunnelSource;
  views: number;
  logins: number;
  signups: number;
  /** 소개 페이지는 null */
  joins: number | null;
  /** (#587) 내 달력에 담기. 일정 공유만 값. 옛 API 는 없음 */
  saves?: number | null;
  activated: number;
};

export type AdminStats = {
  range: AdminStatsRange;
  from: string;
  to: string;
  generatedAt: string;
  days: AdminStatsDay[];
  totals: {
    users: number;
    teams: number;
    personalCalendars: number;
    events: number;
    notices: number;
    openReports: number;
    activeUsers: number;
    signupsInRange: number;
    assistantMessagesInRange: number;
  };
  platforms: { ios: number; android: number; web: number; unknown: number };
  funnel: { countedSince: string | null; sources: AdminFunnelSource[] };
};

export type InvitePreview = {
  groupName: string;
  memberCount: number;
  /** (#196) 링크의 by 가 이 팀 현재 멤버의 표식일 때 그 사람의 팀 표시 이름 */
  inviter: { nickname: string } | null;
  /** (#196) 로그인한 내가 이미 멤버. 그때만 groupId, groupCode 가 있다 */
  isMember: boolean;
  groupId: number | null;
  /** (#311) `/calendar?team=<코드>` 로 간다 */
  groupCode: string | null;
};

/**
 * (#193) 내 외부 캘린더 구독 주소 (api.md 2.12). 팀마다 사람마다 하나.
 * httpsUrl 은 복사용, webcalUrl 은 애플 캘린더 구독 창, googleAddUrl 은 구글 캘린더 "URL로 추가" (컴퓨터 웹에서만)
 */
export type CalendarFeed = {
  httpsUrl: string;
  webcalUrl: string;
  googleAddUrl: string;
  includeMemo: boolean;
  includeAnniversaries: boolean;
  createdAt: string;
  /** 외부 캘린더가 마지막으로 가져간 시각 (1분 단위). 아직 없으면 null */
  lastFetchedAt: string | null;
};

/** (#274) 보내는 쪽 일정 링크 (api.md 2.10). url = `${WEB_ORIGIN}/join/e/${token}` */
export type EventShareLink = { token: string; url: string; expiresAt: string };

/** (#274) 받는 쪽 미리보기 (api.md 2.10). 메모, 참여자, 등록자, id(비멤버)는 없다 */
export type EventSharePreview = {
  groupName: string;
  memberCount: number;
  sharer: { displayName: string } | null;
  /** (#343) color: 일정 색. null(자동)이나 옛 API(없음)면 카드는 기본 강조색 */
  event: { title: string; startsAt: string; endsAt: string; allDay: boolean; repeat: Repeat | null; occurrence: string | null; color?: string | null };
  expiresAt: string;
  viewer:
    | { member: true; groupId: number; eventId: number; groupCode: string; eventCode: string; occurrence: string | null; date: string }
    // (#587) saved: 내 달력에 담아 둔 사본. 옛 API 는 없음
    | { member: false; saved?: EventShareSaved | null };
};

/** (#587) 담아 둔 사본의 주소 */
export type EventShareSaved = { groupCode: string; eventCode: string };

/** (#587) POST /event-shares/:token/save. groupId 는 내 개인 달력 */
export type EventShareSaveResult = EventShareSaved & { groupId: number; created: boolean };

/** (#274) 일정 링크 합류 결과. 착지 정보 (#311 eventCode 로 `/events/<코드>`) */
export type EventShareJoin = { group: GroupDetail; eventId: number; eventCode: string; occurrence: string | null; date: string };

// api.md 2.2 멤버 색, 일정 색 팔레트 (자동 배정, 설정 화면, 일정 폼). 화면 이름은 lib/colors COLOR_NAMES (8번째 = 핑크, D-215)
export const MEMBER_COLORS = ["#F26D6D", "#F2994A", "#F2C94C", "#6FCF97", "#56CCF2", "#5B6CF4", "#A66CF4", "#F279B5"] as const;

// ── (#279) ICS 파일 가져오기 (api.md 2.9) ──

/** (#314) all = 파일 전체 */
export type ImportRange = "future" | "year" | "all";
export type ImportParticipants = "ALL" | "ME";
export type ImportSkipReason = "DUPLICATE" | "CANCELLED" | "TOO_OLD" | "TOO_LONG" | "INVALID" | "OVER_LIMIT";
export type ImportWarning = "UNKNOWN_TZID" | "TRUNCATED_TITLE";

export type ImportPreview = {
  /** 파일 안 VEVENT 수 */
  total: number;
  /** 넣을 일정 수 (반복으로 옮긴 것은 1개, 펼친 회차는 각각) */
  toCreate: number;
  recurringKept: number;
  /** 반복을 옮길 수 없어 펼친 회차 수와 그 원본 수 */
  expanded: number;
  expandedSeries: number;
  skipped: { reason: ImportSkipReason; count: number }[];
  firstStartsAt: string | null;
  lastStartsAt: string | null;
  warnings: ImportWarning[];
  sample: { title: string; startsAt: string; endsAt: string; allDay: boolean; repeat: Repeat | null }[];
  /** (#314) 넣을 일정 전부 (시작 순, 최대 1,000). key 를 넣기 요청의 include 로 돌려준다 */
  items: ImportItem[];
};

/** (#314) 미리보기 목록의 한 줄. key 는 서버의 중복 방지 해시 */
export type ImportItem = { key: string; title: string; startsAt: string; endsAt: string; allDay: boolean; repeat: Repeat | null };

export type ImportResult = {
  importId: number | null;
  created: number;
  skipped: { reason: ImportSkipReason; count: number }[];
};

/* ---------- (#276) 할 일 목록 (api.md 2.11) ---------- */

/** 목록 화면 한 줄. 마지막으로 바꾼 사람(editor)은 탈퇴했으면 "탈퇴한 멤버" */
export type TodoListSummary = {
  id: number;
  publicCode: string;
  name: string;
  openCount: number;
  doneCount: number;
  editor: Member;
  updatedAt: string;
};

export type TodoList = {
  id: number;
  publicCode: string;
  groupId: number;
  groupCode: string;
  name: string;
  creator: Member;
  editor: Member;
  createdAt: string;
  updatedAt: string;
};

export type TodoItem = {
  id: number;
  listId: number;
  text: string;
  done: boolean;
  doneAt: string | null;
  /** 미완료면 null */
  doneBy: Member | null;
  creator: Member;
  createdAt: string;
  updatedAt: string;
};

/** GET /todo-lists/:code */
export type TodoListDetail = { list: TodoList; items: TodoItem[] };

/* ---------- (#189) 약속 투표 (api.md 2.13) ---------- */

export type PollStatus = "OPEN" | "CLOSED";

/** 후보 하나. past = 시작이 지났다 (고를 수도 정할 수도 없다). voters 는 가입순 */
export type PollOption = { id: number; startsAt: string; endsAt: string; allDay: boolean; past: boolean; voters: Member[] };

export type Poll = {
  id: number;
  publicCode: string;
  groupId: number;
  groupCode: string;
  title: string;
  status: PollStatus;
  deadline: string | null;
  /** 마감이 지났다 (진행 중만). 표는 못 하고 정하기는 된다 */
  expired: boolean;
  creator: Member;
  createdAt: string;
  closedAt: string | null;
  /** 정해서 생긴 일정. 지워졌으면 null */
  eventId: number | null;
  eventCode: string | null;
  decidedOptionId: number | null;
  participants: { all: boolean; members: Member[] };
  options: PollOption[];
  myVotes: number[];
  canVote: boolean;
};

/** 홈 "정하는 중" 카드 */
export type PollSummary = {
  id: number;
  publicCode: string;
  title: string;
  status: PollStatus;
  deadline: string | null;
  expired: boolean;
  eventId: number | null;
  eventCode: string | null;
  voterCount: number;
  targetCount: number;
  votedByMe: boolean;
  /** 모든 후보가 지났다 ("지난 투표") */
  allPast: boolean;
  createdAt: string;
  closedAt: string | null;
};

export type PollOptionInput = { startsAt: string; endsAt: string; allDay: boolean };

export type PollInput = { title: string; options: PollOptionInput[]; deadline?: string | null; participants?: "ALL" | number[] };

/** 정하기 응답. warning BUSY_NOW = 그 사이 대상 중 누가 그 시간에 일정이 생겼다 (정하기는 됐다) */
export type PollConfirmResult = { poll: Poll; event: Event; warning: "BUSY_NOW" | null };

/** (#198) 내 정보 > 로그인 방법 한 줄 (GET /me/auth-accounts) */
export type AuthAccount = {
  id: number;
  provider: "KAKAO" | "APPLE" | "EMAIL" | "GOOGLE" | "NAVER" | "DEV";
  /** 이메일은 가린 주소, 카카오 "카카오 계정", Apple "Apple ID" */
  label: string;
  createdAt: string;
};

/** (#198) POST /me/auth-accounts 결과 */
export type LinkResult = { account: AuthAccount; absorbed: boolean };
