/**
 * What the app may count (docs/APP-HEALTH.md). A name that is not here is
 * refused, so a new count is a decision made in code review, never something
 * a phone can start sending on its own.
 */
export const APP_COUNTS = [
  'open',
  'hub.open',
  'tool.open',
  'sell.start',
  'sell.done',
  'company.ask',
  'company.asked',
  'company.join',
  'company.joined',
  'body.done',
  'alerts.on',
  'share.in',
  'bring.sent',
  'sign_in',
  'report.sent',
  'deal.done',
  'present.made',
  'film.start',
  'film.sent',
  'sunrise.up',
  'sunrise.shared',
] as const;
export type AppCount = (typeof APP_COUNTS)[number];

export const APP_HEALTH_RULES = {
  /** Events in one message from a phone, and how much each may weigh. */
  maxPerMessage: 40,
  maxEach: 50,
  messageMaxLength: 300,
  placeMaxLength: 400,
  versionMaxLength: 60,
  /** How long counts and failures are kept. */
  keepDays: 60,
  /** What the panel shows. */
  showDays: 14,
  showFailures: 40,
} as const;
