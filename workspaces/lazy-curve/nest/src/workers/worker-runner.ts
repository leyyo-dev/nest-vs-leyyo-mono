import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { Worker } from 'node:worker_threads';

/**
 * Runs one call in a `worker_threads` worker of its own, written by hand as the Node.js
 * documentation shows: the worker imports its file, posts one answer and is terminated, so what it
 * imported is freed with it.
 */
@Injectable()
export class WorkerRunner {
  /** Starts the worker of `url` with `data` and resolves with the first message it posts. */
  run<T>(url: URL, data: unknown): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const worker = new Worker(url, { workerData: data });
      let isAnswered = false;
      worker.once('message', (message: T) => {
        isAnswered = true;
        resolve(message);
        void worker.terminate();
      });
      worker.once('error', reject);
      worker.once('exit', (code) => {
        if (!isAnswered)
          reject(new InternalServerErrorException(`worker exited with ${String(code)}`));
      });
    });
  }
}
