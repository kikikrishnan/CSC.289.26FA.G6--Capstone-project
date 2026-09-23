import { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [mode, setMode] = useState("login");
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("slicesync_token");
    if (!token) return;
    fetch("/api/me", { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error("Session expired.");
        return response.json();
      })
      .then((data) => setUser(data.user))
      .catch(() => localStorage.removeItem("slicesync_token"));
  }, []);

  const submitAuth = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Authentication failed.");
      }
      const data = await response.json();
      if (mode === "login") {
        localStorage.setItem("slicesync_token", data.token);
        setUser(data.user);
      } else {
        setMode("login");
        setForm({ name: "", email: form.email, password: "" });
        setError("Account created. You can now log in.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    await fetch("/api/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${localStorage.getItem("slicesync_token")}` },
    });
    localStorage.removeItem("slicesync_token");
    setUser(null);
  };

  const updateForm = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  return (
    <main className="app">
      <section className="auth-card">
        <h1>SliceSync</h1>
        {user ? (
          <>
            <h2>Welcome, {user.name}!</h2>
            <p>You are logged in as {user.email}.</p>
            <button type="button" onClick={logout}>Log out</button>
          </>
        ) : (
          <>
            <h2>{mode === "login" ? "Log in" : "Create an account"}</h2>
            <form onSubmit={submitAuth}>
              {mode === "register" && (
                <label>Name<input name="name" value={form.name} onChange={updateForm} required /></label>
              )}
              <label>Email<input name="email" type="email" value={form.email} onChange={updateForm} required /></label>
              <label>Password<input name="password" type="password" value={form.password} onChange={updateForm} minLength="8" required /></label>
              <button type="submit" disabled={loading}>
                {loading ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}
              </button>
            </form>
            <button className="link-button" type="button" onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}>
              {mode === "login" ? "Create an account" : "Already have an account? Log in"}
            </button>
          </>
        )}
      </section>
      {error && <p className="error">{error}</p>}
    </main>
  );
}

export default App;
