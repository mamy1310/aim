import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import { container, serif } from './styles';

export default function StatusPage({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <Box component="main" sx={{ ...container, maxWidth: 640, py: { xs: 8, md: 12 } }}>
      <Typography component="h1" sx={{ ...serif, fontSize: '28px', fontWeight: 500, mb: 1.5 }}>
        {title}
      </Typography>
      <Typography sx={{ color: 'text.secondary', mb: 3 }}>{body}</Typography>
      {children}
    </Box>
  );
}
