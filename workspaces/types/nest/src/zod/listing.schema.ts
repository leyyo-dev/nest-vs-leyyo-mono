import { z } from 'zod';

/**
 * `POST /listings`: the listing as a zod schema, the limits of the other rows. An object schema
 * of zod drops the keys it does not declare (`isAdmin`).
 */
export const CreateBikeSchema = z.object({
  email: z.email(),
  name: z.string().trim().min(1).max(80),
  gears: z.int().min(1).max(30),
  priceCents: z.int().min(0),
  isElectric: z.boolean().optional(),
});

/** The body as the handler gets it. */
export type CreateBike = z.infer<typeof CreateBikeSchema>;

/** A listing as the shop answers it: only these five fields. */
export const BikeListingSchema = z.object({
  id: z.string(),
  name: z.string(),
  gears: z.int(),
  priceCents: z.int(),
  isElectric: z.boolean(),
});

/** A listing as the handler returns it. */
export type BikeListing = z.infer<typeof BikeListingSchema>;
