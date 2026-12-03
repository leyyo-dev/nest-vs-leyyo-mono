import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Release 2, the generated migration corrected by hand: the price is renamed instead of dropped
 * and added, and the currency gets a value for the rows that exist before it is required.
 */
export class PriceCentsCurrency1764800000000 implements MigrationInterface {
  name = 'PriceCentsCurrency1764800000000';

  /** Applies the change. */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bikes" RENAME COLUMN "price" TO "priceCents"`);
    await queryRunner.query(`ALTER TABLE "bikes" ADD "currency" text NOT NULL DEFAULT 'EUR'`);
    await queryRunner.query(`ALTER TABLE "bikes" ALTER COLUMN "currency" DROP DEFAULT`);
    await queryRunner.query(`ALTER TABLE "bikes" DROP COLUMN "color"`);
  }

  /** Takes the change back. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bikes" ADD "color" text`);
    await queryRunner.query(`ALTER TABLE "bikes" DROP COLUMN "currency"`);
    await queryRunner.query(`ALTER TABLE "bikes" RENAME COLUMN "priceCents" TO "price"`);
  }
}
