import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  /** Buttons or links shown beside the title. */
  children?: ReactNode;
}

export function PageHeader({ title, children }: PageHeaderProps) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      {children}
    </header>
  );
}
