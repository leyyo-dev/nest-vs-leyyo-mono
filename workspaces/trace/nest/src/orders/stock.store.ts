import { connect } from 'node:net';
import { Injectable } from '@nestjs/common';
import { StockUnavailableError } from './stock-unavailable.error.ts';

/** The stock of the shop, kept by a server of its own that the store reaches over TCP. */
@Injectable()
export class StockStore {
  /** Reserves a bike; the failure of the connection is wrapped as the store's own error. */
  async reserve(sku: string, quantity: number): Promise<void> {
    try {
      await this.ping();
    } catch (error) {
      throw new StockUnavailableError({ sku, quantity }, { cause: error });
    }
  }

  /** Opens a connection to the stock server and closes it; rejects with the error of `node:net`. */
  private ping(): Promise<void> {
    const host = process.env['STOCK_HOST'] ?? '127.0.0.1';
    const port = Number(process.env['STOCK_PORT'] ?? 7263);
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
