import { ReportsService } from '../areas/reports.service.ts';

/** The task of a Piscina worker: imports the service (and PDFKit) and runs it. */
export default function monthly(month: string): Promise<string> {
  return new ReportsService().monthly(month);
}
