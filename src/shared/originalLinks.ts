/**
 * Original Bingo external-link allowlist.
 *
 * These are the real link targets recovered from the supplied Bingo 7.0.2
 * renderer bundles. The renderer never sends an arbitrary URL: it sends a key,
 * the main process resolves that key here, requires HTTPS, and only then calls
 * Electron's `shell.openExternal`. The destination opens in the user's system
 * browser; the renderer stays network-isolated (CSP `connect-src 'none'`, and
 * the main-process request guard still cancels non-local traffic).
 *
 * The APK download and SLOT IP beacons point at third-party destinations whose
 * current ownership and safety have not been verified here. The UI opens them
 * only after an explicit click and labels them as external.
 *
 * Provenance in the extracted renderer:
 * - `community-*.js`: Video Tutorials, WhatsApp Channel, Telegram Channel,
 *   Bingo Training Center.
 * - `toolbar-*.js`: Support (bingots.unaux.com), WhatsApp and training links.
 * - `news-*.js`: Bingo Training Center button.
 * - `tokens-*.js`: WhatsApp/Telegram live-token help and APK download.
 * - `BookedCard-*.js`, `pnr-*.js`: SLOT IP (proxy-india.com).
 */

export interface OriginalExternalLink {
  key: string
  label: string
  url: string
  source: string
  caution?: string
}

export const ORIGINAL_EXTERNAL_LINKS = [
  {
    key: 'videoTutorials',
    label: 'Video Tutorials',
    url: 'https://bingots.unaux.com',
    source: 'community-*.js',
    caution: 'External tutorial site; current ownership and content are not controlled by this rewrite.'
  },
  {
    key: 'whatsappChannel',
    label: 'WhatsApp Channel',
    url: 'https://whatsapp.com/channel/0029Vb7prg9DDmFaZCMQUS0z',
    source: 'community-*.js, toolbar-*.js, tokens-*.js',
    caution: 'External WhatsApp channel.'
  },
  {
    key: 'telegramChannel',
    label: 'Telegram Channel',
    url: 'https://t.me/Bingo_Original_Official',
    source: 'community-*.js, tokens-*.js',
    caution: 'External Telegram channel.'
  },
  {
    key: 'trainingCenter',
    label: 'Bingo Training Center',
    url: 'https://t.me/Bingotatkal',
    source: 'community-*.js, toolbar-*.js, news-*.js',
    caution: 'External Telegram destination.'
  },
  {
    key: 'support',
    label: 'Support',
    url: 'https://bingots.unaux.com',
    source: 'toolbar-*.js',
    caution: 'External support site; same destination as Video Tutorials.'
  },
  {
    key: 'liveTokenApk',
    label: 'Download APK',
    url: 'https://gofile.io/d/QNoMi5',
    source: 'tokens-*.js',
    caution: 'Third-party file-host download from the original token screen; not bundled, hosted or verified by this rewrite.'
  },
  {
    key: 'slotIp',
    label: 'SLOT IP',
    url: 'https://proxy-india.com/',
    source: 'BookedCard-*.js, pnr-*.js',
    caution: 'Third-party proxy site; this rewrite never routes traffic through it.'
  }
] as const satisfies readonly OriginalExternalLink[]

export type OriginalExternalLinkKey = (typeof ORIGINAL_EXTERNAL_LINKS)[number]['key']

export function getOriginalLink(key: string): OriginalExternalLink | undefined {
  return ORIGINAL_EXTERNAL_LINKS.find((link) => link.key === key)
}
