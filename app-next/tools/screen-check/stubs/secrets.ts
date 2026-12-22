const kept = new Map<string, string>();
export const getItemAsync = async (key: string) => kept.get(key) ?? null;
export const setItemAsync = async (key: string, value: string) => { kept.set(key, value); };
export const deleteItemAsync = async (key: string) => { kept.delete(key); };
