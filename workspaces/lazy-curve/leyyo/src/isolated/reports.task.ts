import { Fqn, inject, Isolated } from '@leyyo/core';
import { ReportsService } from '../areas/reports.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * The monthly report as a PDF, run in a worker of its own (`@Isolated()`): each call starts a
 * worker that imports this file, the service and PDFKit, runs the one call and is terminated.
 * Only the worker imports this file.
 */
@Isolated()
@Fqn(FQN)
export class ReportsTask {
  private readonly _reports = inject(ReportsService);

  /** Asks the service, in the worker. */
  monthly(month: string): Promise<string> {
    return this._reports.monthly(month);
  }
}
