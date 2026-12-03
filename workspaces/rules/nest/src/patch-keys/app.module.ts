import { Module } from '@nestjs/common';
import { PatchKeysController } from './patch-keys.controller.ts';

/** What a handler gets for a partial `PATCH` body. */
@Module({ controllers: [PatchKeysController] })
export class AppModule {}
