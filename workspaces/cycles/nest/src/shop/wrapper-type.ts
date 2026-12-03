/**
 * Wrapper type used to circumvent the ESM modules circular dependency issue: the type of a
 * constructor parameter written with it is saved in the metadata as `Object`, not as the class
 * (the "Common pitfalls" of the SWC recipe in the NestJS documentation).
 */
export type WrapperType<T> = T;
