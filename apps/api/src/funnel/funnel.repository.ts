import { Injectable } from '@nestjs/common';
import type { FunnelSource, FunnelStep } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class FunnelRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 그날 합계 +1. 한 문장이라 동시에 들어와도 잃지 않는다
   * (Prisma upsert 는 MySQL 에서 행이 없을 때 겹치면 P2002). day 는 KST 'YYYY-MM-DD'
   */
  async increment(
    day: string,
    source: FunnelSource,
    step: FunnelStep,
  ): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO \`FunnelDaily\` (day, source, step, count) VALUES (${day}, ${source}, ${step}, 1)
      ON DUPLICATE KEY UPDATE count = count + 1`;
  }
}
