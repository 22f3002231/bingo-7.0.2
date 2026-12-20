import logo64 from '@assets/images/bingo-logo-64.png'
import logoLarge from '@assets/images/bingo-logo.png'
import { APP_TAGLINE } from '@shared/constants'
import { cx } from '@renderer/lib/cx'

interface BrandProps {
  size?: 'sm' | 'md' | 'lg'
  tagline?: boolean
  className?: string
}

export function Brand({ size = 'md', tagline = false, className }: BrandProps): React.JSX.Element {
  return (
    <div className={cx('brand', `brand-${size}`, className)}>
      <img src={size === 'lg' ? logoLarge : logo64} alt="Bingo logo" className="brand-logo" />
      <div className="brand-copy">
        <span className="brand-word">BINGO</span>
        {tagline ? <span className="brand-tagline">{APP_TAGLINE}</span> : null}
      </div>
    </div>
  )
}
