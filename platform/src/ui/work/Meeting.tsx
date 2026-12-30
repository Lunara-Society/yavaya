import type { MessageKey, Translator } from '@/i18n';
import { interviewAction } from '@/app/work/actions';
import type { Interview } from '@/server/domains/work/interviews';
import { LocalTime, MeetingTime } from './MeetingTime';

type Props = { postId: string; applicationId: string; t: Translator; locale: string; employer: boolean; slot?: Interview };

export function Meeting({ postId, applicationId, t, locale, employer, slot }: Props) {
  if (!employer && !slot) return null;
  const future = slot && slot.startsAt > new Date();
  const active = future && ['proposed','accepted'].includes(slot.status);
  const identity = <>
    <input type="hidden" name="postId" value={postId} />
    <input type="hidden" name="applicationId" value={applicationId} />
    <input type="hidden" name="revision" value={slot?.revision ?? ''} />
  </>;
  return <section className="wk-meeting" id={'meet-' + applicationId}>
    <h3 className="sc-h-sm">{t('work.meet.title')}</h3>
    {slot && <>
      <p><strong>{t(('work.meet.' + (!future && ['accepted','proposed'].includes(slot.status) ? 'past' : slot.status)) as MessageKey)}</strong>
        {' · '}{t(('work.meet.' + slot.mode) as MessageKey)}</p>
      <p>{new Intl.DateTimeFormat(locale, { timeZone: slot.zone, dateStyle: 'medium', timeStyle: 'short' }).format(slot.startsAt)} · {slot.zone}</p>
      <p className="muted"><LocalTime value={slot.startsAt.toISOString()} locale={locale} /></p>
      {active && <form action={interviewAction} className="btn-row">
        {identity}
        {!employer && slot.status === 'proposed' && <button className="btn btn-gold" name="action" value="accept">{t('work.meet.accept')}</button>}
        {!employer && <button className="btn btn-line" name="action" value="change">{t('work.meet.change')}</button>}
        <button className="btn btn-line" name="action" value="cancel">{t('work.meet.cancel')}</button>
      </form>}
      {future && slot.status === 'accepted' && <>
        <p>{t('work.meet.arrange')}</p>
        <a className="btn btn-line" download href={'/work/calendar/' + applicationId}>{t('work.meet.calendar')}</a>
      </>}
    </>}
    {employer && !(future && slot?.status === 'accepted') && <details>
      <summary>{t('work.meet.propose')}</summary>
      <form className="mk-form" action={interviewAction}>
        {identity}
        <MeetingTime label={t('work.meet.date')} invalid={t('work.meet.invalid')} />
        <label>{t('work.meet.mode')}
          <select name="mode">{['phone','video','person'].map(v => <option key={v} value={v}>{t(('work.meet.'+v) as MessageKey)}</option>)}</select>
        </label>
        <button className="btn btn-gold" name="action" value="propose">{t('work.meet.propose')}</button>
      </form>
    </details>}
  </section>;
}
