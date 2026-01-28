const express = require("express");
const axios = require("axios");

const router = express.Router();

router.get("/aa/aggregated-response", async (req, res) => {
  const requestId = res.locals.requestId;

  try {
    const results = await Promise.allSettled([
      axios.get("http://localhost:3000/internal/statement", {
        headers: { "X-Request-ID": requestId },
      }),
      axios.get("http://localhost:3000/internal/analytics", {
        headers: { "X-Request-ID": requestId },
      }),
    ]);

    const statementResult = results[0];
    const analyticsResult = results[1];

    res.json({
      statement: statementResult.value.data,
      analytics: analyticsResult.value.data,
      document: {
        filename: "statement.pdf",
        sizeMB: 750,
        downloadUrl: `/internal/document?requestId=${requestId}&mb=750`,
        contentType: "application/pdf",
      },
    });
  } catch (err) {
    res.captureError(err);
    console.error(`[AGGREGATOR] RequestID: ${requestId} - Failed:`, err.message);
    res.status(500).json({ error: "Aggregation failed", detail: err.message, requestId });
  }
});

module.exports = router;
