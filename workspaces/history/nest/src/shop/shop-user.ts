/** The payload of a verified token, as the guard puts it on the request. */
export interface ShopUser {
  readonly sub: string;
}

/** A request once the guard has run. */
export interface ShopRequest {
  readonly headers: { readonly authorization?: string };
  user?: ShopUser;
}
