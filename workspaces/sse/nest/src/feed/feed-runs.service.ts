import { Injectable } from '@nestjs/common';

/** How far the producer of a reader came. */
export interface Run {
  /** The events the producer made for the reader. */
  produced: number;
  /** Whether the producer was stopped or reached its end. */
  isStopped: boolean;
}

/** Keeps how far the producer of every reader came; the scenarios read it. */
@Injectable()
export class FeedRunsService {
  private readonly runs = new Map<string, Run>();

  /** Starts the record of a run. */
  open(run: string): Run {
    const record: Run = { produced: 0, isStopped: false };
    this.runs.set(run, record);
    return record;
  }

  /** How far a run came; a run nobody started produced nothing. */
  read(run: string): Run {
    return this.runs.get(run) ?? { produced: 0, isStopped: false };
  }

  /** The producers that run now. */
  get running(): number {
    let running = 0;
    for (const record of this.runs.values()) {
      if (!record.isStopped) {
        running++;
      }
    }
    return running;
  }
}
