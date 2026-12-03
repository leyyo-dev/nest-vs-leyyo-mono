import { Body, Controller, HttpCode, Logger, Post, type LogLevel } from '@nestjs/common';

/**
 * The runtime switch NestJS has: `Logger.overrideLogger(levels)` sets the levels of the one
 * logger behind every `Logger` of the process. The route around it is the team's.
 */
@Controller('admin/log-levels')
export class LogLevelsController {
  /** Sets the levels every context of this process writes. */
  @Post()
  @HttpCode(204)
  set(@Body() body: { levels: LogLevel[] }): void {
    Logger.overrideLogger(body.levels);
  }
}
