import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.service.js';
import { kstDate } from '../events/recurrence.js';
import type { RecordFunnelDto } from './dto/record-funnel.dto.js';
import { FunnelRepository } from './funnel.repository.js';

/** (#585) 초대 깔때기의 로그인 전 단계 (api.md 2.20, D-307) */
@Injectable()
export class FunnelService {
  constructor(private readonly repo: FunnelRepository) {}

  /** 로그인한 요청은 세지 않는다: 열람과 로그인 누름은 "로그인 전" 만. 사용자는 판정에만 쓰고 저장하지 않는다 */
  async record(dto: RecordFunnelDto, user: AuthUser | null): Promise<void> {
    if (user) return;
    await this.repo.increment(kstDate(new Date()), dto.source, dto.step);
  }
}
