/**
 * The full Yavaya schema, grouped by domain boundary.
 *
 * Domains own their tables. Cross-domain reads go through a domain's public
 * service module, not by importing another domain's table into feature code.
 */
export * from './enums';
export * from './geography';
export * from './identity';
export * from './access';
export * from './audit';
export * from './tokens';
export * from './reputation';
export * from './moderation';
export * from './notifications';
export * from './payments';
export * from './platform';
export * from './media';
export * from './mercadito';
export * from './community';
export * from './sanctuary';
export * from './services';
export * from './animals';
export * from './work';
export * from './safe-space';
export * from './ops';
export * from './go';
export * from './referrals';
export * from './stats';
export * from './roxi';
export * from './whatsapp';
export * from './boards';
export * from './play';
export * from './mirador';
export * from './aid';
export * from './near';
export * from './today';
export * from './together';
export * from './company';
export * from './sunrise';
export * from './film-studio';
export * from './studio-3d';
export * from './push';
export * from './connect';
export * from './shield';
export * from './turns';
export * from './business-plans';
export * from './trade';
