import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, KeyRound, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import logo from '../assets/logo.jpeg';
import { BRAND } from '../constants/branding';
import { Button, Field, Input } from '../components/ui';

const errorMessageFor = (error) => {
  const status = error.response?.status;
  const message = error.response?.data?.error;
  if (status === 423) return message || 'This account is locked. Try again later.';
  if (status === 429) return message || 'Too many attempts. Please wait before trying again.';
  if (!error.response) return 'Cannot reach the server. Check your connection and try again.';
  return message || 'The email or password is incorrect.';
};

const AdminLogin = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setAuth } = useAuth();

  const [form, setForm] = useState({
    email: searchParams.get('email') || '',
    password: '',
    setup_token: searchParams.get('setup_token') || '',
  });
  const [useToken, setUseToken] = useState(Boolean(searchParams.get('setup_token')));
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const errorRef = useRef(null);

  const handleChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
    if (error) setError('');
  };

  const performLogin = async (payload) => {
    const response = await api.post('/auth/admin/login', payload);
    const { token, user } = response.data;
    setAuth(user, token);
    navigate('/patron/dashboard', { replace: true });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    const payload = { email: form.email.trim() };
    if (useToken) payload.setup_token = form.setup_token.trim();
    else payload.password = form.password;

    try {
      await performLogin(payload);
    } catch (err) {
      setError(errorMessageFor(err));
      setLoading(false);
    }
  };

  // Welcome-email links carry ?email=…&setup_token=… and sign in directly.
  useEffect(() => {
    const setupToken = searchParams.get('setup_token');
    const email = searchParams.get('email');
    if (!setupToken || !email) return undefined;

    // Take the token out of the address bar and history straight away, so it
    // is not left in browser history, bookmarks or screenshots.
    window.history.replaceState(null, '', window.location.pathname);

    let cancelled = false;
    setLoading(true);
    performLogin({ email, setup_token: setupToken }).catch((err) => {
      if (cancelled) return;
      setError(err.response?.data?.error || 'This sign-in link has expired or is invalid.');
      setLoading(false);
    });
    return () => { cancelled = true; };
    // Runs once for the link the page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-wash">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex h-16 max-w-page items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3 rounded-doc">
            <img src={logo} alt="" width="36" height="36" className="size-9 rounded-full object-cover" />
            <span className="font-display text-title font-semibold text-ink">{BRAND.shortName}</span>
          </Link>
          <Link to="/" className="text-caption font-semibold text-primary hover:underline underline-offset-4">
            Back to the public site
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:py-16">
        <div className="w-full max-w-md">
          <div className="rounded-panel border border-line bg-paper">
            <div className="p-6 sm:p-10">
              <div className="flex size-12 items-center justify-center rounded-panel bg-tint text-primary">
                <Lock className="size-6" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h1 className="mt-5 font-display text-heading font-semibold sm:text-headline text-ink">Administrator sign in</h1>
              <p className="mt-2 text-body text-muted">
                Manage the register, review degrees and publish site content.
              </p>

              {error && (
                <div
                  ref={errorRef}
                  tabIndex={-1}
                  role="alert"
                  className="mt-6 flex gap-3 rounded-doc border border-danger/30 bg-danger-soft p-4 text-caption text-danger focus:outline-none"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-8 space-y-6">
                <Field label="Email address" required>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" strokeWidth={1.75} aria-hidden="true" />
                    <Input
                      name="email"
                      type="email"
                      autoComplete="username"
                      required
                      value={form.email}
                      onChange={handleChange}
                      className="pl-11"
                    />
                  </div>
                </Field>

                {useToken ? (
                  <Field label="Setup token" hint="The one-time token from your welcome email." required>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" strokeWidth={1.75} aria-hidden="true" />
                      <Input
                        name="setup_token"
                        autoComplete="one-time-code"
                        spellCheck={false}
                        required
                        value={form.setup_token}
                        onChange={handleChange}
                        className="pl-11"
                      />
                    </div>
                  </Field>
                ) : (
                  <Field label="Password" required>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" strokeWidth={1.75} aria-hidden="true" />
                      <Input
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={form.password}
                        onChange={handleChange}
                        className="pr-12 pl-11"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-doc text-muted hover:bg-tint hover:text-ink"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                      >
                        {showPassword
                          ? <EyeOff className="size-5" strokeWidth={1.75} aria-hidden="true" />
                          : <Eye className="size-5" strokeWidth={1.75} aria-hidden="true" />}
                      </button>
                    </div>
                  </Field>
                )}

                <Button type="submit" size="lg" loading={loading} className="w-full">
                  {loading ? 'Signing in' : 'Sign in'}
                </Button>

                <button
                  type="button"
                  onClick={() => { setUseToken((v) => !v); setError(''); }}
                  className="text-caption font-semibold text-primary hover:underline underline-offset-4"
                >
                  {useToken ? 'Sign in with your password instead' : 'First time? Use your setup token'}
                </button>
              </form>
            </div>
          </div>

          <p className="mt-6 text-center text-caption text-muted">
            Restricted to authorised {BRAND.shortName} administrators. Sign-in attempts are recorded.
          </p>
        </div>
      </main>
    </div>
  );
};

export default AdminLogin;
