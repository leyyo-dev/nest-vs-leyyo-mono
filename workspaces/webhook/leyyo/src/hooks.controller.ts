import { config, Input, NoInput, Output } from '@leyyo/core';
import { Get, Post, Status } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { VerifyWebhook } from '@leyyo/webhook-receiver';
import { HooksConfig } from './hooks.config.ts';
import { PushCountDto, PushEventDto, type PushCount } from './push-event.dto.ts';

/** The commits of the pushes the handler ran for. */
const pushes: string[] = [];

/** The GitHub webhook of the shop, as the README of `@leyyo/webhook-receiver` writes it. */
@Controller({ path: '/hooks' })
export class HooksController {
  /** A push: the signature is checked over the bytes as they came, before the input. */
  @Post('/github')
  @VerifyWebhook({ scheme: 'github', secrets: () => [config.get(HooksConfig).githubSecret] })
  @Input(PushEventDto)
  @Output('undefined')
  @Status(204)
  github(input: PushEventDto): void {
    pushes.push(input.after);
  }

  /** How many pushes the handler ran for, for the scenarios. */
  @Get('/pushes')
  @NoInput()
  @Output(PushCountDto)
  count(): PushCount {
    return { count: pushes.length };
  }
}
