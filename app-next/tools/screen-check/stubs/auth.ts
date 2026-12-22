const signedIn = () => (globalThis as { PLAN?: { signedIn: boolean } }).PLAN?.signedIn ?? true;
export const useAuth = () => ({ status: signedIn() ? 'signed_in' : 'signed_out', member: signedIn() ? { yayId: 'YAY-9367-4947', firstName: 'Ana' } : null, signIn: async () => undefined, signOut: async () => undefined });
export const restoreSession = async () => true;
