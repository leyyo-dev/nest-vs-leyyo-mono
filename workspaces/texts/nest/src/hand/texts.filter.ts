import {
  BadRequestException,
  Catch,
  HttpException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { languageOf, type LanguageRequest } from './language.ts';
import { ShopException } from './shop.exception.ts';
import { TextsService } from './texts.service.ts';

interface JsonResponse {
  status(code: number): { json(body: unknown): void };
  setHeader(name: string, value: string): void;
}

/**
 * Writes the errors of the shop and the validation messages in the language of the request. A
 * validation message is `key|property|constraint`, as the DTOs give it in `message`; a message
 * that is no key of the team (a decorator without `message`) passes as class-validator wrote it.
 */
@Catch(HttpException)
export class TextsFilter implements ExceptionFilter {
  constructor(private readonly texts: TextsService) {}

  /** Answers an exception in the language of its request. */
  catch(exception: HttpException, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const language = languageOf(http.getRequest<LanguageRequest>());
    const response = http.getResponse<JsonResponse>();
    const status = exception.getStatus();
    response.setHeader('Content-Language', language);
    if (exception instanceof ShopException) {
      response.status(status).json({
        statusCode: status,
        error: exception.key,
        message: this.texts.t(language, exception.key, exception.args),
      });
      return;
    }
    const body = exception.getResponse();
    if (exception instanceof BadRequestException && typeof body === 'object') {
      const messages = (body as { message?: unknown }).message;
      if (Array.isArray(messages)) {
        response.status(status).json({
          ...body,
          message: messages.map((m) => this.translate(language, String(m))),
        });
        return;
      }
    }
    response.status(status).json(body);
  }

  private translate(language: string, message: string): string {
    const [key = '', property, constraint] = message.split('|');
    return key.startsWith('validation.')
      ? this.texts.t(language, key, { property, constraint })
      : message;
  }
}
