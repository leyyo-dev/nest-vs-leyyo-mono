import { Export, type ExportOptions } from '../decorators/export.decorator.ts';
import { Report, type ReportOptions } from '../decorators/report.decorator.ts';
import { checkedMethod } from './checked-method.ts';

/** `@Report` for methods only, once per method, never next to `@Export`. */
export const CheckedReport = checkedMethod<ReportOptions>('Report', Report, [
  { name: 'Export', decorator: Export },
]);

/** `@Export` for methods only, once per method, never next to `@Report`. */
export const CheckedExport = checkedMethod<ExportOptions>('Export', Export, [
  { name: 'Report', decorator: Report },
]);
