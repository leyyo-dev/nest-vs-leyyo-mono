import type { ServerResponse } from 'node:http';
import { Catch, HttpException, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import type { ShopRequest } from '../shop/shop-request.ts';

/**
 * Adds the id of the call to the body of an error; everything else is left to the filter of
 * NestJS it extends, as "Inheritance" of the Exception filters chapter shows.
 */
@Catch()
export class CorrelationFilter extends BaseExceptionFilter {
  constructor(adapterHost: HttpAdapterHost) {
    super(adapterHost.httpAdapter);
  }

  /** Answers an HTTP exception with its own body and the id; any other as the base filter does. */
  override catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http' || !(exception instanceof HttpException)) {
      super.catch(exception, host);
      return;
    }
    const http = host.switchToHttp();
    const shown = exception.getResponse();
    const body = typeof shown === 'object' ? shown : { message: shown };
    const correlation = http.getRequest<ShopRequest>().correlationId;
    const status = exception.getStatus();
    this.applicationRef?.reply(
      http.getResponse<ServerResponse>(),
      { ...body, correlation },
      status,
    );
  }
}
