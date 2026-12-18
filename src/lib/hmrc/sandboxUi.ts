import { env } from '@/lib/env'

/**
 * Sandbox/dev-only HMRC UI (test agent/client, sandbox invitations, add sandbox businesses,
 * Test fraud headers / Obligations feedback - Test Fraud Prevention Headers API is not on production Hub).
 * Shown in local/dev; hidden when NEXT_PUBLIC_APP_ENV=production so live users never see test tools.
 * Backend still rejects sandbox APIs when HMRC_BASE_URL is not test-api.
 */
export function isHmrcSandboxUiEnabled(): boolean {
  return env.appEnv !== 'production'
}
