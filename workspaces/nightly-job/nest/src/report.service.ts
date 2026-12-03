import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { SAMPLE } from './sample.ts';

/**
 * The work of the nightly sales report: here a row when a run starts and its end time when it
 * ends, so the suite sees who ran which night, and which run never ended.
 */
@Injectable()
export class ReportService {
  constructor(private readonly dataSource: DataSource) {}

  /** The time the job was due: `@Cron` gives none, so it is the clock rounded to the second. */
  night(): Date {
    return new Date(Math.round(Date.now() / 1_000) * 1_000);
  }

  /** Writes the row of the run, works for `SAMPLE_WORK_MS`, then closes the row. */
  async write(night: Date): Promise<void> {
    await this.dataSource.query(
      `INSERT INTO ${SAMPLE.table} (framework, pid, night, trigger) VALUES ($1, $2, $3, $4)`,
      ['nest', process.pid, night, 'schedule'],
    );
    await sleep(SAMPLE.workMs);
    if (SAMPLE.shouldFail) {
      throw new ServiceUnavailableException('the mail server refused the report');
    }
    await this.dataSource.query(
      `UPDATE ${SAMPLE.table} SET ended_at = now() WHERE framework = $1 AND pid = $2 AND night = $3`,
      ['nest', process.pid, night],
    );
  }
}
