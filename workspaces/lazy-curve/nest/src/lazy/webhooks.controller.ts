import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /webhooks`: the webhooks area (ajv). */
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the webhooks module on the first call (cached after it), then asks its service. */
  @Get()
  async accept(): Promise<string> {
    const { WebhooksModule } = await import('./webhooks.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => WebhooksModule);
    const { WebhooksService } = await import('../areas/webhooks.service.js');
    return moduleRef.get(WebhooksService).accept({ event: 'bike.returned' });
  }
}
