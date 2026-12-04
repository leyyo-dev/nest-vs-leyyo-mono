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

/** Measures the HTTP handlers; a request no route took never comes here. */
@Injectable()
export class MetricsInterceptor implements NestInterceptor {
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
    // The route template of Express, never the address: `/bikes/:bikeId`, not `/bikes/42`.
    const labels = { method: request.method, route: (request.route as { path: string }).path };
    const stop = this.requestTime.startTimer(labels);
    // The status is known once the exception filters ran, so it is read when the answer ends.
    response.once('finish', () => {
      stop();
      this.requests.inc({ ...labels, status: response.statusCode });
    });
    return next.handle();
  }
}
