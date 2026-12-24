import { Module } from '@nestjs/common';
import { OutboxModule } from '@nestjs/outbox';
import { WebhooksModule } from '@nestjs/webhooks';
import { HooksController } from './hooks.controller.ts';

/** The secret of the shop's webhook at GitHub, `HOOKS_GITHUB_SECRET`. */
const secret = process.env['HOOKS_GITHUB_SECRET'] ?? '';

/**
 * The GitHub webhook of the shop: a service that only receives (`outgoing: false`), with the
 * inbox of `@nestjs/outbox` for the deduplication (`relay: { enabled: false }`, as the error of
 * the module says for such a service). Both keep their stores in memory, like Leyyo's
 * `webhookReceivers.attachMemory`.
 */
@Module({
  imports: [
    OutboxModule.forRoot({ relay: { enabled: false } }),
    WebhooksModule.forRoot({
      outgoing: false,
      receivers: {
        github: { scheme: 'github', secret },
        'github-signed-id': {
          scheme: 'github',
          secret,
          id: (payload: { after: string }) => `push:${payload.after}`,
        },
      },
    }),
  ],
  controllers: [HooksController],
})
export class HooksModule {}
