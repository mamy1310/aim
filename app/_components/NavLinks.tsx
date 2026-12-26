'use client';

import { usePathname } from 'next/navigation';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';

// `dot` is the accessible label of the green dot shown at the top right of the link.
type NavItem = { label: string; href: string; dot?: string };

export default function NavLinks({ items }: { items: NavItem[] }) {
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
            position: 'relative',
            pr: item.dot ? '11px' : 0,
            fontSize: '14px',
            whiteSpace: 'nowrap',
            color: item.href === current ? 'text.primary' : 'text.secondary',
            '&:hover': { color: 'text.primary' },
          }}
        >
          {item.label}
          {item.dot ? (
            <Box
              component="span"
              role="img"
              aria-label={item.dot}
              data-testid="nav-dot"
              sx={{
                position: 'absolute',
                top: '1px',
                right: 0,
                width: 7,
                height: 7,
                borderRadius: '999px',
                bgcolor: 'success.main',
              }}
            />
          ) : null}
        </Link>
      ))}
    </>
  );
}
