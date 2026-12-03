import { config, Injectable, InjectLogger, OnBootstrap, type Logger } from '@leyyo/core';
import { StoreConfig } from './store.config.ts';

/** Logs what the store is reached with when the application starts, as a team does to see its config. */
@Injectable()
export class StartupLog {
  @InjectLogger()
  private accessor _log!: Logger;

  /** One line with the section. */
  @OnBootstrap()
  write(): void {
    this._log.info('store configured', { store: config.get(StoreConfig) });
  }
}
