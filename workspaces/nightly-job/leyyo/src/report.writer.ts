import { setTimeout as sleep } from 'node:timers/promises';
import { config, Injectable } from '@leyyo/core';
import type { SchedulerContext } from '@leyyo/scheduler';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import { ReportFailedError } from './report-failed.error.ts';
import { SampleConfig } from './sample.config.ts';

/**
 * The work of the nightly sales report: here a row when a run starts and its end time when it
 * ends, so the suite sees who ran which night, and which run never ended.
 */
@Injectable()
export class ReportWriter {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** Writes the row of the run, works for `SAMPLE_WORK_MS`, then closes the row. */
  async write(ctx: SchedulerContext): Promise<void> {
    const sample = config.get(SampleConfig);
    await this._db.execute(
      `INSERT INTO ${sample.table} (framework, pid, night, trigger) VALUES ($1, $2, $3, $4)`,
      ['leyyo', process.pid, ctx.scheduledAt, ctx.trigger],
    );
    await sleep(sample.workMs);
    if (sample.fail === 'yes') {
      throw new ReportFailedError('the mail server refused the report');
    }
    await this._db.execute(
      `UPDATE ${sample.table} SET ended_at = now() WHERE framework = $1 AND pid = $2 AND night = $3`,
      ['leyyo', process.pid, ctx.scheduledAt],
    );
  }
}
