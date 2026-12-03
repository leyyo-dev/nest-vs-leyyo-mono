/** How often each class of the application was constructed, since the start. */
export const constructions: Record<string, number> = {};

/** Counts one construction of a class; called from its constructor. */
export const constructed = (name: string): void => {
  constructions[name] = (constructions[name] ?? 0) + 1;
};
