import { useState } from "react";

export default function App() {
  const [statementCount, setStatementCount] = useState(10000);
  const [analyticsMonths, setAnalyticsMonths] = useState(12);
  const [documentSizeMb, setDocumentSizeMb] = useState(50);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [response, setResponse] = useState(null);

  const fetchAggregated = async () => {
    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      const res = await fetch(
        `/aa/aggregated-response`
      );

      const json = await res.json();
      setResponse(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>AA Aggregation – Final Implementation</h1>

      <div style={styles.card}>
        <div style={styles.grid}>
        </div>

        <button
          style={{ ...styles.button, background: "#166534" }}
          onClick={fetchAggregated}
        >
          Fetch Aggregated Data
        </button>
      </div>

      {loading && <p style={styles.info}>Loading…</p>}
      {error && <pre style={styles.error}>{error}</pre>}

      {response && (
        <>
          <div style={styles.card}>
            <h3>Aggregated JSON</h3>
            <pre style={styles.json}>
              {JSON.stringify(response, null, 2)}
            </pre>
          </div>

          <div style={styles.card}>
            <h3>PDF Preview (Streamed)</h3>
            <iframe
              title="PDF Preview"
              src={`http://localhost:3000${response.document.downloadUrl}`}
              style={styles.iframe}
            />

          </div>
        </>
      )}
    </div>
  );
}

const styles = {
  container: {
    padding: 24,
    background: "#0f172a",
    minHeight: "100vh",
    color: "#e5e7eb",
    fontFamily: "system-ui",
  },
  title: { marginBottom: 20 },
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
  info: { color: "#93c5fd" },
  error: {
    background: "#450a0a",
    color: "#fecaca",
    padding: 12,
    borderRadius: 6,
  },
  json: {
    maxHeight: 300,
    overflow: "auto",
    fontSize: 12,
    background: "#020617",
    padding: 12,
    borderRadius: 6,
  },
  iframe: {
    width: "100%",
    height: 600,
    border: "1px solid #334155",
  },
};
