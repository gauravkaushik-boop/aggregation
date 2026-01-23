import { useState } from "react";

export default function App() {
  const [statementCount, setStatementCount] = useState(10000);
  const [analyticsMonths, setAnalyticsMonths] = useState(12);
  const [documentSizeMb, setDocumentSizeMb] = useState(50);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // unsafe response
  const [response, setResponse] = useState(null);

  // streamed response (string)
  const [streamOutput, setStreamOutput] = useState("");

  /* ---------------- UNSAFE ---------------- */

  const fetchAggregated = async () => {
    setLoading(true);
    setError(null);
    setResponse(null);
    setStreamOutput("");

    try {
      const res = await fetch(
        `/aa/aggregated-response?statementCount=${statementCount}&analyticsMonths=${analyticsMonths}&documentSizeMb=${documentSizeMb}`
      );

      // ❌ full buffering – freezes at scale
      const json = await res.json();
      setResponse(json);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  /* ---------------- STREAMING (SAFE) ---------------- */

  const fetchAggregatedStream = async () => {
    setLoading(true);
    setError(null);
    setResponse(null);
    setStreamOutput("");

    try {
      const res = await fetch(
        `/aa/aggregated-response-stream?statementCount=${statementCount}&documentSizeMb=${documentSizeMb}`
      );

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        setStreamOutput((prev) => prev + chunk);
      }
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>AA Aggregation – Unsafe vs Streaming</h1>

      <div style={styles.card}>
        <div style={styles.grid}>
          <label>
            Statement Count
            <input
              type="number"
              value={statementCount}
              onChange={(e) => setStatementCount(e.target.value)}
            />
          </label>

          <label>
            Analytics Months
            <input
              type="number"
              value={analyticsMonths}
              onChange={(e) => setAnalyticsMonths(e.target.value)}
            />
          </label>

          <label>
            Document Size (MB)
            <input
              type="number"
              value={documentSizeMb}
              onChange={(e) => setDocumentSizeMb(e.target.value)}
            />
          </label>
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          <button
            style={{ ...styles.button, background: "#7f1d1d" }}
            onClick={fetchAggregated}
          >
            Fetch (UNSAFE – res.json)
          </button>

          <button
            style={{ ...styles.button, background: "#166534" }}
            onClick={fetchAggregatedStream}
          >
            Fetch (STREAMING – SAFE)
          </button>
        </div>
      </div>

      {loading && (
        <p style={styles.info}>
          Loading… streaming keeps UI responsive ✅
        </p>
      )}

      {error && (
        <pre style={styles.error}>
          Error: {error}
        </pre>
      )}

      {/* ---------- UNSAFE RESPONSE ---------- */}
      {response && (
        <>
          <div style={styles.card}>
            <h3>Unsafe JSON Response (may freeze)</h3>
            <pre style={styles.json}>
              {JSON.stringify(response, null, 2)}
            </pre>
          </div>

          <div style={styles.card}>
            <h3>PDF Preview (unsafe)</h3>
            <iframe
              title="PDF"
              style={styles.iframe}
              src={`data:application/pdf;base64,${response.document?.data}`}
            />
          </div>
        </>
      )}

      {/* ---------- STREAMED RESPONSE ---------- */}
      {streamOutput && (
        <div style={styles.card}>
          <h3>Streamed JSON Output (SAFE)</h3>
          <pre style={styles.json}>
            {streamOutput}
          </pre>
        </div>
      )}
    </div>
  );
}

/* ---------------- styles ---------------- */

const styles = {
  container: {
    padding: 24,
    fontFamily: "system-ui, sans-serif",
    background: "#0f172a",
    minHeight: "100vh",
    color: "#e5e7eb",
  },
  title: {
    marginBottom: 20,
  },
  card: {
    background: "#020617",
    padding: 16,
    borderRadius: 8,
    marginBottom: 20,
    border: "1px solid #1e293b",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
    marginBottom: 12,
  },
  button: {
    padding: "10px 16px",
    color: "white",
    border: "none",
    borderRadius: 6,
    cursor: "pointer",
  },
  info: {
    color: "#93c5fd",
  },
  error: {
    background: "#450a0a",
    color: "#fecaca",
    padding: 12,
    borderRadius: 6,
  },
  json: {
    maxHeight: 400,
    overflow: "auto",
    fontSize: 12,
    background: "#020617",
    padding: 12,
    borderRadius: 6,
  },
  iframe: {
    width: "100%",
    height: 400,
    border: "1px solid #334155",
  },
};
