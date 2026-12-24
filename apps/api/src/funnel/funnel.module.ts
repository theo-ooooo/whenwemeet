import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { FunnelController } from './funnel.controller.js';
import { FunnelRepository } from './funnel.repository.js';
import { FunnelService } from './funnel.service.js';

/** (#585) 초대 깔때기 세기 (D-307). 대시보드 집계는 AdminModule */
@Module({
  imports: [UsersModule],
  controllers: [FunnelController],
  providers: [FunnelRepository, FunnelService],
})
export class FunnelModule {}
