import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validate } from './env.validation.ts';
import { ProbeController } from './probe.controller.ts';
import { StartupLog } from './startup-log.service.ts';
import { storeConfig } from './store.config.ts';

/** The shop with `@nestjs/config`: the environment checked at the start, the store as a namespace. */
@Module({
  imports: [ConfigModule.forRoot({ load: [storeConfig], validate })],
  controllers: [ProbeController],
  providers: [StartupLog],
})
export class AppModule {}
