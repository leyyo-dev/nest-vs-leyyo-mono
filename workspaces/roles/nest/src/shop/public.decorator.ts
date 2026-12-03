import { SetMetadata } from '@nestjs/common';

/** The metadata key of `@Public()`. */
export const IS_PUBLIC_KEY = 'isPublic';
/** Marks a route the global `AuthGuard` lets through without a token. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
