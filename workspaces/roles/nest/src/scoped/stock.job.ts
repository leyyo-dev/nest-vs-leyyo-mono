import { Injectable } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { constructed } from '../shop/constructions.ts';
import { Journal } from '../shop/journal.ts';
import { AuditService } from './audit.service.ts';

/** Counts the stock every second; nobody called it, so there is no user. */
@Injectable()
export class StockJob {
  constructor(
    private readonly audit: AuditService,
    private readonly journal: Journal,
  ) {
    constructed('StockJob');
  }

  /** Notes the user the job sees. */
  @Interval(1000)
  run(): void {
    this.journal.jobs.push(this.audit.who());
  }
}
