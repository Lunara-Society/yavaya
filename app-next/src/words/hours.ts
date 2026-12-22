/** One o'clock is one and all the others are many: "a la 1:15 p. m.", but "a las 2:15 p. m." */
/** Starts with a one alone. Matches "1:15 p. m."; not "11:15" or "10:15". Tester: https://regex101.com/?flavor=javascript&regex=%5E1%3A */
const ONE = /^1:/;
export const theHour = (hour: string): string => `${ONE.test(hour) ? 'la' : 'las'} ${hour}`;
export const atHour = (hour: string): string => `a ${theHour(hour)}`;
export const itIs = (hour: string): string => `${ONE.test(hour) ? 'es' : 'son'} ${theHour(hour)}`;
