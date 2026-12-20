import {
  getOriginalIntegrationAction,
  type OriginalIntegrationKey
} from '../../shared/integrations'

/**
 * Upstream API gateways for the original live features.
 *
 * Intentionally commented out. Uncommenting a line is not enough to make a
 * provider work: each provider also needs an official, authorised transport
 * adapter, credential/OTP handling, error mapping and its own safety review.
 * There is no browser automation, HTTP client, WebSocket client, payment SDK,
 * proxy dialler or vault implementation in this gateway module.
 *
 * The active endpoint map below is empty, so every invoke path ends in the
 * explicit, deterministic `OriginalIntegrationUnavailableError`.
 */

// export const ORIGINAL_INTEGRATION_ENDPOINTS = {
//   activationServer: 'https://<original-activation-host>/api/licence/validate',
//   irctcPortal: 'https://www.irctc.co.in/nget/train-search',
//   irctcLoginAdapter: 'https://<official-irctc-login-adapter>/...',
//   phoneBridge: 'ws://127.0.0.1:9543/bridge',
//   browserDebug: 'http://127.0.0.1:9222/json/version',
//   paymentGateway: 'https://<payment-gateway>/...',
//   freechargeGateway: 'https://<freecharge-gateway>/...',
//   proxyProvider: 'https://proxy-india.com/',
//   remoteNewsFeed: 'https://<original-community-host>/api/news',
//   updateFeed: 'https://<original-update-host>/latest.yml',
//   recordingUpload: 'https://<original-recording-host>/upload'
// } as const

/** Active upstream map: deliberately empty until a gateway is reviewed and wired. */
export const ORIGINAL_INTEGRATION_ENDPOINTS: Readonly<Record<string, string>> = {}

export const ORIGINAL_INTEGRATION_GATEWAY_STATUS = 'commented-out' as const

export class OriginalIntegrationUnavailableError extends Error {
  readonly code = 'ORIGINAL_INTEGRATION_DISABLED'
  readonly actionKey: OriginalIntegrationKey
  readonly actionLabel: string
  readonly groupTitle: string

  constructor(actionKey: OriginalIntegrationKey, actionLabel: string, groupTitle: string) {
    super(
      `Live “${actionLabel}” is unavailable: the upstream gateway for “${groupTitle}” is commented out in this offline rewrite. No browser, account, payment, proxy, network or file operation was attempted.`
    )
    this.name = 'OriginalIntegrationUnavailableError'
    this.actionKey = actionKey
    this.actionLabel = actionLabel
    this.groupTitle = groupTitle
  }
}

/**
 * The single wired entry point for every live original action. This function is
 * intentionally a rejecting stub: there is no hidden fetch, child process,
 * shell call or storage mutation behind it.
 */
export async function invokeOriginalIntegration(key: string): Promise<never> {
  const found = getOriginalIntegrationAction(key)
  if (!found) throw new Error('Unknown original-integration action.')
  const actionKey = found.action.id as OriginalIntegrationKey
  // A future provider adapter must be implemented here deliberately. Until
  // then every known action ends at this explicit disabled error.
  throw new OriginalIntegrationUnavailableError(actionKey, found.action.label, found.group.title)
}
