import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import type { Observable } from 'rxjs';

/** Keeps the name of the handler of the call, which an exception filter cannot ask for. */
@Injectable()
export class HandlerInterceptor implements NestInterceptor {
  constructor(private readonly cls: ClsService) {}

  /** Writes `Class.method` of the route into the store of the call. */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    this.cls.set('handler', `${context.getClass().name}.${context.getHandler().name}`);
    return next.handle();
  }
}
