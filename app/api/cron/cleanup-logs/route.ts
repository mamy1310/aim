import { NextResponse } from 'next/server';

import { assertCronRequest } from '@/lib/cron';
import { purgeExpiredData } from '@/lib/retention';

export async function POST(request: Request) {
  const denied = assertCronRequest(request);
  if (denied) return denied;

  return NextResponse.json(await purgeExpiredData());
}

export const GET = POST;
