import type { IncomingMessage, ServerResponse } from 'node:http';
import { All, Controller, Req, Res } from '@nestjs/common';
import { TusVideosService } from './tus-videos.service.ts';

/**
 * Ride videos uploaded in chunks by the tus protocol: every request below the two paths is
 * handed to `@tus/server`, which answers it itself.
 */
@Controller('videos')
export class TusVideosController {
  constructor(private readonly tus: TusVideosService) {}

  /** A ride video of up to 2 GiB. */
  @All(['tus', 'tus/*path'])
  videos(@Req() req: IncomingMessage, @Res() res: ServerResponse): Promise<void> {
    return this.tus.videos.handle(req, res);
  }

  /** A clip of at most 16 MiB. */
  @All(['clip-tus', 'clip-tus/*path'])
  clips(@Req() req: IncomingMessage, @Res() res: ServerResponse): Promise<void> {
    return this.tus.clips.handle(req, res);
  }
}
