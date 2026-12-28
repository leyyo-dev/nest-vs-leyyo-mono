import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { ReportsService } from './reports.service.ts';

/** The service of the reports unit, imported by the first call that asks for it. */
const reports = lazyEntry<ReportsService>('velo.shop.ReportsService');

/** `GET /units/reports`: the monthly report as a PDF. */
@Controller({ path: '/units/reports' })
@Fqn(FQN)
@Public()
export class ReportsController {
  /** Loads the reports unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async monthly(): Promise<string> {
    return (await reports.get()).monthly('2026-11');
  }
}
