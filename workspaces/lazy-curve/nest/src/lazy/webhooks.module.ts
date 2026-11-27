import { Module } from '@nestjs/common';
import { WebhooksService } from '../areas/webhooks.service.ts';

/** The webhooks area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [WebhooksService] })
export class WebhooksModule {}
