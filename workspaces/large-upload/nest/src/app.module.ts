import { Module } from '@nestjs/common';
import { ProbeController } from './probe/probe.controller.ts';
import { TusVideosController } from './videos/tus-videos.controller.ts';
import { TusVideosService } from './videos/tus-videos.service.ts';
import { VideoShelfService } from './videos/video-shelf.service.ts';
import { VideosController } from './videos/videos.controller.ts';

/** The video desk; the videos are kept in `SHOP_VIDEO_DIR`, those sent in chunks in `SHOP_TUS_DIR`. */
@Module({
  controllers: [VideosController, TusVideosController, ProbeController],
  providers: [VideoShelfService, TusVideosService],
})
export class AppModule {}
