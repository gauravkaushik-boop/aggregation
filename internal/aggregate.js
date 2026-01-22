import axios from "axios";
import express from "express";

const router = express.Router();

function logResponseSize(label, data) {
  const sizeBytes = Buffer.byteLength(JSON.stringify(data));
  console.log(`[${label} RESPONSE SIZE]`, {
    bytes: sizeBytes,
    mb: mb(sizeBytes)
  });
}


function mb(bytes) {
  return (bytes / 1024 / 1024).toFixed(2);
}

function logHeap(prefix) {
  const mem = process.memoryUsage();
  console.log(prefix, {
    rssMB: mb(mem.rss),
    heapTotalMB: mb(mem.heapTotal),
    heapUsedMB: mb(mem.heapUsed),
    externalMB: mb(mem.external)
  });
}

export async function aggregateAAData(req, res) {
  try {
    const statementCount = Number(req.query.statementCount || 10000);
    const analyticsMonths = Number(req.query.analyticsMonths || 12);
    const documentSizeMb = Number(req.query.documentSizeMb || 50);

    console.log("\n================ NEW REQUEST ================");
    console.log("Params:", { statementCount, analyticsMonths, documentSizeMb });

    logHeap("[BEFORE ANYTHING]");
    const start = Date.now();

    // ---- STATEMENT ----
    const statement = await axios.get(
      `http://localhost:3000/internal/statement?count=${statementCount}`
    );

    logResponseSize("STATEMENT", statement.data);
    logHeap("[AFTER STATEMENT]");

    // ---- ANALYTICS ----
    const analytics = await axios.get(
      `http://localhost:3000/internal/analytics?months=${analyticsMonths}`
    );

    logResponseSize("ANALYTICS", analytics.data);
    logHeap("[AFTER ANALYTICS]");

    // ---- DOCUMENT ----
    const document = await axios.get(
      `http://localhost:3000/internal/document?sizeMb=${documentSizeMb}`
    );

    logResponseSize("DOCUMENT", document.data);
    logHeap("[AFTER DOCUMENT]");

    // ---- AGGREGATE ----
    const aggregated = {
      fetchedAt: new Date().toISOString(),
      statement: statement.data,
      analytics: analytics.data,
      document: document.data
    };

    const estimatedSizeBytes =
      Buffer.byteLength(JSON.stringify(aggregated));

    console.log("[ESTIMATED AGGREGATED RESPONSE SIZE]", {
      bytes: estimatedSizeBytes,
      mb: mb(estimatedSizeBytes)
    });

    logHeap("[BEFORE res.json()]");

    res.json(aggregated);

    logHeap("[AFTER res.json()]");

    console.log("[REQUEST COMPLETED]", {
      durationMs: Date.now() - start
    });

  } catch (err) {
    console.error("Aggregation failed:", err.message);
    logHeap("[ERROR STATE]");
    res.status(500).json({ error: "Aggregation failed" });
  }
}

