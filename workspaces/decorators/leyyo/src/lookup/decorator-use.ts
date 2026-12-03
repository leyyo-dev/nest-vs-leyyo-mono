/** One use of a decorator of the shop, as the lookups list it. */
export interface DecoratorUse {
  readonly className: string;
  /** The method; left out for a use on the class. */
  readonly member?: string | undefined;
  readonly decorator: string;
  readonly kind?: string;
  readonly format?: string;
  readonly roles?: readonly string[];
}
