import type { ReactNode } from 'react';
import WorkplaceShell from '@/components/WorkplaceShell';

export default function WorkplaceLayout({ children }: { children: ReactNode }) {
  return <WorkplaceShell>{children}</WorkplaceShell>;
}
