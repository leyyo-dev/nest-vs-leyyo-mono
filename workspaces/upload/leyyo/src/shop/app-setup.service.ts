import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import { PrjConfig } from './prj.config.ts';

/** The largest form the shop takes, its photo and its fields together: 32 MiB. */
const UPLOAD_LIMIT_BYTES = 32 * 1024 * 1024;

/** Attaches the HTTP server on `PRJ_HOST` and `PRJ_PORT` once the config is loaded. */
@Injectable()
export class ShopAppSetup {
  /** Attaches the server of `node:http`; forms are read up to `UPLOAD_LIMIT_BYTES`. */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    NodeHttpProvider.create()
      .http({ port: prj.port, host: prj.host, uploadLimitBytes: UPLOAD_LIMIT_BYTES })
      .attach();
  }
}
