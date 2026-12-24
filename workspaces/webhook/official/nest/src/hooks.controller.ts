import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { VerifyWebhook, WebhookPayload } from '@nestjs/webhooks';

/** The fields of a GitHub `push` event the shop reads. */
interface PushEvent {
  readonly ref: string;
  readonly after: string;
}

/** The commits of the pushes the handlers ran for. */
const pushes: string[] = [];

/** The GitHub webhook of the shop, on `@nestjs/webhooks` as its chapter "Webhooks" sets it up. */
@Controller('hooks')
export class HooksController {
  /**
   * A push, verified on its raw body by the receiver `github` and deduplicated by the inbox of
   * `@nestjs/outbox` on its `X-GitHub-Delivery` header (the default id of the GitHub scheme).
   */
  @Post('github')
  @HttpCode(204)
  @VerifyWebhook('github')
  github(@WebhookPayload() event: PushEvent): void {
    pushes.push(event.after);
  }

  /**
   * The same with the receiver `github-signed-id`, whose id is read from the signed body, as the
   * chapter advises for GitHub ("Other senders"), so a replay with a new delivery header is
   * skipped too.
   */
  @Post('github-signed-id')
  @HttpCode(204)
  @VerifyWebhook('github-signed-id')
  githubSignedId(@WebhookPayload() event: PushEvent): void {
    pushes.push(event.after);
  }

  /** How many pushes the handlers ran for, for the scenarios. */
  @Get('pushes')
  count(): { count: number } {
    return { count: pushes.length };
  }
}
