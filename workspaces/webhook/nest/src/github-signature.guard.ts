import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
  type RawBodyRequest,
} from '@nestjs/common';
import type { Request } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';

/** The secret of the shop's webhook at GitHub, `HOOKS_GITHUB_SECRET`. */
const secret = (): string => process.env['HOOKS_GITHUB_SECRET'] ?? '';

/** Whether `header` is `sha256=` and the HMAC-SHA256 of `bytes` with the secret, in constant time. */
const isSigned = (bytes: Buffer | string, header: string | undefined): boolean => {
  if (header?.startsWith('sha256=') !== true) {
    return false;
  }
  const expected = Buffer.from(createHmac('sha256', secret()).update(bytes).digest('hex'));
  const given = Buffer.from(header.slice('sha256='.length));
  return given.length === expected.length && timingSafeEqual(given, expected);
};

/**
 * Checks `X-Hub-Signature-256` over the raw body of the request, as the raw body chapter of the
 * documentation gives it: `rawBody: true` in `NestFactory.create`, `RawBodyRequest` on the request.
 */
@Injectable()
export class GithubSignatureGuard implements CanActivate {
  /** Refuses a call whose raw body is not signed with the secret. */
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RawBodyRequest<Request>>();
    // `rawBody` is there only with `rawBody: true` in `NestFactory.create`, as the chapter says;
    // strict TypeScript makes the guard say what happens without it: the call is refused.
    const bytes = request.rawBody;
    if (bytes === undefined || !isSigned(bytes, request.header('x-hub-signature-256'))) {
      throw new UnauthorizedException('Invalid signature');
    }
    return true;
  }
}

/**
 * The same check over `JSON.stringify(request.body)`, the parsed JSON written again: what a
 * developer does who has not found the raw body option.
 */
@Injectable()
export class GithubParsedSignatureGuard implements CanActivate {
  /** Refuses a call whose parsed body, written again, is not signed with the secret. */
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (!isSigned(JSON.stringify(request.body), request.header('x-hub-signature-256'))) {
      throw new UnauthorizedException('Invalid signature');
    }
    return true;
  }
}
