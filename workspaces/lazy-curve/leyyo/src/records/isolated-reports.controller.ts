import { Fqn, isolated, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { ReportsTask } from '../isolated/reports.task.ts';
import { FQN } from '../leyyo/namespace.ts';

/** The reports task, run in a worker of its own on every call; the main thread never imports it. */
const reportsTask = isolated.entry<ReportsTask>(
  'velo.shop.ReportsTask',
  new URL('../isolated/reports.task.ts', import.meta.url),
);

/** `GET /isolated/reports`: the monthly report as a PDF, made in an isolated worker. */
@Controller({ path: '/isolated/reports' })
@Fqn(FQN)
@Lazy()
@Public()
export class IsolatedReportsController {
  /** Runs the task in a worker; the worker and what it imported are gone after the call. */
  @Get()
  @NoInput()
  @Output('string')
  monthly(): Promise<string> {
    return reportsTask.run('monthly', ['2026-11']);
  }
}
