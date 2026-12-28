import { packageGuard } from '@leyyo/core';

// Imported first by the entry point, so a second copy fails before any of its code runs; as the
// application, so its own src/ is no package and its `assets/i18n` are the application's texts.
packageGuard.register('@leyyo/vs-nest-texts-leyyo', import.meta.url, {
  isApplication: true,
});
