import { useEffect, useState } from "react";
import { pizzaImages } from "./pizzaMenu";
import "./App.css";

function App() {
  const [mode, setMode] = useState("login");
  const [page, setPage] = useState("auth");
  const [user, setUser] = useState(null);
  const [pizzas, setPizzas] = useState([]);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("slicesync_token");
    if (!token) return;

    fetch("/api/me", { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error("Session expired.");
        return response.json();
      })
      .then((data) => {
        setUser(data.user);
        setPage("customer");
      })
      .catch(() => localStorage.removeItem("slicesync_token"));
  }, []);

  useEffect(() => {
    if (page !== "customer") return;
    fetch("/api/pizzas")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load the pizza menu.");
        return response.json();
      })
      .then((data) => setPizzas(data.pizzas))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the pizza menu."));
  }, [page]);

  const checkHealth = async () => {
    setHealth(null);
    setError("");
    try {
      const response = await fetch("/api/health");
      if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
      setHealth(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Health check failed.");
    }
  };

  const submitAuth = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Authentication failed.");

      if (mode === "login") {
        localStorage.setItem("slicesync_token", data.token);
        setUser(data.user);
        setPage("customer");
      } else {
        setMode("login");
        setForm({ name: "", email: form.email, password: "" });
        setMessage("Account created. You can now log in.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    const token = localStorage.getItem("slicesync_token");
    await fetch("/api/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    localStorage.removeItem("slicesync_token");
    setUser(null);
    setPage("auth");
    setMode("login");
    setHealth(null);
  };

  const updateForm = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  if (page === "customer") {
    return (
      <main className="app">
        <header className="page-header">
          <div>
            <p className="eyebrow">SliceSync</p>
            <h1>Customer Menu</h1>
          </div>
          <button type="button" onClick={logout}>Log out</button>
        </header>
        <p className="welcome">Welcome, {user?.name}.</p>
        <section className="menu-grid" aria-label="Pizza menu">
          {pizzas.map((pizza) => (
            <article className="pizza-card" key={pizza.name}>
              <div className="pizza-image">
                {pizzaImages[pizza.name] && (
                  <img
                    src={pizzaImages[pizza.name] || ""}
                    alt={pizza.name}
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                )}
              </div>
              <div className="pizza-details">
                <h2>{pizza.name}</h2>
                <p>{pizza.description}</p>
                <strong>{pizza.price}</strong>
              </div>
            </article>
          ))}
        </section>
        <section className="health-panel">
          <h2>Backend connection</h2>
          <button type="button" onClick={checkHealth}>Check backend health</button>
          {health && <pre>{JSON.stringify(health, null, 2)}</pre>}
          {error && <p className="error">{error}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="app">
      <section className="auth-card">
        <h1>SliceSync</h1>
        <p className="subtitle">Pizza ordering made simple.</p>
        <h2>{mode === "login" ? "Log in" : "Create an account"}</h2>
        <form onSubmit={submitAuth}>
          {mode === "register" && (
            <label>
              Name
              <input name="name" value={form.name} onChange={updateForm} required />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" value={form.email} onChange={updateForm} required />
          </label>
          <label>
            Password
            <input name="password" type="password" value={form.password} onChange={updateForm} minLength="8" required />
          </label>
          <button type="submit" disabled={loading}>
            {loading ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>
        <button className="link-button" type="button" onClick={() => {
          setMode(mode === "login" ? "register" : "login");
          setError("");
          setMessage("");
        }}>
          {mode === "login" ? "Create an account" : "Already have an account? Log in"}
        </button>
        <div className="health-panel">
          <h2>Frontend is running</h2>
          <button type="button" onClick={checkHealth}>Check backend health</button>
          {health && <pre>{JSON.stringify(health, null, 2)}</pre>}
        </div>
      </section>
      {message && <p className="success">{message}</p>}
      {error && <p className="error">{error}</p>}
    </main>
  );
}

export default App;
