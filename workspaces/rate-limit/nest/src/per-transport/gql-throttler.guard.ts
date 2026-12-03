import { Injectable, type ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ThrottlerGuard } from '@nestjs/throttler';

/** The guard of the throttler's GraphQL section: the request and response of the context. */
@Injectable()
export class GqlThrottlerGuard extends ThrottlerGuard {
  /**
   *
   */
  override getRequestResponse(context: ExecutionContext): {
    req: Record<string, unknown>;
    res: Record<string, unknown>;
  } {
    const gqlCtx = GqlExecutionContext.create(context);
    const ctx = gqlCtx.getContext<{
      req: Record<string, unknown>;
      res: Record<string, unknown>;
    }>();
    return { req: ctx.req, res: ctx.res };
  }
}
