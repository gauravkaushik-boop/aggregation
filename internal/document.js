const express = require("express");
const { Readable } = require("stream");
const router = express.Router();

router.get("/internal/document", (req, res) => {
  try {
    const mb = Number(req.query.mb || 5);
    const targetBytes = mb * 1024 * 1024;

    console.log("[DOC] Streaming", mb, "MB PDF");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      'inline; filename="statement.pdf"'
    );

    const pdf = Buffer.from(
      `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length 44 >>
stream
BT
/F1 12 Tf
72 120 Td
(AA Aggregation PDF Preview) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f
0000000010 00000 n
0000000060 00000 n
0000000117 00000 n
0000000210 00000 n
trailer
<< /Size 5 /Root 1 0 R >>
startxref
300
%%EOF
`
    );

    function* generator() {
      yield pdf;
      let remaining = targetBytes - pdf.length;
      while (remaining > 0) {
        const size = Math.min(64 * 1024, remaining);
        yield Buffer.alloc(size);
        remaining -= size;
      }
    }

    const stream = Readable.from(generator());
    stream.on("error", (err) => {
      res.captureError(err);
      console.error("[DOCUMENT_STREAM] Error:", err.message);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate document stream" });
      }
    });
    stream.pipe(res);
  } catch (err) {
    res.captureError(err);
    console.error("[DOCUMENT] Error:", err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to generate document" });
    }
  }
});

module.exports = router;
