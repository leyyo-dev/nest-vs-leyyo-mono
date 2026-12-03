import type { ServerResponse } from 'node:http';
import { Catch, HttpException, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import { ClsService } from 'nestjs-cls';

/** Adds the id of the call to the body of an error; the rest is left to the filter of NestJS. */
@Catch()
export class CorrelationFilter extends BaseExceptionFilter {
  constructor(
    adapterHost: HttpAdapterHost,
    private readonly cls: ClsService,
  ) {
    super(adapterHost.httpAdapter);
  }

  /** Answers an HTTP exception with its own body and the id; any other as the base filter does. */
  override catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http' || !(exception instanceof HttpException)) {
      super.catch(exception, host);
      return;
    }
    const shown = exception.getResponse();
    const body = typeof shown === 'object' ? shown : { message: shown };
    const status = exception.getStatus();
    this.applicationRef?.reply(
      host.switchToHttp().getResponse<ServerResponse>(),
      { ...body, correlation: this.cls.getId() as string | undefined },
      status,
    );
  }
}
