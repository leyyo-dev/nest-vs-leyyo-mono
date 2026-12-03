import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { KafkaContext } from '@nestjs/microservices';
import type { Counter, Histogram } from '@prometheus-io/client';
import { InjectMetric } from '@willsoto/nestjs-prometheus';
import type { Request, Response } from 'express';
import { tap, type Observable } from 'rxjs';

/**
 * Measures what an interceptor reaches: the HTTP handlers and the Kafka event handlers. A request
 * no route took never comes here, and neither do queue jobs, cron jobs, queries or cache calls.
 */
@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(
    @InjectMetric('http_server_requests_total') private readonly requests: Counter<string>,
    @InjectMetric('http_server_request_duration_seconds')
    private readonly requestTime: Histogram<string>,
    @InjectMetric('kafka_messages_consumed_total') private readonly messages: Counter<string>,
    @InjectMetric('kafka_message_duration_seconds') private readonly messageTime: Histogram<string>,
  ) {}

  /** Times the handler and counts its outcome. */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() === 'http') {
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
    const topic = context.switchToRpc().getContext<KafkaContext>().getTopic();
    const stop = this.messageTime.startTimer({ topic });
    return next.handle().pipe(
      tap({
        next: () => {
          this.messages.inc({ topic, result: 'ok' });
        },
        error: () => {
          this.messages.inc({ topic, result: 'error' });
        },
        finalize: () => {
          stop();
        },
      }),
    );
  }
}
