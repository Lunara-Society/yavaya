import type { Translator } from '@/i18n';
import type { MessageKey } from '@/i18n';
import { ROXI_MEMORY_RULES } from '@/config/business-rules';
import type { ItemView } from '@/server/domains/roxi/items';
import type { MemoryLock, MemoryPermission } from '@/server/domains/roxi/memory';
import { SENSITIVE_TOPICS, TOPICS } from '@/server/domains/roxi/never-keep';
import { PrivateClock } from './private-clock';
import { addItemAction, correctItemAction, deleteItemAction, openPrivateAction, privateItemAction, removePinAction, setPinAction } from '../actions';

/**
 * The part of "Mis cosas con Roxi" that is about the member: what she may
 * remember, what she remembers, and what stays behind the PIN.
 */

/** Everyday things and sensitive ones, chosen by the member when they write or correct one. */
function TopicChoice({ t, value }: { t: Translator; value?: string }) {
  return (
    <label>
      <span>{t('roxi.memory.topic_label')}</span>
      <select name="topic" defaultValue={value ?? 'me'}>
        {TOPICS.map((topic) => (
          <option key={topic} value={topic}>
            {SENSITIVE_TOPICS.includes(topic) ? t('roxi.memory.topic_private', { topic: t(`roxi.memory.topic.${topic}`) }) : t(`roxi.memory.topic.${topic}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** One thing Roxi keeps: who wrote it down and when, and the three things a member can do with it. */
function Kept({ t, item, date }: { t: Translator; item: ItemView; date: (value: Date) => string }) {
  const source = item.by === 'roxi' ? 'roxi.memory.by_roxi' : item.by === 'member' ? 'roxi.memory.by_member' : 'roxi.memory.by_unknown';
  return (
    <li id={`item-${item.id}`} className="mm-kept">
      <p className="rx-item-title">{item.title}</p>
      {item.detail ? <p className="rx-small">{item.detail}</p> : null}
      <p className="rx-small">{t(source, { date: date(item.createdAt) })}</p>
      <div className="mm-do">
        <details>
          <summary>{t('roxi.memory.correct')}</summary>
          <form action={correctItemAction} className="rx-form">
            <input type="hidden" name="id" value={item.id} />
            <label>
              <span>{t('roxi.memory.correct_label')}</span>
              <input name="title" required maxLength={160} defaultValue={item.title} />
            </label>
            {item.kind === 'fact' ? <TopicChoice t={t} value={item.topic} /> : null}
            <button type="submit" className="rx-line">{t('roxi.memory.save')}</button>
          </form>
        </details>
        <form action={privateItemAction}>
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="private" value={item.private ? 'no' : 'yes'} />
          <button type="submit">{t(item.private ? 'roxi.memory.show' : 'roxi.memory.hide')}</button>
        </form>
        <form action={deleteItemAction}>
          <input type="hidden" name="id" value={item.id} />
          <button type="submit">{t('roxi.memory.delete')}</button>
        </form>
      </div>
    </li>
  );
}

/** The permission in one line once it is answered; the question itself until then. */
export function PermissionCard({ t, permission }: { t: Translator; permission: MemoryPermission }) {
  if (!permission.answered) {
    return (
      <section className="rx-section mm-ask">
        <div>
          <h2>{t('roxi.memory.permission.short')}</h2>
          <p className="rx-small">{t('roxi.memory.permission.short_lead')}</p>
        </div>
        <a className="rx-cta" href="/roxi/memory/permiso">{t('roxi.memory.permission.choose')}</a>
      </section>
    );
  }
  return (
    <section className="rx-section mm-ask">
      <div>
        <h2>{t(permission.general ? 'roxi.memory.permission.on' : 'roxi.memory.permission.off')}</h2>
        {permission.general ? <p className="rx-small">{t(permission.sensitive ? 'roxi.memory.permission.sensitive_on' : 'roxi.memory.permission.sensitive_off')}</p> : null}
      </div>
      <a className="rx-line mm-link" href="/roxi/memory/permiso">{t('roxi.memory.permission.change')}</a>
    </section>
  );
}

export function AboutMe({ t, facts, date }: { t: Translator; facts: ItemView[]; date: (value: Date) => string }) {
  // Newest first inside each topic; what was kept before topics existed goes last, under its own name.
  const groups = [...TOPICS.map((topic) => ({ key: topic as string, items: facts.filter((fact) => fact.topic === topic) })), { key: 'other', items: facts.filter((fact) => !fact.topic) }].filter((group) => group.items.length > 0);
  return (
    <section className="rx-section" id="fact">
      <h2>{t('roxi.memory.facts')}</h2>
      <p className="rx-small">{t(facts.length ? 'roxi.memory.facts_lead' : 'roxi.memory.facts_empty')}</p>
      <div className="mm-topics">
        {groups.map((group) => (
          <div key={group.key}>
            <h3>{t(`roxi.memory.topic.${group.key}` as MessageKey)}</h3>
            <ul className="mm-list">
              {group.items
                .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
                .map((fact) => (
                  <Kept key={fact.id} t={t} item={fact} date={date} />
                ))}
            </ul>
          </div>
        ))}
      </div>
      <form action={addItemAction} className="rx-form mm-add">
        <input type="hidden" name="kind" value="fact" />
        <label>
          <span>{t('roxi.memory.fact_title')}</span>
          <input name="title" required maxLength={160} placeholder={t('roxi.memory.fact_hint')} />
        </label>
        <TopicChoice t={t} />
        <button type="submit" className="rx-line">{t('roxi.memory.add')}</button>
      </form>
    </section>
  );
}

function PinField({ label, name }: { label: string; name: string }) {
  const { min, max } = ROXI_MEMORY_RULES.pin;
  return (
    <label>
      <span>{label}</span>
      {/* Not autoComplete="current-password": the browser would offer to keep it, and it is the browser's owner this hides things from. */}
      <input className="mm-pin" name={name} type="password" inputMode="numeric" pattern={`[0-9]{${min},${max}}`} minLength={min} maxLength={max} autoComplete="off" required />
    </label>
  );
}

export function PrivateThings({
  t,
  lock,
  count,
  items,
  date,
  time,
  justSignedIn,
}: {
  t: Translator;
  lock: MemoryLock;
  count: number;
  items: ItemView[];
  date: (value: Date) => string;
  time: (value: Date) => string;
  justSignedIn: boolean;
}) {
  const { min, max } = ROXI_MEMORY_RULES.pin;
  const howMany = count === 0 ? t('roxi.memory.private_empty') : count === 1 ? t('roxi.memory.private_one') : t('roxi.memory.private_many', { n: count });
  const newPin = (
    <form action={setPinAction} className="rx-form mm-pins">
      <PinField label={t('roxi.memory.pin_new', { min, max })} name="pin" />
      <PinField label={t('roxi.memory.pin_again')} name="again" />
      <button type="submit" className="rx-line">{t('roxi.memory.pin_set')}</button>
    </form>
  );
  const takeOff = (
    <form action={removePinAction}>
      <button type="submit" className="rx-line">{t('roxi.memory.pin_remove')}</button>
    </form>
  );
  return (
    <section className={`rx-section mm-private${lock.open ? '' : ' is-shut'}`} id="privado">
      <h2>{t('roxi.memory.private')}</h2>
      <p className="rx-small">{t('roxi.memory.private_lead')}</p>
      {lock.open ? (
        <>
          {items.length === 0 ? <p className="rx-small">{howMany}</p> : null}
          <ul className="mm-list">
            {items.map((item) => (
              <Kept key={item.id} t={t} item={item} date={date} />
            ))}
          </ul>
          <form action={addItemAction} className="rx-form mm-add">
            <input type="hidden" name="kind" value="fact" />
            <input type="hidden" name="private" value="yes" />
            <label>
              <span>{t('roxi.memory.private_add')}</span>
              <input name="title" required maxLength={160} placeholder={t('roxi.memory.private_hint')} />
            </label>
            <TopicChoice t={t} value="health" />
            <button type="submit" className="rx-line">{t('roxi.memory.add')}</button>
          </form>
          {lock.hasPin ? (
            <div className="mm-lock">
              <PrivateClock until={lock.openUntil!.getTime()} />
              <p>{t('roxi.memory.private_open_until', { time: time(lock.openUntil!) })}</p>
              <form action="/api/roxi/memory/close" method="post">
                <button type="submit" className="rx-line">{t('roxi.memory.private_close')}</button>
              </form>
              <details>
                <summary>{t('roxi.memory.pin_change')}</summary>
                {newPin}
                {takeOff}
              </details>
            </div>
          ) : (
            <details className="mm-lock">
              <summary>{t('roxi.memory.pin_offer')}</summary>
              <p className="rx-small">{t('roxi.memory.pin_offer_lead')}</p>
              {newPin}
            </details>
          )}
        </>
      ) : (
        <>
          <p className="mm-shut">{howMany}</p>
          <form action={openPrivateAction} className="rx-form mm-pins">
            <PinField label={t('roxi.memory.pin_enter')} name="pin" />
            <button type="submit" className="rx-cta">{t('roxi.memory.pin_open')}</button>
          </form>
          <details className="mm-lock">
            <summary>{t('roxi.memory.pin_forgot')}</summary>
            <p className="rx-small">{justSignedIn ? t('roxi.memory.pin_forgot_now') : t('roxi.memory.pin_forgot_lead', { minutes: ROXI_MEMORY_RULES.forgotPinMinutes })}</p>
            {justSignedIn ? takeOff : null}
          </details>
        </>
      )}
    </section>
  );
}
