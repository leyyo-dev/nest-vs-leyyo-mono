import { NotFoundException } from '@nestjs/common';

/** The shop has no article of the SKU. */
export class SkuNotFoundException extends NotFoundException {
  constructor(sku: string) {
    super(`Article ${sku} is not sold here`);
  }
}
