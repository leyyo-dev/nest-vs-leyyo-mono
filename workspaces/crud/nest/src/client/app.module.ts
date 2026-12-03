import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { BikesClient } from './bikes.client.ts';
import { DeskController } from './desk.controller.ts';

/** The sales desk; the bike service is at `BIKE_REMOTE_BASE_URL`. */
@Module({
  imports: [
    HttpModule.register({
      baseURL: process.env['BIKE_REMOTE_BASE_URL'] ?? 'http://127.0.0.1:7262',
      timeout: 5000,
    }),
  ],
  controllers: [DeskController],
  providers: [BikesClient],
})
export class AppModule {}
