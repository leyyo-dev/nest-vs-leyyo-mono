import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { LocalLaterController } from './local-later.controller.ts';
import { LocalReportsController } from './local-reports.controller.ts';

/** The row "per controller": no `APP_GUARD`; each controller binds its guards with `@UseGuards`. */
@Module({
  imports: [JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' })],
  controllers: [LocalLaterController, LocalReportsController],
})
export class LocalAppModule {}
