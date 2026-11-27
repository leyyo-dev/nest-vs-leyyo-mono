import { Injectable } from '@nestjs/common';
import pg from 'pg';

/** The ledger on PostgreSQL, with pg; the client is made, never connected. */
@Injectable()
export class LedgerService {
  private readonly _client = new pg.Client({ host: '127.0.0.1', database: 'velo' });

  /** `name` as an SQL literal. */
  quote(name: string): string {
    return this._client.escapeLiteral(name);
  }
}
