// The worker of one admin call: imports the service (and ExcelJS), posts its answer and is
// terminated by its caller (`worker-runner.ts`).
import { parentPort } from 'node:worker_threads';
import { AdminService } from '../areas/admin.service.ts';

parentPort?.postMessage(await new AdminService().bikes());
