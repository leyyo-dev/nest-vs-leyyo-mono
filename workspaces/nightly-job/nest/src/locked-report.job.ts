import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NightClaimService } from './night-claim.service.ts';
import { ReportService } from './report.service.ts';
import { SAMPLE } from './sample.ts';

/** The nightly report behind the lock written by hand. */
@Injectable()
export class LockedReportJob {
  constructor(
    private readonly report: ReportService,
    private readonly claims: NightClaimService,
  ) {}

  /** Writes the report of the night when this pod got its claim. */
  @Cron(SAMPLE.pattern, { name: 'nightly-report', timeZone: 'Europe/Istanbul' })
  async run(): Promise<void> {
    const night = this.report.night();
    if (await this.claims.claim('nightly-report', night)) {
      await this.report.write(night);
    }
  }
}
