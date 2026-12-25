'use client';

import { useEffect } from 'react';

/** What Roxi prepared comes after the "#" of the address, so it never reached a server: here it goes into the form, to be looked at. */
export function Fill() {
  useEffect(() => {
    const given = new URLSearchParams(window.location.hash.slice(1));
    const form = document.getElementById('nuevo') as HTMLFormElement | null;
    const kind = given.get('k');
    if (!form || !kind) return;
    (form.closest('details') as HTMLDetailsElement | null)?.setAttribute('open', '');
    for (const [name, value] of [['title', given.get('t')], ['amount', given.get('p')], ['until', given.get('h')]] as const) {
      const box = form.elements.namedItem(name);
      if (box instanceof HTMLInputElement && value) box.value = value;
    }
    const choice = form.querySelector<HTMLInputElement>(`input[name="kind"][value="${CSS.escape(kind)}"]`);
    if (choice) choice.checked = true;
    window.history.replaceState(null, '', window.location.pathname);
    form.scrollIntoView({ block: 'start' });
  }, []);
  return null;
}
