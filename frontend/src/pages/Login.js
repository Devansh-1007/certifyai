import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import { errorMessage } from "../api/errors";
import Alert from "../components/Alert";
import AuthPage from "../components/AuthPage";
import GoogleButton from "../components/GoogleButton";
import { Button, Field } from "../components/ui";
import { useAuth } from "../context/AuthContext";

/** Email + password. The organisation comes from the account, not a form field. */
const Login = () => {
  const [form, setForm] = useState({ EMAIL: "", PASSWORD: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Set by the API client when a request was rejected and the session cleared.
  const [notice, setNotice] = useState(() => {
    const r = sessionStorage.getItem("cg_signout_reason");
    if (r) sessionStorage.removeItem("cg_signout_reason");
    return r;
  });
  const { login } = useAuth();
  const navigate = useNavigate();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { data } = await api.post("/auth/login", form);
      login(data);
      navigate("/dashboard");
    } catch (err) {
      setError(errorMessage(err, "Sign-in failed."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthPage title="Sign in" intro="Welcome back.">
      {notice && <Alert kind="warning" onClose={() => setNotice(null)}>{notice}</Alert>}
      {error && <Alert kind="error" onClose={() => setError(null)}>{error}</Alert>}

      <GoogleButton
        text="signin_with"
        onSuccess={(data) => { login(data); navigate("/dashboard"); }}
        onError={(err) => setError(errorMessage(err, "Google sign-in failed."))}
      />

      <form onSubmit={submit} className="space-y-4">
        <Field required type="email" autoComplete="email" label="Email" value={form.EMAIL} onChange={set("EMAIL")} />
        <Field required type="password" autoComplete="current-password" label="Password" value={form.PASSWORD} onChange={set("PASSWORD")} />
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-mute">
        New here?{" "}
        <Link to="/signup" className="font-semibold text-brand underline underline-offset-4">Create an organisation</Link>
      </p>
    </AuthPage>
  );
};

export default Login;
