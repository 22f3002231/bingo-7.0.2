import { describe, expect, it } from 'vitest'
import {
  ORIGINAL_INTEGRATION_GROUPS,
  getOriginalIntegrationAction
} from '../../src/shared/integrations'
import {
  ORIGINAL_INTEGRATION_ENDPOINTS,
  ORIGINAL_INTEGRATION_GATEWAY_STATUS,
  OriginalIntegrationUnavailableError,
  invokeOriginalIntegration
} from '../../src/main/integrations/originalIntegrations'

describe('original live integration stubs', () => {
  it('catalogues ten groups and 114 unique actions while every upstream endpoint stays disabled', () => {
    expect(ORIGINAL_INTEGRATION_GROUPS.map((group) => group.id)).toEqual([
      'browser',
      'irctc',
      'rail',
      'pnrai',
      'payments',
      'network',
      'parallel',
      'platform',
      'vault',
      'bridge'
    ])
    const keys = ORIGINAL_INTEGRATION_GROUPS.flatMap((group) => group.actions.map((action) => action.id))
    expect(keys).toHaveLength(114)
    expect(new Set(keys).size).toBe(114)
    expect(keys.some((key) => key.startsWith('session.recording.'))).toBe(false)
    for (const key of keys) {
      const found = getOriginalIntegrationAction(key)
      expect(found?.action.id).toBe(key)
      expect(found?.group.title.length).toBeGreaterThan(3)
    }
    expect(getOriginalIntegrationAction('https://www.irctc.co.in')).toBeUndefined()
    expect(getOriginalIntegrationAction('not-an-action')).toBeUndefined()
    expect(ORIGINAL_INTEGRATION_ENDPOINTS).toEqual({})
    expect(ORIGINAL_INTEGRATION_GATEWAY_STATUS).toBe('commented-out')
  })

  it('rejects every known live action with the explicit disabled-gateway error and rejects unknown keys', async () => {
    for (const group of ORIGINAL_INTEGRATION_GROUPS) {
      for (const action of group.actions) {
        const error = await invokeOriginalIntegration(action.id).catch((caught: unknown) => caught)
        expect(error).toBeInstanceOf(OriginalIntegrationUnavailableError)
        expect(error).toMatchObject({
          code: 'ORIGINAL_INTEGRATION_DISABLED',
          actionKey: action.id,
          actionLabel: action.label
        })
        expect((error as Error).message).toContain('commented out')
        expect((error as Error).message).toContain('No browser, account, payment, proxy, network or file operation was attempted')
      }
    }
    await expect(invokeOriginalIntegration('https://example.com')).rejects.toThrow(/Unknown original-integration action/)
    await expect(invokeOriginalIntegration('browser.does-not-exist')).rejects.toThrow(/Unknown original-integration action/)
  })
})
