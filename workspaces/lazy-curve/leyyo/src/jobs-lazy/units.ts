import { defineUnit } from '@leyyo/core';
import { scheduler } from '@leyyo/scheduler';
import { FQN } from '../leyyo/namespace.ts';

// The four jobs as lazy jobs: each job's file is the entry of a unit, imported (with its service and
// package) on the pod that claims a run; `scheduler.lazy` is the declaration, read at start without
// importing the class. `preloadMs` is left off (its default).

defineUnit(FQN.of('RemindersJobUnit'), {
  entries: { 'velo.shop.RemindersScheduler': () => import('./reminders.scheduler.ts') },
});
scheduler.lazy('velo.shop.RemindersScheduler', {
  pattern: '*/10 * * * *',
  description: 'the reminders of the bikes due back',
});
defineUnit(FQN.of('PayoutsJobUnit'), {
  entries: { 'velo.shop.PayoutsScheduler': () => import('./payouts.scheduler.ts') },
});
scheduler.lazy('velo.shop.PayoutsScheduler', {
  pattern: '0 * * * *',
  description: 'the payouts of the partner shops',
});
defineUnit(FQN.of('DailyReportJobUnit'), {
  entries: { 'velo.shop.DailyReportScheduler': () => import('./daily-report.scheduler.ts') },
});
scheduler.lazy('velo.shop.DailyReportScheduler', {
  pattern: '0 2 * * *',
  description: 'the report of the day',
});
defineUnit(FQN.of('WeeklyExportJobUnit'), {
  entries: { 'velo.shop.WeeklyExportScheduler': () => import('./weekly-export.scheduler.ts') },
});
scheduler.lazy('velo.shop.WeeklyExportScheduler', {
  pattern: '0 3 * * 1',
  description: 'the export of the bikes',
});
