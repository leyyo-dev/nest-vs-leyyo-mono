// The entry point of the jobs (modules loaded through `LazyModuleLoader`, the weekly export in a `worker_threads` worker), as `nest new` writes it,
// listening on PORT at 127.0.0.1. `clock.ts` stops the real timers of the jobs and lets the
// measuring command drive a compressed clock (`fireOnTick`).
import { NestFactory } from '@nestjs/core';
import { jobClock } from './clock.ts';
import { JobsModule } from './jobs-worker/jobs.module.ts';

const app = await NestFactory.create(JobsModule);
await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
jobClock.start(app);
