// The worker of one reports call: imports the service (and PDFKit), posts its answer and is
// terminated by its caller (`worker-runner.ts`).
import { parentPort, workerData } from 'node:worker_threads';
import { ReportsService } from '../areas/reports.service.ts';

parentPort?.postMessage(await new ReportsService().monthly(workerData as string));
