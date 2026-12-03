/** What a call knows about itself: its id, who called and in which language. */
export interface CallContext {
  readonly correlationId: string | undefined;
  readonly caller?: string | undefined;
  readonly language?: string | undefined;
}
