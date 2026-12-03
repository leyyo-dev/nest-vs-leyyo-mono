import { logger } from '@leyyo/core';
import { caller } from '@leyyo/caller';
import { EcsSchemaProvider } from '@leyyo/log-ecs';

/**
 * The log of both services: lines in Elastic Common Schema, as the README of `@leyyo/log-ecs`
 * sets it up, with the user of the call on the ECS field `user.id`.
 */
export const ecs = EcsSchemaProvider.create()
  .schema({
    context: (read, to) => {
      to.field('user.id', read(caller.tokens.userId));
    },
  })
  .attach();
logger.setFormat('json');
