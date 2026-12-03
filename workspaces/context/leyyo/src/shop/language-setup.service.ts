import { Injectable, OnBootstrap, pipeline, registry } from '@leyyo/core';
import { CallerLanguage } from '@leyyo/caller-language';

/** Every call takes its language from the `Accept-Language` of its caller. */
@Injectable()
export class LanguageSetup {
  /** Adds the language middleware to every call. */
  @OnBootstrap()
  attach(): void {
    pipeline.use(registry.get(CallerLanguage));
  }
}
