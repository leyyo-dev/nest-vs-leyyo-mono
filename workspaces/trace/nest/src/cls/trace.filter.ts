import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { ClsService } from 'nestjs-cls';

/**
 * Catches everything, as the "Exception filters" page of the docs writes a filter with the HTTP
 * adapter: logs a failure with the id, the handler and the route of the call, and answers the id.
 */
@Catch()
export class TraceFilter implements ExceptionFilter {
  private readonly logger = new Logger(TraceFilter.name);

  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly cls: ClsService,
  ) {}

  /** Logs a 5xx and answers; an exception below 500 keeps its own body. */
  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const http = host.switchToHttp();
    const request = http.getRequest<IncomingMessage & { route?: { path?: string } }>();
    const response = http.getResponse<ServerResponse>();
    const correlation = this.cls.getId();
    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    if (status >= 500) {
      this.logger.error({
        msg: 'handler failed',
        correlation,
        handler: this.cls.get<string | undefined>('handler'),
        method: request.method,
        route: request.route?.path,
        err: exception,
      });
    }
    const shown = isHttp && status < 500 ? exception.getResponse() : undefined;
    const body =
      typeof shown === 'object' ? shown : { statusCode: status, message: 'Internal server error' };
    httpAdapter.setHeader(response, 'Correlation-Id', correlation);
    httpAdapter.reply(response, { ...body, correlation }, status);
  }
}
