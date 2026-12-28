import { packageGuard } from '@leyyo/core';

// Imported first by the entry points, so a second copy fails before any of its code runs; as the
// application, so its own src/ is no package.
packageGuard.register('@leyyo/vs-nest-hung-downstream-leyyo', import.meta.url, {
  isApplication: true,
});
