import type { MigrationInterface, QueryRunner } from 'typeorm';

/** A migration that fails halfway: its first statement is fine, its second names no table. */
export class StockAndBroken1764900000000 implements MigrationInterface {
  name = 'StockAndBroken1764900000000';

  /** Applies the change. */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bikes" ADD "stock" integer NOT NULL DEFAULT 0`);
    await queryRunner.query(`ALTER TABLE "bikes_missing" ADD "stock" integer`);
  }

  /** Takes the change back. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bikes" DROP COLUMN "stock"`);
  }
}
