import { Input, logger, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { LogLinesDto, LogRunDto, type LogLines } from './log-lines.dto.ts';

/** The three areas of the shop that write logs, each with a logger of its own name. */
const LOGGERS = ['velo.billing', 'velo.reports', 'velo.orders'] as const;

/** Makes every logger of the shop write one line per level, marked with the run. */
@Controller({ path: '/logs' })
export class LogsController {
  /** Writes a debug, an info, a warn and an error line through each logger. */
  @Get('/:run')
  @Input(LogRunDto)
  @Output(LogLinesDto)
  write(input: LogRunDto): LogLines {
    for (const name of LOGGERS) {
      const log = logger.named(name);
      log.debug(`${input.run} debug`);
      log.info(`${input.run} info`);
      log.warn(`${input.run} warn`);
      log.error(`${input.run} error`);
    }
    return { run: input.run, loggers: [...LOGGERS] };
  }
}
