import { Inject } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { AuditService } from './audit.service.ts';
import { Journal } from './journal.ts';

/** Counts the stock every second; nobody called it, so there is no user. */
@Scheduler({ pattern: '* * * * * *', description: 'the stock count of the shop' })
export class StockScheduler extends BaseScheduler<{ user: string }> {
  @Inject(AuditService)
  private accessor _audit!: AuditService;
  @Inject(Journal)
  private accessor _journal!: Journal;

  /** Notes the user the job sees. */
  override run(): Promise<{ user: string }> {
    const user = this._audit.who();
    this._journal.jobs.push(user);
    return Promise.resolve({ user });
  }
}
