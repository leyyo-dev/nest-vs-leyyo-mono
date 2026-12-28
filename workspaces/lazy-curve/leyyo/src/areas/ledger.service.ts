import { Fqn, Injectable } from '@leyyo/core';
import pg from 'pg';
import { FQN } from '../leyyo/namespace.ts';

/** The ledger on PostgreSQL, with pg; the client is made, never connected. */
@Fqn(FQN)
@Injectable()
export class LedgerService {
  private readonly _client = new pg.Client({ host: '127.0.0.1', database: 'velo' });

  /** `name` as an SQL literal. */
  quote(name: string): string {
    return this._client.escapeLiteral(name);
  }
}
