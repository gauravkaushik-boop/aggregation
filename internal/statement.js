import express from 'express';
import { randomUUID } from 'crypto';

const router = express.Router();

router.get("/statement",(req,res)=>{
    const count = Number(req.query.count || 10000);

    const transactions = Array.from({ length: count }, (_, i) => ({
        txnId: `TXN_${i}`,
        amount: Math.floor(Math.random() * 5000),
        mode: "UPI",
        timestamp: Date.now() - i * 1000
    }));

    res.json({
        total: count,
        transactions
    });
})

export default router;