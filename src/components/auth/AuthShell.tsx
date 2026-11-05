import type { ReactNode } from 'react';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';

interface AuthShellProps {
  eyebrow: string;
  title: string;
  lead: string;
  children: ReactNode;
  extra?: ReactNode;
}


export function AuthShell({ eyebrow, title, lead, children, extra }: AuthShellProps) {
  return (
    <div className="page auth-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: title }]} />
        <div className="auth-layout">
          <div className="auth-intro">
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="page-title">{title}</h1>
            <p className="page-lead">{lead}</p>
            {extra}
          </div>
          <div className="auth-card card">{children}</div>
        </div>
      </div>
    </div>
  );
}
