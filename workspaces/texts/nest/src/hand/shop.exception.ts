import { HttpException, type HttpStatus } from '@nestjs/common';
import type { TextArgs } from './texts.service.ts';

/** An error of the shop: the key of its text and the values the text is filled with. */
export class ShopException extends HttpException {
  constructor(
    readonly key: string,
    readonly args: TextArgs,
    status: HttpStatus,
  ) {
    super(key, status);
  }
}
