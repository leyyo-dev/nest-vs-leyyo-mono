import { Body, Controller, HttpCode, Param, Post, type LogLevel } from '@nestjs/common';
import { ContextLevelsLogger } from './context-levels.logger.ts';

/** The route of the hand-written logger: the levels of one context, in this process. */
@Controller('admin/log-levels')
export class ContextLevelsController {
  /** Sets the levels of a context; a body without levels gives it back to the logger's own. */
  @Post(':context')
  @HttpCode(204)
  set(@Param('context') context: string, @Body() body: { levels?: LogLevel[] }): void {
    ContextLevelsLogger.setLevels(context, body.levels);
  }
}
