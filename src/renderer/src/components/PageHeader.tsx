import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface PageHeaderProps {
  icon: LucideIcon
  title: string
  subtitle?: string
  actions?: ReactNode
  children?: ReactNode
}

export function PageHeader({ icon: Icon, title, subtitle, actions, children }: PageHeaderProps): React.JSX.Element {
  return (
    <header className="page-header">
      <div className="page-heading">
        <span className="page-heading-icon">
          <Icon size={18} strokeWidth={2} aria-hidden="true" />
        </span>
        <div>
          <h1>{title}</h1>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </div>
      {children}
      {actions ? <div className="page-header-actions">{actions}</div> : null}
    </header>
  )
}
