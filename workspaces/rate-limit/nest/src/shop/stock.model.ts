import { Field, ObjectType } from '@nestjs/graphql';

/** Whether a bike is in stock. */
@ObjectType()
export class Stock {
  @Field() bikeId: string;
  @Field() isInStock: boolean;
}
