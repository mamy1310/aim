import type { ReactNode } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';

import { PlusIcon } from './icons';

export default function Disclosure({
  title,
  children,
  heading = 'h3',
  defaultExpanded = false,
  testId,
}: {
  title: ReactNode;
  children: ReactNode;
  heading?: 'h3' | 'h4';
  defaultExpanded?: boolean;
  testId?: string;
}) {
  return (
    <Accordion
      data-testid={testId}
      defaultExpanded={defaultExpanded}
      disableGutters
      square
      elevation={0}
      slots={{ heading }}
      sx={{
        bgcolor: 'transparent',
        borderBottom: '1px solid',
        borderColor: 'dividerSoft',
        '&:last-of-type': { borderBottom: 'none' },
        '&::before': { display: 'none' },
      }}
    >
      <AccordionSummary
        expandIcon={
          <Box sx={{ display: 'inline-flex', color: 'text.disabled', fontSize: '18px' }}>
            <PlusIcon />
          </Box>
        }
        sx={{
          px: 0.5,
          '& .MuiAccordionSummary-content': { my: '12px', mr: 2 },
          '& .MuiAccordionSummary-expandIconWrapper.Mui-expanded': {
            transform: 'rotate(45deg)',
            color: 'text.primary',
          },
        }}
      >
        {title}
      </AccordionSummary>
      <AccordionDetails sx={{ px: 0.5, pt: 0, pb: '18px' }}>{children}</AccordionDetails>
    </Accordion>
  );
}
