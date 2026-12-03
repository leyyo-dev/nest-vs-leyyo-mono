import { connect } from 'node:net';
import { config, Injectable } from '@leyyo/core';
import { StockConfig } from './stock.config.ts';
import { StockUnavailableError } from './stock-unavailable.error.ts';

/** The stock of the shop, kept by a server of its own that the store reaches over TCP. */
@Injectable()
export class StockStore {
  /** Reserves a bike; the failure of the connection is wrapped as the store's own error. */
  async reserve(sku: string, quantity: number): Promise<void> {
    try {
      await this._ping();
    } catch (e) {
      throw StockUnavailableError.from(e, { sku, quantity });
    }
  }

  /** Opens a connection to the stock server and closes it; rejects with the error of `node:net`. */
  private _ping(): Promise<void> {
    const { host, port } = config.get(StockConfig);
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
