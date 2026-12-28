import { config, Injectable, OnBootstrap, OnReady, pipeline, registry } from '@leyyo/core';
import { CallerLanguage } from '@leyyo/caller-language';
import { i18n } from '@leyyo/common-i18n';
import { HttpClient } from '@leyyo/http';
import { i18nClient } from '@leyyo/i18n-client';
import { httpI18nReader } from '@leyyo/i18n-http';
import { TextsConfig } from './texts.config.ts';

/** The bundle of the shop at the text server: its error texts and the validation texts it changes. */
const BUNDLE = 'velo.shop.texts';

/**
 * Reads the texts of the shop from the text server, above the files of the application, and
 * loads them again when the server tells of a change; with `TEXTS_WATCH_FILES` it reads the files
 * again when one changes instead. Every call takes its language from `Accept-Language`.
 */
@Injectable()
export class TextsSetup {
  /** Attaches the client of the text server and the live source of its bundle, or the watch. */
  @OnBootstrap()
  attach(): void {
    pipeline.use(registry.get(CallerLanguage));
    if (config.get(TextsConfig).watchFiles) {
      // The watch never keeps the process alive, so nothing stops it at shutdown.
      i18n.watch();
      return;
    }
    new HttpClient({ name: 'texts', baseUrl: config.get(TextsConfig).serverUrl }).attach();
    i18nClient.configure({ mode: 'server', reader: httpI18nReader('texts') });
    i18n.useRemote(i18nClient.source([BUNDLE], { isLive: true }));
  }

  /** Takes the texts of the server once, at start. */
  @OnReady()
  async load(): Promise<void> {
    await i18n.loadRemote();
  }
}
