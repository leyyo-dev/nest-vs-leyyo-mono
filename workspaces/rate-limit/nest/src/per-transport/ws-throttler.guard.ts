import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';

/** A client of the `ws` adapter: its socket, as the documentation's hint reads it. */
interface WsClient {
  readonly _socket: { readonly remoteAddress?: string };
}

/**
 * The guard of the throttler's Websockets section, with `client._socket.remoteAddress` as its
 * hint tells for `@nestjs/platform-ws`.
 */
@Injectable()
export class WsThrottlerGuard extends ThrottlerGuard {
  /**
   *
   */
  override async handleRequest(requestProps: ThrottlerRequest): Promise<boolean> {
    const { context, limit, ttl, throttler, blockDuration, generateKey } = requestProps;

    const client = context.switchToWs().getClient<WsClient>();
    const tracker = client._socket.remoteAddress ?? '';
    const key = generateKey(context, tracker, throttler.name ?? 'default');
    const { totalHits, timeToExpire, isBlocked, timeToBlockExpire } =
      await this.storageService.increment(
        key,
        ttl,
        limit,
        blockDuration,
        throttler.name ?? 'default',
      );

    // Throw an error when the user reached their limit.
    if (isBlocked) {
      await this.throwThrottlingException(context, {
        limit,
        ttl,
        key,
        tracker,
        totalHits,
        timeToExpire,
        isBlocked,
        timeToBlockExpire,
      });
    }

    return true;
  }
}
