import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Counter, Histogram } from '@prometheus-io/client';
import { InjectMetric } from '@willsoto/nestjs-prometheus';
import type { Request, Response } from 'express';
import type { Observable } from 'rxjs';

/**
 * The interceptor of `equipped/` with one word changed: the label is the address of the request
 * (`request.path`), not the template of its route. Every bike id is then a label set of its own.
 */
@Injectable()
export class RawLabelInterceptor implements NestInterceptor {
  constructor(
    @InjectMetric('http_server_requests_total') private readonly requests: Counter<string>,
    @InjectMetric('http_server_request_duration_seconds')
    private readonly requestTime: Histogram<string>,
  ) {}

  /** Times the handler and counts its outcome. */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const labels = { method: request.method, route: request.path };
    const stop = this.requestTime.startTimer(labels);
    response.once('finish', () => {
      stop();
      this.requests.inc({ ...labels, status: response.statusCode });
    });
    return next.handle();
  }
}
