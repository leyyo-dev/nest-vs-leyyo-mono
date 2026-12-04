import type { Server } from 'node:http';
import { Injectable } from '@leyyo/core';

/** Keeps the `node:http` server of the application, for the probe of the scenarios. */
@Injectable()
export class ServerDesk {
  /** The server, once the setup attached it. */
  server: Server | undefined;
}
