import { config } from '@leyyo/core';
import { BaseScheduler, Scheduler, type SchedulerContext } from '@leyyo/scheduler';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import { SampleConfig } from './sample.config.ts';

/**
 * Counts the stock of every branch every two seconds; here it only writes a row per run into
 * `samples_cron_ticks`, so the suite can count the runs of each tick across the replicas.
 */
@Scheduler({ pattern: '*/2 * * * * *', description: 'the stock count of the branches' })
export class StockCountScheduler extends BaseScheduler<{ pid: number }> {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** Writes the row of this run. */
  override async run(ctx: SchedulerContext): Promise<{ pid: number }> {
    await this._db.execute(
      'INSERT INTO samples_cron_ticks (run, framework, pid, tick) VALUES ($1, $2, $3, $4)',
      [config.get(SampleConfig).run, 'leyyo', process.pid, ctx.scheduledAt],
    );
    return { pid: process.pid };
  }
}
