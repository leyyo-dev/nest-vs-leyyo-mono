import type { Email, Integer, PlainText } from '@leyyo/rule-types';

/** `POST /listings`: a used bike a customer offers. An interface, validated as it is written. */
export interface CreateBike {
  email: Email;
  name: PlainText<{ max: 80 }>;
  gears: Integer<{ min: 1; max: 30 }>;
  priceCents: Integer<{ min: 0 }>;
  isElectric?: boolean;
}

/** A listing as the shop answers it; an interface too, so the answer is a whitelist of its fields. */
export interface BikeListing {
  id: string;
  name: string;
  gears: number;
  priceCents: number;
  isElectric: boolean;
}
