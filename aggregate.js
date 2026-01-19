import axios from "axios";

export async function aggregateAAData() {
  const [statement, analytics, document] = await Promise.all([
    axios.get("http://localhost:3000/internal/statement?txns=10000"),
    axios.get("http://localhost:3000/internal/analytics"),
    axios.get("http://localhost:3000/internal/document?size=10")
  ]);

    const size = Buffer.byteLength(JSON.stringify(document.data));
    console.log("Axios received size (MB) of document:", size / 1024 / 1024);

  return {
    statement: statement.data,
    analytics: analytics.data,
    document: document.data
  };
}
