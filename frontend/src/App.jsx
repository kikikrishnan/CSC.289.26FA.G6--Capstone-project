import { useState } from "react";
import "./App.css";

function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const checkHealth = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/health");
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      const data = await response.json();
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setError(err instanceof Error ? err.message : "Health check failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app">
      <h1>SliceSync</h1>
      <p>Frontend is running.</p>
      <button type="button" onClick={checkHealth} disabled={loading}>
        {loading ? "Checking..." : "Check backend health"}
      </button>
      {health && <pre>{JSON.stringify(health, null, 2)}</pre>}
      {error && <p className="error">{error}</p>}
    </main>
  );
}

export default App;
