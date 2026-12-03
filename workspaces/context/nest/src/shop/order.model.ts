import { Field, ObjectType } from '@nestjs/graphql';

/** An order, as the services answer it. */
export interface OrderRecord {
  sku: string;
  status: string;
}

/** An order of the shop. */
@ObjectType()
export class Order implements OrderRecord {
  @Field() sku: string;
  @Field() status: string;
}
