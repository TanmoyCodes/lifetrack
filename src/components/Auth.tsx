import { useState } from 'react'
import { describe, useLife, currentRepo, configured } from '../store'
import { Modal } from './ui'
export default function Auth({ close, remove = false }: { close: () => void; remove?: boolean }) {
  const { id, pending, online } = useLife()
  const [signup, register] = useState(false),
    [email, setEmail] = useState(''),
    [password, setPass] = useState(''),
    [error, warn] = useState(''),
    [busy, start] = useState(false)
  async function run(method: string) {
    start(true)
    warn('')
    const db = currentRepo()
    try {
      if (method === 'remove') {
        if (
          !confirm(
            'Permanently delete ' +
              (id ? 'your account and all cloud records' : 'all device-only data') +
              '? This cannot be undone.',
          )
        )
          return
        if (id) {
          const f = await import('../services/firebase')
          if (f.needsPassword() && !password) return warn('Enter your password.')
          await f.removeAccount(password)
        }
        const storage = await db.db
        if (id) {
          storage.close()
          indexedDB.deleteDatabase(storage.name)
        } else await db.clear()
        close()
        return
      }
      const f = await import('../services/firebase')
      if (method === 'reset') {
        if (!email) return warn('Enter your email first.')
        await f.reset(email)
        return warn('Check your inbox for a reset link.')
      }
      if (method === 'google') await f.google()
      else await f.login(email, password, signup)
      close()
    } catch (e) {
      console.error('[LifeTrack] Authentication action failed', { method, error: e })
      warn(describe(e))
    } finally {
      start(false)
    }
  }
  return (
    <Modal
      close={close}
      title={remove ? 'Delete personal data' : signup ? 'Create account' : 'Sign in'}
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          void run(remove ? 'remove' : 'login')
        }}
      >
        {remove ? (
          <p>
            Export a backup first.{' '}
            {id
              ? 'Reauthenticate with your password or leave blank for Google. All synced data will be deleted.'
              : 'This clears device-only records on this browser.'}
          </p>
        ) : (
          <>
            <p>
              Cloud records are kept separate. To transfer device logs, export JSON before signing
              in, then restore it under Settings.
            </p>
            <button
              type="button"
              className="secondary"
              disabled={busy || !configured}
              onClick={() => run('google')}
            >
              Continue with Google
            </button>
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value.trim())}
              />
            </label>
          </>
        )}
        {(!remove || id) && (
          <label>
            Password
            <input
              type="password"
              minLength={6}
              required={!remove}
              autoComplete={signup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPass(e.target.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button
          disabled={busy || !!pending || (!!id && !online)}
          className={remove ? 'danger' : 'primary'}
        >
          {remove ? 'Delete permanently' : signup ? 'Register' : 'Sign in'}
        </button>
        {!remove && (
          <div className="between">
            <button type="button" className="link" onClick={() => register(!signup)}>
              {signup ? 'Back to sign in' : 'Create account'}
            </button>
            <button type="button" className="link" onClick={() => run('reset')}>
              Reset password
            </button>
          </div>
        )}
      </form>
    </Modal>
  )
}
