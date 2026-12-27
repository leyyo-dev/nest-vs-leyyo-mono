/** The roles of the shop, declared once for the rules of `@leyyo/security`. */
declare module '@leyyo/security' {
  interface SecurityNames {
    roles: 'admin' | 'mechanic' | 'customer';
  }
}

export {};
