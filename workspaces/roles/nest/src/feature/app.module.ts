import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CatalogModule } from './catalog.module.ts';
import { StaffModule } from './staff.module.ts';

/** The row "a guard of a feature module" (A20): two areas, the guards listed in one of them. */
@Module({
  imports: [
    JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
    StaffModule,
    CatalogModule,
  ],
})
export class FeatureAppModule {}
