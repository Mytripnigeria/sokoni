import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

import { Button, Field, Notice } from '../components/ui'
import { api, messageOf } from '../lib/api'
import { useSession, type AdminProfile } from '../lib/session'

interface SignInResponse {
  accessToken: string
  admin: AdminProfile
}

/** Staff sign in with their email and password. */
export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const response = await api.post<SignInResponse>('/admin/auth/login', { email, password })
      signIn(response.accessToken, response.admin)
      navigate(from, { replace: true })
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">S</span>
          Sokoni admin
        </div>
        {error && <Notice>{error}</Notice>}
        <form className="stack" onSubmit={submit}>
          <h1 id="login-title">Sign in</h1>
          <Field label="Work email">
            <input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <Field label="Password">
            <input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Button variant="primary" type="submit" disabled={busy}>
            Sign in
          </Button>
        </form>
      </section>
    </main>
  )
}

/** Where a new staff member lands from their invite link. They choose a password and they are in. */
export function SetupPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { signIn } = useSession()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const setupToken = params.get('token') ?? ''

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (password !== confirm) {
      setError('The two passwords do not match')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const response = await api.post<SignInResponse>('/admin/auth/activate', { setupToken, password })
      signIn(response.accessToken, response.admin)
      navigate('/', { replace: true })
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="setup-title">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">S</span>
          Sokoni admin
        </div>
        <h1 id="setup-title">Set up your account</h1>
        <p className="muted">Choose a password for signing in to the Sokoni dashboard.</p>
        {!setupToken && <Notice>This link is missing its setup token. Ask a super admin to send a new invite.</Notice>}
        {error && <Notice>{error}</Notice>}
        <form className="stack" onSubmit={submit}>
          <Field label="New password" hint="At least 12 characters">
            <input type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field label="Confirm password">
            <input type="password" autoComplete="new-password" minLength={12} required value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          </Field>
          <Button variant="primary" type="submit" disabled={busy || !setupToken}>
            Finish setup
          </Button>
        </form>
      </section>
    </main>
  )
}
