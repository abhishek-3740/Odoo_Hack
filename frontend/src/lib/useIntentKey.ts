import { useRef } from 'react'

import { newIdempotencyKey } from '@/api'

/**
 * One idempotency key per user intent.
 *
 * The contract these endpoints expect: the *same* key retried after an
 * ambiguous network failure replays the original result, and a *new* key is a
 * new intent. So the key has to be stable while a user works on one action and
 * regenerate when they start another.
 *
 * `scope` is whatever identifies "the same intent" — a dialog being open, the
 * revision being accepted. Changing it mints a fresh key during render, which
 * is deliberate: an effect would leave the first render holding a key that is
 * about to be replaced, and a `useMemo` keyed on a value it does not use is
 * both misleading and not something React guarantees.
 */
export function useIntentKey(scope: string | number | boolean): string {
  const held = useRef<{ scope: string | number | boolean; key: string } | null>(null)
  if (held.current === null || held.current.scope !== scope) {
    held.current = { scope, key: newIdempotencyKey() }
  }
  return held.current.key
}
