import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.service.js';
import { OptionalUser } from '../auth/current-user.decorator.js';
import { OptionalAuth } from '../auth/jwt-auth.guard.js';
import { RateLimit } from '../rate-limit/rate-limit.decorator.js';
import { RecordFunnelDto } from './dto/record-funnel.dto.js';
import { FunnelService } from './funnel.service.js';

/** (#585) 로그인 전 화면의 열람, 로그인 누름 세기 (api.md 2.20, D-307) */
@Controller('funnel')
export class FunnelController {
  constructor(private readonly funnel: FunnelService) {}

  @Post()
  @HttpCode(200)
  @OptionalAuth()
  @RateLimit('funnel')
  async record(
    @Body() dto: RecordFunnelDto,
    @OptionalUser() user: AuthUser | null,
  ) {
    await this.funnel.record(dto, user);
    return { ok: true };
  }
}
