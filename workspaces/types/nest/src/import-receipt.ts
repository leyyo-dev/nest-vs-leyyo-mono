/** What an import answers: how many bikes it took, the names it read and the keys nobody declared. */
export interface ImportReceipt {
  readonly imported: number;
  readonly names: string[];
  readonly extraKeys: string[];
}

const DECLARED = new Set(['id', 'name', 'gears', 'priceCents']);

/** The receipt of the items a handler was given, with the keys of them that no bike declares. */
export const receiptOf = (items: readonly object[]): ImportReceipt => ({
  imported: items.length,
  names: items.map((i) => (i as { name: string }).name),
  extraKeys: [...new Set(items.flatMap((i) => Object.keys(i)))].filter((k) => !DECLARED.has(k)),
});
