/**
 * The data of a DTO class: its fields, without the class. An object literal is a `Shape<XDto>`,
 * and a `Shape<XDto>` is taken where the contract names `XDto`.
 */
export type Shape<T> = { [K in keyof T]: T[K] };
