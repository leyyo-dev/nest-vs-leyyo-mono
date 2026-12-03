// The front end of the shop as it was written for the first bike service: the card of a bike and
// the body of its "new bike" form, typed by what `@hey-api/openapi-ts` writes from the OpenAPI
// document of the Leyyo bike service (`types.gen.ts`, generated next to this file by the suite).
import type { BikeControllerCreateData, VeloShopBikeDto } from './types.gen.ts';

/** The text of a bike's card. */
export const cardOf = (bike: VeloShopBikeDto): string =>
  `${bike.model}: ${(bike.price / 100).toFixed(2)} EUR`;

/** The body the form sends for a new bike. */
export const newBikeOf = (model: string, price: number): BikeControllerCreateData['body'] => ({
  model,
  price,
});
