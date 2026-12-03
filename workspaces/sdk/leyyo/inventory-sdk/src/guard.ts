import { packageGuard } from '@leyyo/core';

// Imported first by every entry of the package, so a second copy of the SDK in one process fails
// before any of its classes registers.
packageGuard.register('@leyyo/nest-vs-leyyo-sdk-leyyo-inventory-sdk', import.meta.url);
