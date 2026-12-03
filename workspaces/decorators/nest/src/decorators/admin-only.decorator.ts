import { applyDecorators } from '@nestjs/common';
import { Roles } from './roles.decorator.ts';

/** `@Roles(['admin'])` under its own name. */
export const AdminOnly = (): ReturnType<typeof applyDecorators> =>
  applyDecorators(Roles(['admin']));
