import { Controller, Get } from '@nestjs/common';

/** What the process used so far, as Node.js reports it. */
export interface Usage {
  /** `process.cpuUsage()`: user and system time together, in microseconds. */
  readonly cpuMicros: number;
  /** `process.memoryUsage.rss()`, in bytes. */
  readonly rssBytes: number;
  /** `process.resourceUsage().maxRSS`, the highest RSS of the process so far, in bytes. */
  readonly peakRssBytes: number;
}

/** Two routes only the scenario suite calls: a trivial one, and what the process used. */
@Controller('test')
export class UsageController {
  /** Answers at once; the suite times it while another request is handled. */
  @Get('ping')
  ping(): boolean {
    return true;
  }

  /** The CPU time and the memory of the process so far. */
  @Get('usage')
  usage(): Usage {
    const cpu = process.cpuUsage();
    return {
      cpuMicros: cpu.user + cpu.system,
      rssBytes: process.memoryUsage.rss(),
      peakRssBytes: process.resourceUsage().maxRSS * 1024,
    };
  }
}
