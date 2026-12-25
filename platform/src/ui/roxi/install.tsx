'use client';

import { useEffect, useState } from 'react';

type Offer = Event & { prompt: () => Promise<unknown> };
/** Matches "iPhone"; rejects "Android". Tester: https://regex101.com/?flavor=javascript&regex=iPhone%7CiPad%7CiPod */
const APPLE = /iPhone|iPad|iPod/;

/** Her icon on the telephone's screen. The browser says when it can be done; an iPhone only explains how. Nothing is shown to whoever has it already. */
export function Install({ words }: { words: { install: string; installApple: string } }) {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [apple, setApple] = useState(false);
  useEffect(() => {
    const keep = (event: Event) => { event.preventDefault(); setOffer(event as Offer); };
    const done = () => setOffer(null);
    window.addEventListener('beforeinstallprompt', keep);
    window.addEventListener('appinstalled', done);
    setApple(APPLE.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches);
    return () => { window.removeEventListener('beforeinstallprompt', keep); window.removeEventListener('appinstalled', done); };
  }, []);
  if (offer) return <button type="button" onClick={() => { void offer.prompt(); setOffer(null); }}>{words.install}</button>;
  return apple ? <span> {words.installApple}</span> : null;
}
