import { Module } from '@nestjs/common';
import { HooksController } from './hooks.controller.ts';

/** The GitHub webhook of the shop. */
@Module({ controllers: [HooksController] })
export class HooksModule {}
