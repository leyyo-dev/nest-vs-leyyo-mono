import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** The limits of the shop as this process has them now. */
@Controller('limits')
export class LimitsController {
  constructor(private readonly config: ConfigService) {}

  /** The most items one order takes: `LIMITS_MAX_ITEMS` of the env file. */
  @Get()
  read(): { maxItems: number } {
    return { maxItems: Number(this.config.get<string>('LIMITS_MAX_ITEMS')) };
  }
}
