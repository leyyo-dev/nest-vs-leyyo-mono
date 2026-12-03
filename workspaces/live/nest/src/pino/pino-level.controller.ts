import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';

/** The runtime switch the nestjs-pino README shows: the level of the root logger. */
@Controller('admin/pino-level')
export class PinoLevelController {
  /** Sets the level of every logger of this process. */
  @Post()
  @HttpCode(204)
  set(@Body() body: { level: string }): void {
    PinoLogger.root.level = body.level;
  }
}
