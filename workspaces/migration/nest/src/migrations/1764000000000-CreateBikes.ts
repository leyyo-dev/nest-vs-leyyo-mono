import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Release 1: the bikes with a price and a colour. */
export class CreateBikes1764000000000 implements MigrationInterface {
  name = 'CreateBikes1764000000000';

  /** Applies the change. */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "bikes" ("id" SERIAL NOT NULL, "name" text NOT NULL, "price" integer NOT NULL, "color" text, CONSTRAINT "PK_bikes" PRIMARY KEY ("id"))`,
    );
  }

  /** Takes the change back. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "bikes"`);
  }
}
