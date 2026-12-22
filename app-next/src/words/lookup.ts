/** Words looked up by a key the server or a list gives. A key nobody translated shows as itself rather than as nothing. */
export type Lookup = Readonly<Record<string, string>>;
export const wordFor = (words: Lookup, key: string): string => words[key] ?? key;
