import 'server-only';
import type { z } from 'zod';
import type { ConnectScope } from '@/config/connect';
import type { Database } from '@/server/db/client';
import { siteUrl } from '@/server/seo';
import type { Caller } from './caller';

/** What every tool of the connector is made of (tools.ts, studio.ts). */
export type Context = { database: Database; caller: Caller };
export type Tool = {
  name: string;
  title: string;
  description: string;
  scope: ConnectScope;
  /** It does something that cannot be undone, so the assistant has to ask its person first. The rest only look. */
  spends?: true;
  /** It leaves something here, that can be handed in again and taken back. */
  writes?: true;
  input: z.ZodObject;
  run: (args: never, context: Context) => Promise<Record<string, unknown>>;
};

/** Said to the model, in place of an answer. */
export class ToolRefusal extends Error {
  /** `status`: what the plain API answers with. */
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export const define = <S extends z.ZodObject>(tool: Omit<Tool, 'input' | 'run'> & { input: S; run: (args: z.infer<S>, context: Context) => Promise<Record<string, unknown>> }): Tool => tool as unknown as Tool;

export const link = (path: string) => `${siteUrl()}${path}`;
