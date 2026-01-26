const express = require("express");
const axios = require("axios");

const router = express.Router();

router.get("/aa/aggregated-response", async (req, res) => {
  try {
    // Fetch structured data in parallel
    const [statementRes, analyticsRes] = await Promise.all([
      axios.get("http://localhost:3000/internal/statement"),
      axios.get("http://localhost:3000/internal/analytics"),
    ]);

    // Send aggregated JSON response
    res.json({
      statement: statementRes.data,
      analytics: analyticsRes.data,
      document: {
        filename: "statement.pdf",
        sizeMB: 750,
        downloadUrl: "/internal/document?mb=750",
        contentType: "application/pdf",
      },
    });
  } catch (err) {
    console.error("[AGGREGATOR] Failed:", err.message);
    res.status(500).json({ error: "Aggregation failed" });
  }
});

module.exports = router;
