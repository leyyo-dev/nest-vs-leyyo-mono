'use strict';
/*
 * Writes the resources of the cold-start topic (nvl-14): forty resources of the bike shop, each
 * with the same five routes (list, one, create, change, remove), once as a Leyyo team writes a
 * resource and once as `nest g resource` lays one out, and the entry lists of the two sizes: the
 * first ten resources (50 routes) and all forty (200 routes).
 *
 *   node workspaces/cold-start/commands/generate.cjs           # writes the files
 *   node workspaces/cold-start/commands/generate.cjs --check   # exits 1 when a file differs
 *
 * The files are committed: they are the application, and what each side has to write per resource
 * is counted from them (`commands/measure.cjs` prints the counts). A resource has no package of its
 * own; what packages cost at a start is `workspaces/lazy` and `workspaces/lazy-curve`.
 */
const fs = require('node:fs');
const path = require('node:path');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');

/** [singular, plural] of the forty resources; the first ten are the 50-route application. */
const RESOURCES = [
  ['bike', 'bikes'],
  ['helmet', 'helmets'],
  ['lock', 'locks'],
  ['light', 'lights'],
  ['tire', 'tires'],
  ['saddle', 'saddles'],
  ['pedal', 'pedals'],
  ['chain', 'chains'],
  ['brake', 'brakes'],
  ['basket', 'baskets'],
  ['bell', 'bells'],
  ['pump', 'pumps'],
  ['rack', 'racks'],
  ['trailer', 'trailers'],
  ['glove', 'gloves'],
  ['jersey', 'jerseys'],
  ['bottle', 'bottles'],
  ['mirror', 'mirrors'],
  ['fender', 'fenders'],
  ['grip', 'grips'],
  ['wheel', 'wheels'],
  ['frame', 'frames'],
  ['fork', 'forks'],
  ['stem', 'stems'],
  ['crank', 'cranks'],
  ['cassette', 'cassettes'],
  ['cable', 'cables'],
  ['tube', 'tubes'],
  ['rim', 'rims'],
  ['spoke', 'spokes'],
  ['hub', 'hubs'],
  ['shifter', 'shifters'],
  ['kickstand', 'kickstands'],
  ['pannier', 'panniers'],
  ['sensor', 'sensors'],
  ['battery', 'batteries'],
  ['charger', 'chargers'],
  ['motor', 'motors'],
  ['display', 'displays'],
  ['tool', 'tools'],
];
const SIZES = { 50: 10, 200: 40 };

const cap = (word) => word[0].toUpperCase() + word.slice(1);

// ---------------------------------------------------------------------------------------------
// Leyyo: src/resources/<plural>/, one class per file.
// ---------------------------------------------------------------------------------------------

function leyyoFiles(s, p) {
  const S = cap(s);
  return {
    [`${s}.record.ts`]: `/** A ${s} as the shop keeps it. */
export interface ${S}Record {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly stock: number;
}
`,
    [`${s}.dto.ts`]: `import { Dto, Field, Fqn } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** A ${s} of the shop, as the API answers it. */
@Fqn(FQN)
@Dto()
export class ${S}Dto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  price!: number;
  @Field('leyyo.core.Integer')
  stock!: number;
}
`,
    [`new-${s}.dto.ts`]: `import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** The fields of a new ${s}. */
@Fqn(FQN)
export class New${S}Dto {
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  price!: number;
  @Field('leyyo.core.Integer')
  stock!: number;
}
`,
    [`${s}-id.dto.ts`]: `import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a ${s} in the path. */
@Fqn(FQN)
export class ${S}IdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  ${s}Id!: string;
}
`,
    [`${s}-patch.dto.ts`]: `import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { New${S}Dto } from './new-${s}.dto.ts';

/** The changed fields of a ${s} and its id. */
@Fqn(FQN)
export class ${S}PatchDto extends PartialType(New${S}Dto) {
  @Path()
  @Field('leyyo.core.PlainText')
  ${s}Id!: string;
}
`,
    [`${s}.service.ts`]: `import { Injectable, NotFoundError } from '@leyyo/core';
import type { ${S}PatchDto } from './${s}-patch.dto.ts';
import type { ${S}Record } from './${s}.record.ts';
import type { New${S}Dto } from './new-${s}.dto.ts';

/** What the shop does with its ${p}, kept in memory. */
@Injectable()
export class ${S}Service {
  private readonly _rows = new Map<string, ${S}Record>([
    ['${s}-1', { id: '${s}-1', name: 'First ${s}', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every ${s}. */
  list(): ${S}Record[] {
    return [...this._rows.values()];
  }

  /** One ${s}; a 404 for an id the shop has not. */
  one(id: string): ${S}Record {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: '${s}', id });
    }
    return row;
  }

  /** Adds a ${s} under the next id. */
  create(input: New${S}Dto): ${S}Record {
    this._lastId += 1;
    const row: ${S}Record = {
      id: \`${s}-\${String(this._lastId)}\`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a ${s}. */
  update(input: ${S}PatchDto): ${S}Record {
    const before = this.one(input.${s}Id);
    const row: ${S}Record = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a ${s}; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: '${s}', id });
    }
  }
}
`,
    [`${s}.controller.ts`]: `import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { ${S}IdDto } from './${s}-id.dto.ts';
import { ${S}PatchDto } from './${s}-patch.dto.ts';
import { ${S}Dto } from './${s}.dto.ts';
import type { ${S}Record } from './${s}.record.ts';
import { ${S}Service } from './${s}.service.ts';
import { New${S}Dto } from './new-${s}.dto.ts';

/** The HTTP API of the ${p}: \`/${p}\`. */
@Controller({ path: '/${p}' })
@Fqn(FQN)
@Public()
export class ${S}Controller {
  private readonly _${p} = inject(${S}Service);

  /** The ${p}, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(${S}Dto))
  list(input: PageQuery): HttpList<${S}Record> {
    const rows = this._${p}.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One ${s}. */
  @Get('/:${s}Id')
  @Input(${S}IdDto)
  @Output(${S}Dto)
  @Throws(NotFoundError)
  one(input: ${S}IdDto): ${S}Record {
    return this._${p}.one(input.${s}Id);
  }

  /** Adds a ${s}. */
  @Post()
  @Input(New${S}Dto)
  @Output(${S}Dto)
  create(input: New${S}Dto): ${S}Record {
    return this._${p}.create(input);
  }

  /** Changes the given fields of a ${s}. */
  @Patch('/:${s}Id')
  @Input(${S}PatchDto)
  @Output(${S}Dto)
  @Throws(NotFoundError)
  update(input: ${S}PatchDto): ${S}Record {
    return this._${p}.update(input);
  }

  /** Removes a ${s}. */
  @Delete('/:${s}Id')
  @Input(${S}IdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: ${S}IdDto): void {
    this._${p}.remove(input.${s}Id);
  }
}
`,
  };
}

function leyyoMain(size) {
  const imports = RESOURCES.slice(0, SIZES[size])
    .map(([s, p]) => `import './resources/${p}/${s}.controller.ts';`)
    .join('\n');
  return `// The entry point of the ${size}-route application: every controller is imported at the start,
// with its service and its DTOs (the list is written by commands/generate.cjs).
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './ping.controller.ts';
${imports}
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
`;
}

// ---------------------------------------------------------------------------------------------
// NestJS: src/<plural>/, the layout of `nest g resource`.
// ---------------------------------------------------------------------------------------------

function nestFiles(s, p) {
  const S = cap(s);
  const P = cap(p);
  return {
    [`entities/${s}.entity.ts`]: `/** A ${s} of the shop, as the API answers it and the shop keeps it. */
export class ${S} {
  id: string;
  name: string;
  price: number;
  stock: number;
}
`,
    [`dto/create-${s}.dto.ts`]: `import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new ${s}. */
export class Create${S}Dto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
`,
    [`dto/update-${s}.dto.ts`]: `import { PartialType } from '@nestjs/mapped-types';
import { Create${S}Dto } from './create-${s}.dto.ts';

/** The changed fields of a ${s}. */
export class Update${S}Dto extends PartialType(Create${S}Dto) {}
`,
    [`${p}.service.ts`]: `import { Injectable, NotFoundException } from '@nestjs/common';
import { Create${S}Dto } from './dto/create-${s}.dto.ts';
import { Update${S}Dto } from './dto/update-${s}.dto.ts';
import { ${S} } from './entities/${s}.entity.ts';

/** What the shop does with its ${p}, kept in memory. */
@Injectable()
export class ${P}Service {
  private readonly rows = new Map<string, ${S}>([
    ['${s}-1', Object.assign(new ${S}(), { id: '${s}-1', name: 'First ${s}', price: 1900, stock: 3 })],
  ]);
  private lastId = 1;

  /** Adds a ${s} under the next id. */
  create(create${S}Dto: Create${S}Dto): ${S} {
    this.lastId += 1;
    const row = Object.assign(new ${S}(), create${S}Dto, { id: \`${s}-\${String(this.lastId)}\` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every ${s}. */
  findAll(): ${S}[] {
    return [...this.rows.values()];
  }

  /** One ${s}; a 404 for an id the shop has not. */
  findOne(id: string): ${S} {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(\`${S} \${id} not found\`);
    }
    return row;
  }

  /** Changes the given fields of a ${s}. */
  update(id: string, update${S}Dto: Update${S}Dto): ${S} {
    return Object.assign(this.findOne(id), update${S}Dto);
  }

  /** Removes a ${s}; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(\`${S} \${id} not found\`);
    }
  }
}
`,
    [`${p}.controller.ts`]: `import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { Create${S}Dto } from './dto/create-${s}.dto.ts';
import { Update${S}Dto } from './dto/update-${s}.dto.ts';
import { ${S} } from './entities/${s}.entity.ts';
import { ${P}Service } from './${p}.service.ts';

/** The HTTP API of the ${p}: \`/${p}\`. */
@Controller('${p}')
export class ${P}Controller {
  constructor(private readonly ${p}Service: ${P}Service) {}

  /** Adds a ${s}. */
  @Post()
  create(@Body() create${S}Dto: Create${S}Dto): ${S} {
    return this.${p}Service.create(create${S}Dto);
  }

  /** Every ${s}. */
  @Get()
  findAll(): ${S}[] {
    return this.${p}Service.findAll();
  }

  /** One ${s}. */
  @Get(':id')
  findOne(@Param('id') id: string): ${S} {
    return this.${p}Service.findOne(id);
  }

  /** Changes the given fields of a ${s}. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() update${S}Dto: Update${S}Dto): ${S} {
    return this.${p}Service.update(id, update${S}Dto);
  }

  /** Removes a ${s}. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.${p}Service.remove(id);
  }
}
`,
    [`${p}.module.ts`]: `import { Module } from '@nestjs/common';
import { ${P}Controller } from './${p}.controller.ts';
import { ${P}Service } from './${p}.service.ts';

/** The ${p} of the shop. */
@Module({
  controllers: [${P}Controller],
  providers: [${P}Service],
})
export class ${P}Module {}
`,
  };
}

function nestAppModule(size) {
  const resources = RESOURCES.slice(0, SIZES[size]);
  const imports = resources
    .map(([, p]) => `import { ${cap(p)}Module } from './${p}/${p}.module.ts';`)
    .join('\n');
  const list = resources.map(([, p]) => `    ${cap(p)}Module,`).join('\n');
  return `import { Module } from '@nestjs/common';
import { PingController } from './ping.controller.ts';
${imports}

/** The ${size}-route application: one module per resource (the list is written by commands/generate.cjs). */
@Module({
  imports: [
${list}
  ],
  controllers: [PingController],
})
export class App${size}Module {}
`;
}

// ---------------------------------------------------------------------------------------------

/** Every generated file: its path under the topic and its text, formatted by the repository's Prettier. */
async function files() {
  const prettier = require(path.join(REPO, 'node_modules', 'prettier'));
  const options = await prettier.resolveConfig(path.join(TOPIC, 'leyyo', 'src', 'main-50.ts'));
  const out = new Map();
  for (const [s, p] of RESOURCES) {
    for (const [name, text] of Object.entries(leyyoFiles(s, p))) {
      out.set(`leyyo/src/resources/${p}/${name}`, text);
    }
    for (const [name, text] of Object.entries(nestFiles(s, p))) {
      out.set(`nest/src/${p}/${name}`, text);
    }
  }
  for (const size of Object.keys(SIZES)) {
    out.set(`leyyo/src/main-${size}.ts`, leyyoMain(size));
    out.set(`nest/src/app-${size}.module.ts`, nestAppModule(size));
  }
  for (const [relative, text] of out) {
    out.set(relative, await prettier.format(text, { ...options, filepath: relative }));
  }
  return out;
}

async function main() {
  const isCheck = process.argv.includes('--check');
  const different = [];
  const generated = await files();
  for (const [relative, text] of generated) {
    const file = path.join(TOPIC, relative);
    const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined;
    if (current === text) continue;
    different.push(relative);
    if (!isCheck) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
    }
  }
  if (isCheck && different.length > 0) {
    process.stderr.write(`differs from the generator:\n${different.join('\n')}\n`);
    process.exit(1);
  }
  process.stdout.write(
    isCheck ? `${generated.size} files as generated\n` : `${different.length} files written\n`,
  );
}

if (require.main === module) {
  main().catch((e) => {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(1);
  });
}

module.exports = { RESOURCES, SIZES };
