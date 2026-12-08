// (#607) 종일 일정은 서버에 KST 자정으로 저장된다. 표시 시간대가 다르면 날짜가 하루 밀려 보이므로
// API 경계(lib/api.ts)에서만 옮긴다: 받을 때 KST 벽시계 → 표시 시간대 같은 벽시계, 보낼 때 그 반대.
// 화면 코드는 종일 일정도 dateKeyOf(startsAt) 그대로 쓴다
import { displayZone, KOREA_ZONE, wallToInstant, zoneOffsetMs } from "./date";

const KEYS = ["startsAt", "endsAt", "seriesStartsAt"] as const;

function moveWall(iso: string, from: string, to: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  return new Date(wallToInstant(t + zoneOffsetMs(t, from), to)).toISOString();
}

function walk(value: unknown, from: string, to: string): unknown {
  if (Array.isArray(value)) return value.map((v) => walk(v, from, to));
  if (value === null || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return value;
  const src = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) out[k] = walk(v, from, to);
  if (src.allDay === true) {
    for (const k of KEYS) if (typeof src[k] === "string") out[k] = moveWall(src[k] as string, from, to);
  }
  return out;
}

export function allDayFromApi<T>(value: T): T {
  const z = displayZone();
  return z === KOREA_ZONE ? value : (walk(value, KOREA_ZONE, z) as T);
}

export function allDayToApi<T>(value: T): T {
  const z = displayZone();
  return z === KOREA_ZONE ? value : (walk(value, z, KOREA_ZONE) as T);
}
