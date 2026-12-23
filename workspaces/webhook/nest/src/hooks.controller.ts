import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { IsString } from 'class-validator';
import { GithubParsedSignatureGuard, GithubSignatureGuard } from './github-signature.guard.ts';

/** The fields of a GitHub `push` event the shop reads. */
export class PushEventDto {
  @IsString() ref: string;
  @IsString() after: string;
}

/** The commits of the pushes the handlers ran for. */
const pushes: string[] = [];

/** The GitHub webhook of the shop. */
@Controller('hooks')
export class HooksController {
  /** A push, its signature checked over the raw body. */
  @Post('github')
  @HttpCode(204)
  @UseGuards(GithubSignatureGuard)
  github(@Body() input: PushEventDto): void {
    pushes.push(input.after);
  }

  /** A push, its signature checked over the parsed JSON written again. */
  @Post('github-parsed')
  @HttpCode(204)
  @UseGuards(GithubParsedSignatureGuard)
  githubParsed(@Body() input: PushEventDto): void {
    pushes.push(input.after);
  }

  /** How many pushes the handlers ran for, for the scenarios. */
  @Get('pushes')
  count(): { count: number } {
    return { count: pushes.length };
  }
}
