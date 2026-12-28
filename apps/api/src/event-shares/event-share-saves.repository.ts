import { Injectable } from '@nestjs/common';
import type { EventCreateInput } from '../events/event-write-data.js';
import { EventWritesRepository } from '../events/event-writes.repository.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** (#587) 담기 쓰기 (D-309). 사본 일정과 담기 행을 한 트랜잭션으로 만든다 */
@Injectable()
export class EventShareSavesRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventWritesRepository,
  ) {}

  /** 내 개인 달력 */
  async findPersonalGroup(
    userId: number,
  ): Promise<{ id: number; publicCode: string } | null> {
    const row = await this.prisma.membership.findFirst({
      where: { userId, group: { type: 'PERSONAL' } },
      select: { group: { select: { id: true, publicCode: true } } },
    });
    return row?.group ?? null;
  }

  /**
   * 사본이 있으면 그것, 없으면 만든다. 담기 행을 먼저 넣거나 잠가(ON DUPLICATE KEY UPDATE 는 배타 잠금)
   * 같은 사람의 동시 요청이 차례로 돈다. 뒤 요청은 앞 요청이 이은 사본을 보고 새로 만들지 않는다
   */
  saveTx(
    shareId: number,
    userId: number,
    input: EventCreateInput,
  ): Promise<{ eventCode: string; created: boolean }> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO EventShareSave (shareId, userId, createdAt) VALUES (${shareId}, ${userId}, ${new Date()})
        ON DUPLICATE KEY UPDATE id = id`;
      const [save] = await tx.$queryRaw<
        { id: number; eventId: number | null }[]
      >`SELECT id, eventId FROM EventShareSave WHERE shareId = ${shareId} AND userId = ${userId} FOR UPDATE`;
      if (save.eventId !== null) {
        const { publicCode } = await tx.event.findUniqueOrThrow({
          where: { id: save.eventId },
          select: { publicCode: true },
        });
        return { eventCode: publicCode, created: false };
      }
      const { row } = await this.events.createWithLogInTx(tx, input, userId);
      await tx.eventShareSave.update({
        where: { id: save.id },
        data: { eventId: row.id },
        select: { id: true },
      });
      return { eventCode: row.publicCode, created: true };
    });
  }
}
