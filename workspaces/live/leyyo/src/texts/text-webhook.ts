import { config } from '@leyyo/core';
import { textWebhookApi } from '@leyyo/i18n-webhook';
import { TextsConfig } from './texts.config.ts';

/** `POST /leyyo/i18n/changes`: the text server tells what changed, signed with the endpoint's secret. */
export const TextWebhook = textWebhookApi({
  secrets: () => [config.get(TextsConfig).webhookSecret],
});
