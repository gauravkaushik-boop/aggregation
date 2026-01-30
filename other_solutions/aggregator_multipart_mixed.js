const express = require("express");
const axios = require("axios");

const router = express.Router();

router.get("/aa/aggregated-response", async (req, res) => {
  const boundary = "AGGREGATE_BOUNDARY";

  try {
    res.setHeader(
      "Content-Type",
      `multipart/mixed; boundary=${boundary}`
    );

    /* ---------- PART 1: JSON ---------- */
    res.write(`--${boundary}\r\n`);
    res.write("Content-Type: application/json\r\n\r\n");

    const [statementRes, analyticsRes] = await Promise.all([
      axios.get("http://localhost:3000/internal/statement"),
      axios.get("http://localhost:3000/internal/analytics"),
    ]);

    res.write(
      JSON.stringify({
        statement: statementRes.data,
        analytics: analyticsRes.data,
      })
    );
    res.write("\r\n");

    /* ---------- PART 2: PDF (STREAMED) ---------- */
    res.write(`--${boundary}\r\n`);
    res.write("Content-Type: application/pdf\r\n");
    res.write(
      'Content-Disposition: attachment; filename="statement.pdf"\r\n\r\n'
    );

    const documentRes = await axios.get(
      "http://localhost:3000/internal/document?mb=750",
      { responseType: "stream" }
    );

    await new Promise((resolve, reject) => {
      const onClose = () => {
        documentRes.data.destroy();
        reject(new Error("Client disconnected"));
      };

      req.on("close", onClose);

      documentRes.data.pipe(res, { end: false });

      documentRes.data.on("end", () => {
        req.off("close", onClose);
        resolve();
      });

      documentRes.data.on("error", reject);
    });

    res.write("\r\n");

    /* ---------- END MULTIPART ---------- */
    res.write(`--${boundary}--`);
    res.end();

  } catch (err) {
    if (err.message === "Client disconnected") {
      return;
    }

    if (!res.headersSent) {
      res.status(500).json({ error: "Aggregation failed" });
    } else {
      res.destroy();
    }
  }
});

module.exports = router;
