import { describe, expect, it } from 'vitest'
import {
  ORIGINAL_EXTERNAL_LINKS,
  getOriginalLink
} from '../../src/shared/originalLinks'

describe('original external-link allowlist', () => {
  it('contains exactly the seven recovered targets, all unique HTTPS keys', () => {
    expect(ORIGINAL_EXTERNAL_LINKS.map((link) => link.key)).toEqual([
      'videoTutorials',
      'whatsappChannel',
      'telegramChannel',
      'trainingCenter',
      'support',
      'liveTokenApk',
      'slotIp'
    ])
    expect(new Set(ORIGINAL_EXTERNAL_LINKS.map((link) => link.key)).size).toBe(7)
    for (const link of ORIGINAL_EXTERNAL_LINKS) {
      expect(new URL(link.url).protocol).toBe('https:')
      expect(getOriginalLink(link.key)?.url).toBe(link.url)
    }
    expect(getOriginalLink('https://example.com')).toBeUndefined()
    expect(getOriginalLink('unknown')).toBeUndefined()
  })
})
