import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { catchError, tap, throwError, type Observable } from 'rxjs';

/** What the audit interceptor saw: the handler and its outcome (`ok` or the error's name). */
export interface AuditEntry {
  readonly handler: string;
  readonly outcome: string;
}

/** Everything the audit interceptor saw, in order; `GET /audit` answers it. */
@Injectable()
export class AuditTrail {
  /** The entries so far. */
  readonly entries: AuditEntry[] = [];
}

/** The global audit interceptor of the documentation's interceptors chapter, with `catchError`. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly _trail: AuditTrail) {}

  /** Records the outcome of every call it wraps. */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const handler = `${context.getClass().name}.${context.getHandler().name}`;
    return next.handle().pipe(
      tap(() => {
        this._trail.entries.push({ handler, outcome: 'ok' });
      }),
      catchError((e: unknown) => {
        this._trail.entries.push({ handler, outcome: e instanceof Error ? e.name : 'unknown' });
        return throwError(() => e);
      }),
    );
  }
}
