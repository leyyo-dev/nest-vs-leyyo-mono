import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { IncomingMessage } from 'node:http';

/** The tokens the sample accepts, and who each one is. */
const TOKENS: Readonly<Record<string, string>> = {
  'customer-token': 'customer',
  'staff-token': 'staff',
};

/** Who a bearer `Authorization` header is; `undefined` without a known token. */
export const subOf = (header: string | undefined): string | undefined =>
  TOKENS[/^Bearer (.+)$/.exec(header ?? '')?.[1] ?? ''];

/** A WebSocket client with the `Authorization` header of its upgrade request, kept on connect. */
export interface TokenClient {
  authorization?: string | undefined;
}

/** A request after the guard: who the token is. */
interface TokenRequest extends IncomingMessage {
  sub?: string;
}

/**
 * The guard of the documentation's authentication chapter: a bearer token, 401 without a valid
 * one. On HTTP it reads the header of the request; on WebSocket the header the client sent with
 * its upgrade request, which the gateway keeps on the client when it connects.
 */
@Injectable()
export class TokenGuard implements CanActivate {
  /** Lets the call through with a known token. */
  canActivate(context: ExecutionContext): boolean {
    const header =
      context.getType() === 'ws'
        ? context.switchToWs().getClient<TokenClient>().authorization
        : context.switchToHttp().getRequest<TokenRequest>().headers.authorization;
    const sub = subOf(header);
    if (sub === undefined) {
      throw new UnauthorizedException();
    }
    if (context.getType() === 'http') {
      context.switchToHttp().getRequest<TokenRequest>().sub = sub;
    }
    return true;
  }
}
