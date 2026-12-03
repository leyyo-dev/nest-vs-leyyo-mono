import { Input, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import { BikeIdDto } from './bike.dto.ts';

/** An entry of the history of a bike, as the keeper stored it. */
export interface HistoryRow {
  readonly event: string;
  readonly revision: number;
  readonly at: string;
  readonly by: Readonly<Record<string, string>>;
  readonly isSystem: boolean;
  readonly fields: readonly string[];
  readonly values: Readonly<Record<string, unknown>>;
}

/** Who changed a bike, when, and what. */
@Controller({ path: '/bikes' })
export class HistoryController {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** The history of a bike, oldest first. */
  @Get('/:id/history')
  @Input(BikeIdDto)
  @Output('unknown')
  async history(input: BikeIdDto): Promise<readonly HistoryRow[]> {
    const { rows } = await this._db.execute<HistoryRow>(
      `SELECT event, revision, at, by, is_system AS "isSystem", fields, "values"
         FROM nvl_history.histories WHERE entity = 'velo.shop.Bike' AND record_id = $1
        ORDER BY revision, at`,
      [input.id],
    );
    return rows;
  }
}
