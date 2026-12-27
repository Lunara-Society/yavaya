/** "Roxi te hace la imagen" (docs/roxi/POSTER.md): how much of each thing goes on a picture that is read in two seconds, while somebody walks past or moves their thumb. */
export const POSTER = { title: 60, line: 160, price: 20, foot: 90, row: 60, rows: 10, /** The longest side of their photo, once it is ours to draw. */ photo: 1800 } as const;

export const POSTER_KINDS = ['sell', 'menu', 'service', 'notice', 'event'] as const;
export type PosterKind = (typeof POSTER_KINDS)[number];
export const isPosterKind = (value: unknown): value is PosterKind => (POSTER_KINDS as readonly unknown[]).includes(value);

/** What a picture is for decides its shape: a WhatsApp status, something published, or a sheet of letter paper. In dots. */
export const POSTER_SHAPES = { status: [1080, 1920], post: [1080, 1350], page: [1700, 2200] } as const satisfies Record<string, readonly [number, number]>;
export type PosterShape = keyof typeof POSTER_SHAPES;

/** The coin of the examples, for whoever has not said where they live and whose telephone does not say it either. */
export const POSTER_COIN = 'NIO';
