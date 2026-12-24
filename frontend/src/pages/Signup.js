import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { errorMessage } from '../api/errors'
import Alert from '../components/Alert'
import AuthPage from '../components/AuthPage'
import GoogleButton from '../components/GoogleButton'
import { LegalLink } from '../components/LegalPage'
import { Button, Field } from '../components/ui'
import { useAuth } from '../context/AuthContext'

/** Self-serve tenant creation: organisation + its first owner, in one step. */
const Signup = () => {
  const [form, setForm] = useState({
    ORG_NAME: '',
    FULL_NAME: '',
    EMAIL: '',
    PASSWORD: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const { login } = useAuth()
  const navigate = useNavigate()
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    if (form.PASSWORD.length < 8)
      return setError('Password must be at least 8 characters.')
    setBusy(true)
    try {
      const { data } = await api.post('/auth/signup', form)
      login(data)
      navigate('/dashboard')
    } catch (err) {
      setError(errorMessage(err, 'Could not create your account.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthPage
      title="Start issuing certificates"
      intro="Create your organisation. You'll be its owner and can add your team afterwards."
    >
      {error && (
        <Alert kind="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Google users skip the password entirely; the org name below is used if
          their domain doesn't already belong to an organisation. */}
      <GoogleButton
        text="signup_with"
        orgName={form.ORG_NAME}
        onSuccess={(data) => {
          login(data)
          navigate('/dashboard')
        }}
        onError={(err) => setError(errorMessage(err, 'Google sign-up failed.'))}
      />

      <form onSubmit={submit} className="space-y-4">
        <Field
          required
          label="Organisation"
          autoComplete="organization"
          value={form.ORG_NAME}
          onChange={set('ORG_NAME')}
        />
        <Field
          label="Your name"
          autoComplete="name"
          value={form.FULL_NAME}
          onChange={set('FULL_NAME')}
        />
        <Field
          required
          type="email"
          label="Work email"
          autoComplete="email"
          hint="Colleagues who sign up with the same work domain join this organisation automatically."
          value={form.EMAIL}
          onChange={set('EMAIL')}
        />
        <Field
          required
          type="password"
          minLength={8}
          label="Password"
          autoComplete="new-password"
          hint="At least 8 characters."
          value={form.PASSWORD}
          onChange={set('PASSWORD')}
        />
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? 'Creating your workspace…' : 'Create organisation'}
        </Button>
      </form>

      <p className="mt-5 text-sm text-mute">
        By signing up, with Google or email, you agree to the{' '}
        <LegalLink to="/terms">Terms</LegalLink> and{' '}
        <LegalLink to="/privacy">Privacy Policy</LegalLink>.
      </p>

      <p className="mt-6 text-mute">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-brand underline underline-offset-4"
        >
          Sign in
        </Link>
      </p>
    </AuthPage>
  )
}

export default Signup
