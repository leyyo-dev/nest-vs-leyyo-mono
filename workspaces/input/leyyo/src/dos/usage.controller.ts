import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { UsageDto, type Usage } from './usage.dto.ts';

/** Two routes only the scenario suite calls: a trivial one, and what the process used. */
@Controller({ path: '/test' })
@Public()
export class UsageController {
  /** Answers at once; the suite times it while another request is handled. */
  @Get('/ping')
  @NoInput()
  @Output('boolean')
  ping(): boolean {
    return true;
  }

  /** The CPU time and the memory of the process so far. */
  @Get('/usage')
  @NoInput()
  @Output(UsageDto)
  usage(): Usage {
    const cpu = process.cpuUsage();
    return {
      cpuMicros: cpu.user + cpu.system,
      rssBytes: process.memoryUsage.rss(),
      peakRssBytes: process.resourceUsage().maxRSS * 1024,
    };
  }
}
