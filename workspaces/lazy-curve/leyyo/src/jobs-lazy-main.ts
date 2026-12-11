// The entry point of the jobs as lazy jobs of `@leyyo/scheduler` (`scheduler.lazy`, scheduler-230):
// no job file is imported at start. The jobs are timed by the manual provider of
// `@leyyo/scheduler/testing`, which times nothing: the measuring command drives a compressed clock
// through `clock.ts` (`scheduler.runDue` with the FQN of the job).
import { lifecycle } from '@leyyo/core';
import { schedulers } from '@leyyo/scheduler';
import { ManualSchedulerProvider } from '@leyyo/scheduler/testing';
import { NodeHttpProvider } from '@leyyo/server-node';
import { jobClock, MEMORY_REASON } from './clock.ts';
import './ping.controller.ts';
import './jobs-lazy/units.ts';

NodeHttpProvider.create()
  .http({ port: Number(process.env['PORT'] ?? 7261), host: '127.0.0.1' })
  .attach();
ManualSchedulerProvider.create().attach();
// One process on purpose: the runs stay in its memory, which Leyyo refuses outside development and
// test unless the reason is stated. A shared store would add its driver to the packages measured.
schedulers.attachMemory('main', { memory: { reason: MEMORY_REASON } });
jobClock.start({
  reminders: 'velo.shop.RemindersScheduler',
  payouts: 'velo.shop.PayoutsScheduler',
  'daily-report': 'velo.shop.DailyReportScheduler',
  'weekly-export': 'velo.shop.WeeklyExportScheduler',
});

await lifecycle.start();
