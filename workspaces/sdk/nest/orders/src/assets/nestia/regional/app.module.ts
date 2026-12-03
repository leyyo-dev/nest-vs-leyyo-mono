import { Module } from '@nestjs/common';
import { RegionalController } from './regional.controller';

/** A regional inventory; the central inventory is at `UPSTREAM_BASE_URL`. */
@Module({ controllers: [RegionalController] })
export class AppModule {}
