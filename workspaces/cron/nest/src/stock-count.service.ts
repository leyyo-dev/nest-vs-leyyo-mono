import { Injectable, Module, type OnApplicationShutdown } from '@nestjs/common';
import { Cron, ScheduleModule } from '@nestjs/schedule';
import pg from 'pg';

/**
 * Counts the stock of every branch every two seconds; here it only writes a row per run into
 * `samples_cron_ticks`. The pool reads the same `SQL_POSTGRES_*` keys as the Leyyo half.
 */
@Injectable()
class StockCountService implements OnApplicationShutdown {
  private readonly _pool = new pg.Pool({
    host: process.env['SQL_POSTGRES_HOST'],
    port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
    database: process.env['SQL_POSTGRES_DATABASE'],
    user: process.env['SQL_POSTGRES_USER'],
    password: process.env['SQL_POSTGRES_PASSWORD'],
  });

  /** Writes the row of this run; the tick is the start of its two seconds. */
  @Cron('*/2 * * * * *')
  async count(): Promise<void> {
    const tick = new Date(Math.floor(Date.now() / 2_000) * 2_000);
    await this._pool.query(
      'INSERT INTO samples_cron_ticks (run, framework, pid, tick) VALUES ($1, $2, $3, $4)',
      [process.env['SAMPLE_RUN'] ?? 'local', 'nest', process.pid, tick],
    );
  }

  /** Closes the pool. */
  async onApplicationShutdown(): Promise<void> {
    await this._pool.end();
  }
}

/** The stock count, on `@nestjs/schedule`. */
@Module({ imports: [ScheduleModule.forRoot()], providers: [StockCountService] })
export class StockCountModule {}
