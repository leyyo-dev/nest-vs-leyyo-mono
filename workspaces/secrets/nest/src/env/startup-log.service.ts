import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { storeConfig } from './store.config.ts';

/** Logs what the store is reached with when the application starts, as a team does to see its config. */
@Injectable()
export class StartupLog implements OnApplicationBootstrap {
  private readonly logger = new Logger(StartupLog.name);

  constructor(@Inject(storeConfig.KEY) private readonly store: ConfigType<typeof storeConfig>) {}

  /** One line with the namespace. */
  onApplicationBootstrap(): void {
    this.logger.log({ msg: 'store configured', store: this.store });
  }
}
