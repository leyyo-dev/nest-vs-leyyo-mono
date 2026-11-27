import { Controller, Get, Module } from '@nestjs/common';
import { WebhooksService } from '../areas/webhooks.service.ts';

/** `GET /webhooks`: the webhooks area (ajv). */
@Controller('webhooks')
class WebhooksController {
  constructor(private readonly webhooks: WebhooksService) {}

  /** Asks the service of the area. */
  @Get()
  accept(): string {
    return this.webhooks.accept({ event: 'bike.returned' });
  }
}

/** The webhooks area, imported by the application module. */
@Module({ controllers: [WebhooksController], providers: [WebhooksService] })
export class WebhooksModule {}
