import { CheckCheck, Dot, ExternalLink, Megaphone, UsersRound } from 'lucide-react'
import { NEWS_ITEMS } from '@shared/constants'
import { PageHeader } from '@renderer/components/PageHeader'
import { OriginalLinkButton } from '@renderer/components/OriginalLinkButton'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { Badge } from '@renderer/components/ui/Badge'
import { Button } from '@renderer/components/ui/Button'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { formatDate, pluralize } from '@renderer/lib/format'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

export function NewsPage(): React.JSX.Element {
  usePageTitle('Bingo · News & updates')
  const settings = useAppStore((state) => state.data!.settings)
  const readIds = new Set(settings.acknowledgedNewsIds)
  const unread = NEWS_ITEMS.filter((item) => !readIds.has(item.id)).length

  const markAllRead = async (): Promise<void> => {
    try {
      await window.bingo.settings.update({ acknowledgedNewsIds: NEWS_ITEMS.map((item) => item.id) })
      notify('All local updates marked as read.')
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  return (
    <div className="page news-page">
      <PageHeader
        icon={Megaphone}
        title="Latest News & Updates"
        actions={
          <>
            <Badge tone={unread > 0 ? 'purple' : 'gray'}>
              {unread > 0 ? `${pluralize(unread, 'unread update')}` : 'All caught up'}
            </Badge>
            <Button variant="secondary" size="sm" onClick={() => void markAllRead()} disabled={unread === 0}>
              <CheckCheck size={15} />
              Mark all read
            </Button>
            <IntegrationActionButton actionKey="platform.news.fetch">Remote news (disabled)</IntegrationActionButton>
          </>
        }
      />

      <div className="page-scroll">
        <div className="news-intro-card">
          <div className="news-intro-mark">
            <Megaphone size={25} aria-hidden="true" />
          </div>
          <div>
            <span className="eyebrow">Bingo rewrite journal</span>
            <h2>Original workspace, readable code.</h2>
            <p>
              These notes are bundled with the offline rewrite and describe its own behaviour. They are not vendor
              announcements or live service status. The original community buttons are linked separately below.
            </p>
          </div>
        </div>

        <section className="news-community-panel" aria-labelledby="original-community-heading">
          <div className="news-community-head">
            <span className="news-community-icon">
              <UsersRound size={20} aria-hidden="true" />
            </span>
            <div>
              <span className="eyebrow">Linked from the original app</span>
              <h2 id="original-community-heading">Training &amp; community</h2>
              <p>
                These are the real destinations recovered from the original renderer. Each button opens the site in your
                default browser; the app window itself stays offline and makes no request.
              </p>
            </div>
          </div>
          <div className="news-community-actions" role="group" aria-label="Original community links">
            <OriginalLinkButton linkKey="videoTutorials">Video Tutorials</OriginalLinkButton>
            <OriginalLinkButton linkKey="whatsappChannel">WhatsApp Channel</OriginalLinkButton>
            <OriginalLinkButton linkKey="telegramChannel">Telegram Channel</OriginalLinkButton>
            <OriginalLinkButton linkKey="trainingCenter">Bingo Training Center</OriginalLinkButton>
          </div>
          <p className="news-external-note">
            <ExternalLink size={12} aria-hidden="true" />
            External sites are not operated by this rewrite. Links for the token APK and SLOT IP also open only in your
            browser and are labelled on their original screens.
          </p>
        </section>

        <div className="news-list">
          {NEWS_ITEMS.map((item) => {
            const unreadItem = !readIds.has(item.id)
            return (
              <article key={item.id} className={`news-card${unreadItem ? ' is-unread' : ''}`}>
                <div className="news-card-meta">
                  <Badge tone={unreadItem ? 'purple' : 'gray'}>
                    {unreadItem ? <Dot size={18} aria-hidden="true" /> : null}
                    {item.tag}
                  </Badge>
                  <span>{formatDate(item.date, true)}</span>
                </div>
                <h2>{item.title}</h2>
                <p>{item.body}</p>
                {unreadItem ? <span className="news-unread-dot">Unread</span> : null}
              </article>
            )
          })}
        </div>

      </div>
    </div>
  )
}
