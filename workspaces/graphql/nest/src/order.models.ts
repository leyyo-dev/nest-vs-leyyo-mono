import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

/** A customer as the shop shows it. */
@ObjectType()
export class Customer {
  @Field(() => ID) id: string;
  @Field() givenName: string;
  @Field() familyName: string;
}

/** An order; its customer and its note come from field resolvers. */
@ObjectType()
export class Order {
  @Field(() => ID) id: string;
  @Field(() => Int) totalCents: number;
  customerId: string;
  internalNote: string;
}
