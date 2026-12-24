import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** A change of one key of the config, as the team's route takes it. */
interface ConfigChange {
  key: string;
  value: string;
}

/**
 * The runtime switch `@nestjs/config` has: `ConfigService#set` changes a value of the process and
 * `changes$` tells its listeners. The route around it is the team's, like the one of
 * `Logger.overrideLogger`.
 */
@Controller('admin/config')
export class ConfigChangesController {
  /** What `changes$` delivered to this process, as `path old -> new`. */
  private readonly _heard: string[] = [];

  constructor(private readonly config: ConfigService) {
    this.config.changes$.subscribe((c) => {
      this._heard.push(`${c.path} ${String(c.oldValue)} -> ${String(c.newValue)}`);
    });
  }

  /** Sets one key of this process. */
  @Post()
  @HttpCode(204)
  set(@Body() body: ConfigChange): void {
    this.config.set(body.key, body.value);
  }

  /** The changes the listener of this process heard. */
  @Get('changes')
  changes(): { heard: string[] } {
    return { heard: this._heard };
  }
}
