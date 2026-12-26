/**
 * A list of words that is asked with what somebody wrote. An object of the language already answers to words of its own, and one of them,
 * "constructor", is what half of Nicaragua calls a builder: "recuérdame llamar al constructor mañana" broke her. This one only knows what is in it.
 */
export const table = <T>(words: Readonly<Record<string, T>>): Readonly<Record<string, T>> => Object.assign(Object.create(null) as Record<string, T>, words);
