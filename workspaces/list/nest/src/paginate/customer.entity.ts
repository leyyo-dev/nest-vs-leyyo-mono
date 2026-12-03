import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, PrimaryColumn } from 'typeorm';
import { AddressEmbed } from './address.embed.ts';

/**
 * A customer of the shop: the table, and with its `@ApiProperty()` fields the answer. The two
 * hidden columns are never selected (`select: false`).
 */
@Entity('customers')
export class CustomerEntity {
  @ApiProperty()
  @PrimaryColumn('text')
  id: string;

  @ApiProperty()
  @Column('text')
  givenName: string;

  @ApiProperty()
  @Column('text')
  email: string;

  @ApiProperty()
  @Column(() => AddressEmbed)
  address: AddressEmbed;

  @ApiProperty({ type: 'integer' })
  @Column('integer')
  points: number;

  @ApiProperty()
  @Column('boolean')
  isMember: boolean;

  @ApiProperty()
  @Column('text')
  joinedAt: string;

  @Column('text', { select: false })
  passwordHash: string;

  @Column('text', { select: false })
  internalNote: string;
}
