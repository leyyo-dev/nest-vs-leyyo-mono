import { GoneException } from '@nestjs/common';

/** The article is no longer made; the body carries the article that replaces it. */
export class SkuRetiredException extends GoneException {
  constructor(
    readonly sku: string,
    readonly replacedBy: string,
  ) {
    super({
      statusCode: 410,
      error: 'Gone',
      message: `Article ${sku} is retired, ${replacedBy} replaces it`,
      sku,
      replacedBy,
    });
  }
}
