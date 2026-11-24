'use client';

import { usePathname } from 'next/navigation';
import Link from '@mui/material/Link';

export default function NavLinks({ items }: { items: { label: string; href: string }[] }) {
  const pathname = usePathname();
  const current = items
    .filter(({ href }) => href.startsWith('/') && !href.includes('#'))
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <>
      {items.map((item) => (
        <Link
          key={item.href}
          data-testid={`nav-${item.href}`}
          href={item.href}
          underline="none"
          aria-current={item.href === current ? 'page' : undefined}
          sx={{
            fontSize: '14px',
            whiteSpace: 'nowrap',
            color: item.href === current ? 'text.primary' : 'text.secondary',
            '&:hover': { color: 'text.primary' },
          }}
        >
          {item.label}
        </Link>
      ))}
    </>
  );
}
