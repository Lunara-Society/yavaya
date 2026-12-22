import type { ReactNode } from 'react';
import { useAuth } from '../../../mobile/src/business/auth';
import { S } from '../strings';
import { H } from '../words/hubs';
import { Gold, Note } from './kit';

/** What needs an account waits here, saying why, with the one way in. Everything that does not is outside it. */
export function SignedIn({ children, why = H.signIn }: { children: ReactNode; why?: string }) {
  const auth = useAuth();
  if (auth.status === 'signed_in') return <>{children}</>;
  return (
    <>
      <Note>{why}</Note>
      <Gold label={S.googleSignIn} onPress={() => void auth.signIn('google')} />
    </>
  );
}
