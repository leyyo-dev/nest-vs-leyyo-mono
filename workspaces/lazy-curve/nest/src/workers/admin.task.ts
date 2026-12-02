import { AdminService } from '../areas/admin.service.ts';

/** The task of a Piscina worker: imports the service (and ExcelJS) and runs it. */
export default function bikes(): Promise<string> {
  return new AdminService().bikes();
}
