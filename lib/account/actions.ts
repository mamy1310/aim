'use server';

import { redirect } from 'next/navigation';

import { deleteAccount } from '@/lib/account/delete';
import { requireUser } from '@/lib/auth/guards';
import { destroySession } from '@/lib/auth/session';

export async function deleteAccountAction(): Promise<void> {
  const user = await requireUser();

  await deleteAccount(user.id);
  await destroySession();

  redirect('/');
}
