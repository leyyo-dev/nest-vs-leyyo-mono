import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { LocksContext } from '@nestjs/locks';
import { DataSource } from 'typeorm';
import { SAMPLE } from './sample.ts';

/**
 * The work of the nightly sales report, as on the other NestJS rows, with the fencing token of
 * the lock written beside the row: a run whose token is lower than one already written (a pod
 * that paused past its lease and woke up after another took over) writes nothing, as the
 * documentation of `@nestjs/locks` asks of the resources a lock guards.
 */
@Injectable()
export class ReportService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly locksContext: LocksContext,
  ) {}

  /** The time the job was due: `@Cron` gives none, so it is the clock rounded to the second. */
  night(): Date {
    return new Date(Math.round(Date.now() / 1_000) * 1_000);
  }

  /** Writes the row of the run with its token, works for `SAMPLE_WORK_MS`, then closes the row. */
  async write(night: Date): Promise<void> {
    const fence = this.locksContext.fencingToken ?? null;
    await this.dataSource.query(
      `INSERT INTO ${SAMPLE.table} (framework, pid, night, trigger, fence)
       SELECT $1, $2, $3, $4, $5
        WHERE NOT EXISTS (SELECT 1 FROM ${SAMPLE.table} WHERE framework = $1 AND fence > $5)`,
      ['nest-locks', process.pid, night, 'schedule', fence],
    );
    // The signal aborts when the lock is lost: the run then stops writing on its behalf.
    const signal = this.locksContext.signal;
    await sleep(SAMPLE.workMs, undefined, { signal }).catch(() => undefined);
    if (signal?.aborted === true) {
      return;
    }
    if (SAMPLE.shouldFail) {
      throw new ServiceUnavailableException('the mail server refused the report');
    }
    await this.dataSource.query(
      `UPDATE ${SAMPLE.table} SET ended_at = now() WHERE framework = $1 AND pid = $2 AND night = $3`,
      ['nest-locks', process.pid, night],
    );
  }
}
