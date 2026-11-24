import type { ReactNode } from 'react';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import Box from '@mui/material/Box';

import Brand from './Brand';
import { appBarSx, container } from './styles';

export default function TopBar({ nav, actions }: { nav?: ReactNode; actions: ReactNode }) {
  return (
    <AppBar position="sticky" elevation={0} sx={appBarSx}>
      <Toolbar disableGutters sx={container}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: { xs: 'wrap', md: 'nowrap' },
            width: '100%',
            minHeight: 60,
          }}
        >
          <Brand />
          {nav ? (
            <Box
              component="nav"
              sx={{
                order: { xs: 1, md: 0 },
                display: 'flex',
                gap: { xs: 2.5, md: 3.5 },
                width: { xs: '100%', md: 'auto' },
                pb: { xs: 1.5, md: 0 },
                overflowX: 'auto',
                scrollbarWidth: 'none',
              }}
            >
              {nav}
            </Box>
          ) : null}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minHeight: 60 }}>
            {actions}
          </Box>
        </Box>
      </Toolbar>
    </AppBar>
  );
}
