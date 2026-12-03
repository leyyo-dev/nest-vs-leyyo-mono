import { connect } from 'node:net';
import { config, Injectable } from '@leyyo/core';
import { ShelfConfig } from './shelf.config.ts';
import { ShelfUnavailableError } from './shelf-unavailable.error.ts';

/** The shelf of the bikes that need a repair first, kept by a server the store reaches over TCP. */
@Injectable()
export class ShelfStore {
  /** Looks a bike up; the failure of the connection is wrapped as the store's own error. */
  async lookUp(sku: string): Promise<void> {
    try {
      await this._ping();
    } catch (e) {
      throw ShelfUnavailableError.from(e, { sku });
    }
  }

  /** Opens a connection to the shelf server and closes it; rejects with the error of `node:net`. */
  private _ping(): Promise<void> {
    const { host, port } = config.get(ShelfConfig);
    return new Promise((resolve, reject) => {
      const socket = connect({ host, port });
      socket.once('error', reject);
      socket.once('connect', () => {
        socket.end();
        resolve();
      });
    });
  }
}
