import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import { CHUNK_BYTES } from '../videos/chunked-videos.controller.ts';
import { PrjConfig } from './prj.config.ts';

/** The largest form the shop takes, its video and its fields together: 2 GiB. */
const UPLOAD_LIMIT_BYTES = 2 * 1024 * 1024 * 1024;

/** Attaches the HTTP server on `PRJ_HOST` and `PRJ_PORT` once the config is loaded. */
@Injectable()
export class ShopAppSetup {
  /** Attaches the server of `node:http`; forms are read up to 2 GiB, a PATCH up to one chunk. */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    NodeHttpProvider.create()
      .http({
        port: prj.port,
        host: prj.host,
        uploadLimitBytes: UPLOAD_LIMIT_BYTES,
        // A chunk of an upload is the body of a PATCH.
        bodyLimitBytes: CHUNK_BYTES,
      })
      .attach();
  }
}
