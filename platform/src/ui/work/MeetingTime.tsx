'use client';

import { useEffect, useState } from 'react';

export function MeetingTime({ label, invalid }: { label: string; invalid: string }) {
  const [zone, setZone] = useState('UTC');
  const [iso, setIso] = useState('');
  useEffect(() => setZone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'), []);
  return <label>{label} · {zone}
    <input type="datetime-local" required onChange={event => {
      const input = event.currentTarget;
      const date = new Date(input.value);
      const valid = !isNaN(date.valueOf()) && date.valueOf() > Date.now() &&
        new Date(date.valueOf() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16) === input.value;
      input.setCustomValidity(valid ? '' : invalid);
      setIso(valid ? date.toISOString() : '');
    }} />
    <input type="hidden" name="startsAt" value={iso} />
    <input type="hidden" name="zone" value={zone} />
  </label>;
}

export function LocalTime({ value, locale }: { value: string; locale: string }) {
  const [label, setLabel] = useState('');
  useEffect(() => setLabel(new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'long' }).format(new Date(value))), [locale, value]);
  return label ? <time dateTime={value}>{label}</time> : null;
}
