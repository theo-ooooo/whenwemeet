import { IsEnum } from 'class-validator';
import { FunnelSource, FunnelStep } from '../../generated/prisma/enums.js';

/** (#585) POST /funnel */
export class RecordFunnelDto {
  @IsEnum(FunnelSource, {
    message: 'source 는 INVITE, EVENT_SHARE, WELCOME 중 하나여야 해요',
  })
  source!: FunnelSource;

  @IsEnum(FunnelStep, { message: 'step 은 VIEW, LOGIN 중 하나여야 해요' })
  step!: FunnelStep;
}
