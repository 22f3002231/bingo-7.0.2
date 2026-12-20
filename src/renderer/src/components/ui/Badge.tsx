import type { HTMLAttributes } from 'react'
import { cx } from '@renderer/lib/cx'

type Tone = 'purple' | 'green' | 'red' | 'teal' | 'gray' | 'amber' | 'pink'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone
}

export function Badge({ tone = 'gray', className, ...props }: BadgeProps): React.JSX.Element {
  return <span className={cx('badge', `badge-${tone}`, className)} {...props} />
}
