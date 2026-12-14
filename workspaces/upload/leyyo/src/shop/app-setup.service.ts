import { Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';

/** The largest form the shop takes, its photo and its fields together: 32 MiB. */
const UPLOAD_LIMIT_BYTES = 32 * 1024 * 1024;

/** Attaches the HTTP server on 127.0.0.1 and `PORT` once the config is loaded. */
@Injectable()
export class ShopAppSetup {
  /** Attaches the server of `node:http`; forms are read up to `UPLOAD_LIMIT_BYTES`. */
  @OnBootstrap()
  attach(): void {
    NodeHttpProvider.create()
      .http({ host: '127.0.0.1', uploadLimitBytes: UPLOAD_LIMIT_BYTES })
      .attach();
  }
}
