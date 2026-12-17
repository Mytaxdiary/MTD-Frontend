import { env } from '@/lib/env'

/**
 * Sandbox-only UI (create test agent/client, sandbox invitations, add sandbox businesses).
 * Shown in local/dev; hidden when NEXT_PUBLIC_APP_ENV=production so live users never see test tools.
 * Backend still rejects sandbox APIs when HMRC_BASE_URL is not test-api.
 */
export function isHmrcSandboxUiEnabled(): boolean {
  return env.appEnv !== 'production'
}
