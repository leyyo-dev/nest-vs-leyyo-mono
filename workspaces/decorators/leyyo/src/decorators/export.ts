import { registry } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';
import { BACK_OFFICE, Report } from './report.ts';

/** What `@Export` takes. */
export interface ExportOptions {
  readonly format: 'csv' | 'json';
}

const exportDef = registry
  .define<ExportOptions, 'method'>({
    fqn: FQN.of('Export'),
    targets: ['method'],
    category: BACK_OFFICE,
  })
  .conflicts(Report);

/** Marks a method as a file the back office can download; a method is a report or an export. */
export const Export = exportDef.factory((options: ExportOptions) => exportDef.decorate(options));
