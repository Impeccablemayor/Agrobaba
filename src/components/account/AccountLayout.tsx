import type { ReactNode } from 'react';
import { Breadcrumb } from '../Breadcrumb';
import { PageHeader } from '../ui/PageHeader';
import { AccountNav } from './AccountNav';

/**
 * The account workspace frame: the grouped account menu beside the page on desktop (≥1024px),
 * and on phones a breadcrumb back to My account (the menu lives on the account overview).
 */
export function AccountLayout({
  title,
  eyebrow,
  description,
  actions,
  crumbs,
  children,
  width = 'wide',
  hideHeader = false,
}: {
  title: string;
  /** Optional italic serif eyebrow above the title. Defaults to "My account". */
  eyebrow?: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Extra crumbs between "My account" and this page (e.g. All disputes). */
  crumbs?: { label: string; href?: string }[];
  children: ReactNode;
  /** 'narrow' keeps forms and settings at a comfortable reading width. */
  width?: 'wide' | 'narrow';
  /** For pages that render their own heading (e.g. the overview). */
  hideHeader?: boolean;
}) {
  const breadcrumb = (
    <Breadcrumb items={[
      { label: 'Home', href: '/' },
      ...(title === 'My account' ? [] : [{ label: 'My account', href: '/account' }]),
      ...(crumbs ?? []),
      { label: title },
    ]} />
  );
  return (
    <div className="section acct-page">
      <div className="container acct-shell">
        <aside className="acct-side">
          <AccountNav />
        </aside>
        <div className={`acct-main${width === 'narrow' ? ' is-narrow' : ''}`}>
          {hideHeader ? breadcrumb : (
            <PageHeader
              eyebrow={eyebrow ?? (title === 'My account' ? 'Your workspace' : 'My account')}
              title={title}
              description={description}
              actions={actions}
              breadcrumb={breadcrumb}
            />
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
