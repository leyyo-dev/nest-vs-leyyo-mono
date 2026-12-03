import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

/** Lets only the holder of `METRICS_TOKEN` read the metrics; closed while no token is set. */
@Injectable()
export class MetricsTokenGuard implements CanActivate {
  /** Compares the `Authorization` header with the token. */
  canActivate(context: ExecutionContext): boolean {
    const token = process.env['METRICS_TOKEN'];
    const given = context.switchToHttp().getRequest<Request>().headers.authorization;
    if (token === undefined || given !== `Bearer ${token}`) {
      throw new UnauthorizedException();
    }
    return true;
  }
}
