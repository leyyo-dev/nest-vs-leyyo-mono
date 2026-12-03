import { config, Injectable, OnBootstrap, OnReady, pipeline, registry } from '@leyyo/core';
import { CallerLanguage } from '@leyyo/caller-language';
import { texts } from '@leyyo/common-i18n';
import { HttpClient } from '@leyyo/http';
import { textClient } from '@leyyo/i18n-client';
import { httpTextReader } from '@leyyo/i18n-http';
import { TextsConfig } from './texts.config.ts';

/** The bundle of the shop at the text server: its error texts and the validation texts it changes. */
const BUNDLE = 'velo.shop.texts';

/**
 * Reads the texts of the shop from the text server, above the files of the application, and
 * loads them again when the server tells of a change; every call takes its language from
 * `Accept-Language`.
 */
@Injectable()
export class TextsSetup {
  /** Attaches the client of the text server and the live source of its bundle. */
  @OnBootstrap()
  attach(): void {
    new HttpClient({ name: 'texts', baseUrl: config.get(TextsConfig).serverUrl }).attach();
    textClient.configure({ mode: 'server', reader: httpTextReader('texts') });
    texts.useRemote(textClient.source([BUNDLE], { isLive: true }));
    pipeline.use(registry.get(CallerLanguage));
  }

  /** Takes the texts of the server once, at start. */
  @OnReady()
  async load(): Promise<void> {
    await texts.loadRemote();
  }
}
