import { Module } from '@nestjs/common';
import { LoginsController } from './logins.controller.ts';

/** The shop; the mistake is in the controller. */
@Module({
  controllers: [LoginsController],
  providers: [],
})
export class AppModule {}
