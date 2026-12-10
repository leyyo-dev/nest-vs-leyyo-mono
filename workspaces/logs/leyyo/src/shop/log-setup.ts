import { logger } from '@leyyo/core';
import { caller } from '@leyyo/caller';
import { EcsSchemaProvider } from '@leyyo/log-ecs';

/**
 * The log of both services: lines in Elastic Common Schema, as the README of `@leyyo/log-ecs`
 * sets it up, with the user of the call on the ECS field `user.id`. The id is personal data and
 * would be written `[Redacted]`; `isClear` writes it clear in this one field, so a filter by one
 * user works. The same value anywhere else on a line stays masked.
 */
export const ecs = EcsSchemaProvider.create()
  .schema({
    context: (read, to) => {
      to.field('user.id', read(caller.tokens.userId, { isClear: true }));
    },
  })
  .attach();
logger.setFormat('json');
