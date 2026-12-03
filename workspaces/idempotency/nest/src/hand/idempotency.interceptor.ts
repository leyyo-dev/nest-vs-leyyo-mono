import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { finalize, of, tap, type Observable } from 'rxjs';

/** The parts of the request the interceptor reads. */
interface KeyedRequest {
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  readonly body: unknown;
}

/** The answer of a key's first request, with the hash of its body. */
interface StoredAnswer {
  readonly hash: string;
  readonly body: unknown;
}

/**
 * The interceptor a team writes by hand from the Interceptors chapter: the answer of the first
 * request with an `Idempotency-Key` is kept in a map and returned to every repeat.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly answers = new Map<string, StoredAnswer>();
  private readonly running = new Set<string>();

  /** Answers a known key from the map; runs the handler for a new one and keeps its answer. */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<KeyedRequest>();
    const key = request.headers['idempotency-key'];
    if (typeof key !== 'string' || key === '') {
      return next.handle();
    }
    const hash = createHash('sha256').update(JSON.stringify(request.body)).digest('hex');
    const stored = this.answers.get(key);
    if (stored) {
      if (stored.hash !== hash) {
        throw new UnprocessableEntityException('Idempotency-Key was used for another request');
      }
      return of(stored.body);
    }
    if (this.running.has(key)) {
      throw new ConflictException('A request with this Idempotency-Key is still running');
    }
    this.running.add(key);
    return next.handle().pipe(
      tap((body) => this.answers.set(key, { hash, body })),
      finalize(() => this.running.delete(key)),
    );
  }
}
