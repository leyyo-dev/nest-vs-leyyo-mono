import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { SAMPLE } from './sample.ts';

/**
 * The lock a team writes by hand: one row per job and night, and the pod whose insert wins runs
 * the job. The table (`job`, `night`, `pid`, the first two its primary key) comes from a migration;
 * here the suite makes it.
 */
@Injectable()
export class NightClaimService {
  constructor(private readonly dataSource: DataSource) {}

  /** Whether this pod got the night of the job. */
  async claim(job: string, night: Date): Promise<boolean> {
    const rows: unknown[] = await this.dataSource.query(
      `INSERT INTO ${SAMPLE.claims} (job, night, pid) VALUES ($1, $2, $3)
        ON CONFLICT DO NOTHING RETURNING pid`,
      [job, night, process.pid],
    );
    return rows.length === 1;
  }
}
