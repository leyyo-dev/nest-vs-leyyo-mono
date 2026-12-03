import { Controller, Get, Logger, Param } from '@nestjs/common';

/** The three areas of the shop that write logs, each a `Logger` with a context of its own. */
const LOGGERS = ['velo.billing', 'velo.reports', 'velo.orders'].map((name) => new Logger(name));

/** Makes every logger of the shop write one line per level, marked with the run. */
@Controller('logs')
export class LogsController {
  /** Writes a debug, a log, a warn and an error line through each logger. */
  @Get(':run')
  write(@Param('run') run: string): { run: string } {
    for (const log of LOGGERS) {
      log.debug(`${run} debug`);
      log.log(`${run} info`);
      log.warn(`${run} warn`);
      log.error(`${run} error`);
    }
    return { run };
  }
}
