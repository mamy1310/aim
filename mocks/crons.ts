import { readdirSync } from 'node:fs';

import { CRON_SECRET, SITE_URL } from './config';
import { notFound, redirect, type Route } from './http';

export const JOBS = readdirSync('.github/workflows')
  .map((file) => /^cron-(.+)\.yml$/.exec(file)?.[1])
  .filter((name) => name !== undefined);

export type JobRun = { name: string; at: Date; status: number; result: string };

const runs: JobRun[] = [];

export const listRuns = (): readonly JobRun[] => runs;

export const cronRoutes: Route[] = [
  {
    method: 'POST',
    pattern: /^\/jobs\/([a-z-]+)$/,
    async handle({ params: [name] }) {
      if (!JOBS.includes(name)) return notFound();

      const response = await fetch(`${SITE_URL}/api/cron/${name}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${CRON_SECRET}` },
      });
      runs.push({ name, at: new Date(), status: response.status, result: await response.text() });
      return redirect('/');
    },
  },
];
