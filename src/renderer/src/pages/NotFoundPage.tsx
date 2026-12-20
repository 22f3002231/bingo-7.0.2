import { useNavigate } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { PageHeader } from '@renderer/components/PageHeader'
import { Button } from '@renderer/components/ui/Button'
import { EmptyState } from '@renderer/components/ui/EmptyState'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

export function NotFoundPage(): React.JSX.Element {
  usePageTitle('Bingo · Page not found')
  const navigate = useNavigate()
  return (
    <div className="page">
      <PageHeader icon={Compass} title="Page not found" />
      <div className="centered-state">
        <EmptyState
          icon={Compass}
          title="That screen does not exist"
          description="The workspace may have moved on, or this link was mistyped. Every real screen is reachable from the toolbar and brand menu."
          action={<Button onClick={() => navigate('/tickets')}>Back to saved tickets</Button>}
        />
      </div>
    </div>
  )
}
