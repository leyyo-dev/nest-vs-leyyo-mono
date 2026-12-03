import { connect } from 'node:net';
import { Injectable } from '@nestjs/common';
import { ShelfUnavailableError } from './shelf-unavailable.error.ts';

/** The shelf of the bikes that need a repair first, kept by a server the store reaches over TCP. */
@Injectable()
export class ShelfStore {
  /** Looks a bike up; the failure of the connection is wrapped as the store's own error. */
  async lookUp(sku: string): Promise<void> {
    try {
      await this.ping();
    } catch (error) {
      throw new ShelfUnavailableError({ sku }, { cause: error });
    }
  }

  /** Opens a connection to the shelf server and closes it; rejects with the error of `node:net`. */
  private ping(): Promise<void> {
    const host = process.env['SHELF_HOST'] ?? '127.0.0.1';
    const port = Number(process.env['SHELF_PORT'] ?? 7263);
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
