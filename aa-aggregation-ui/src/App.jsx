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
        `/aa/aggregated-response?statementCount=${statementCount}&analyticsMonths=${analyticsMonths}&documentSizeMb=${documentSizeMb}`
      );

      // 🔥 This is intentionally unsafe for large payloads
      const json = await res.json();
      setResponse(json);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>AA Aggregation Failure Reproduction</h1>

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

        <button style={styles.button} onClick={fetchAggregated}>
          Fetch Aggregated Response
        </button>
      </div>

      {loading && <p style={styles.info}>Loading… UI may freeze for large payloads</p>}

      {error && (
        <pre style={styles.error}>
          Error: {error}
        </pre>
      )}

      {response && (
        <>
          <div style={styles.card}>
            <h3>Summary</h3>
            <p>Transactions: {response.statement?.total}</p>
            <p>PDF Size: {response.document?.sizeMb} MB</p>
          </div>

          {/* PDF rendering (EXPECTED TO FAIL AT SCALE) */}
          <div style={styles.card}>
            <h3>PDF Preview</h3>
            <iframe
              title="PDF"
              style={styles.iframe}
              src={`data:application/pdf;base64,${response.document?.data}`}
            />
          </div>

          {/* Raw JSON viewer */}
          <div style={styles.card}>
            <h3>Raw JSON (May Freeze)</h3>
            <pre style={styles.json}>
              {JSON.stringify(response, null, 2)}
            </pre>
          </div>
        </>
      )}
    </div>
  );
}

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
    background: "#2563eb",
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
