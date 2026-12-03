import { Module } from '@nestjs/common';
import { PhotoShelfService } from './photos/photo-shelf.service.ts';
import { PhotosController } from './photos/photos.controller.ts';
import { ProbeController } from './probe/probe.controller.ts';

/** The photo desk; the photos are kept in `SHOP_PHOTO_DIR`. */
@Module({
  controllers: [PhotosController, ProbeController],
  providers: [PhotoShelfService],
})
export class AppModule {}
