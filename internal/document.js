import express from 'express';

const router = express.Router();

router.get("/document",(req,res)=>{
    const sizeMb = Number(req.query.sizeMb || 50);

    const buffer = Buffer.alloc(sizeMb * 1024 * 1024, "A");
    const base64 = buffer.toString("base64");

    res.json({
        filename: "statement.pdf",
        sizeMb,
        data: base64
    });
})
export default router;