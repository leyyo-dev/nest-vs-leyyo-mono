// The entry point of the jobs, each resolving its service from a unit in `run()`. The jobs are
// timed by the manual provider of `@leyyo/scheduler/testing`, which times nothing: the measuring
// command drives a compressed clock through `clock.ts` (`scheduler.runDue`), so no real timer fires
// during a run.
import { lifecycle } from '@leyyo/core';
import { schedulers } from '@leyyo/scheduler';
import { ManualSchedulerProvider } from '@leyyo/scheduler/testing';
import { NodeHttpProvider } from '@leyyo/server-node';
import { jobClock, MEMORY_REASON } from './clock.ts';
import './ping.controller.ts';
import './jobs/units.ts';
import { RemindersScheduler } from './jobs/reminders.scheduler.ts';
import { PayoutsScheduler } from './jobs/payouts.scheduler.ts';
import { DailyReportScheduler } from './jobs/daily-report.scheduler.ts';
import { WeeklyExportScheduler } from './jobs/weekly-export.scheduler.ts';

NodeHttpProvider.create()
  .http({ port: Number(process.env['PORT'] ?? 7261), host: '127.0.0.1' })
  .attach();
ManualSchedulerProvider.create().attach();
// One process on purpose: the runs stay in its memory, which Leyyo refuses outside development and
// test unless the reason is stated. A shared store would add its driver to the packages measured.
schedulers.attachMemory('main', { memory: { reason: MEMORY_REASON } });
jobClock.start({
  reminders: RemindersScheduler,
  payouts: PayoutsScheduler,
  'daily-report': DailyReportScheduler,
  'weekly-export': WeeklyExportScheduler,
});

await lifecycle.start();
