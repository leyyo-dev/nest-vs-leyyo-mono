import { z } from 'zod';

/** A customer as the shop shows it: the answer is the schema's output, so no password hash. */
export const customerSchema = z.object({
  id: z.string(),
  givenName: z.string(),
  familyName: z.string(),
  email: z.string(),
  nickname: z.string().optional(),
  isAdmin: z.boolean(),
});

/** A bike as the shop shows it. */
const bikeSchema = z.object({
  id: z.string(),
  model: z.string(),
  name: z.string(),
  category: z.string(),
  isElectric: z.boolean(),
  inStock: z.boolean(),
  priceCents: z.number().int(),
});

/** A branch with the bikes on its floor; a bike shows no branch, so the answer has no cycle. */
export const branchSchema = z.object({
  id: z.string(),
  city: z.string(),
  bikes: z.array(bikeSchema),
});
