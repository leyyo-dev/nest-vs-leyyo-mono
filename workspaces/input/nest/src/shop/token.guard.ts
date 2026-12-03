import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { IncomingMessage } from 'node:http';

/** Who a token is, and the one role it has. */
export interface Caller {
  readonly id: string;
  readonly role: 'customer' | 'admin';
}

/** The tokens the sample accepts. */
const TOKENS: Readonly<Record<string, Caller>> = {
  'customer-token': { id: 'c-1', role: 'customer' },
  'admin-token': { id: 'a-1', role: 'admin' },
};

/** A request after the guard: `user` is the caller, as the documentation names it. */
export interface CallerRequest extends IncomingMessage {
  user: Caller;
}

/**
 * The stand-in for "who is calling", the guard of the documentation's authentication chapter over
 * two fixed bearer tokens: 401 without a valid one. The Leyyo application reads the same two
 * tokens in its bearer scheme.
 */
@Injectable()
export class TokenGuard implements CanActivate {
  /** Lets the call through with a known token and puts the caller on the request. */
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<CallerRequest>();
    const caller = TOKENS[/^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1] ?? ''];
    if (caller === undefined) {
      throw new UnauthorizedException();
    }
    request.user = caller;
    return true;
  }
}
