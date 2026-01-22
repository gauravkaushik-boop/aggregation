import express  from 'express';

const router = express.Router();

router.get("/analytics",(req,res)=>{
    const months = Number(req.query.months || 12);

    res.json({
        avgTxnAmount: 1200,
        riskScore: Math.random().toFixed(2),
        monthlySpend: Array.from({ length: months }, (_, i) => ({
        month: `2025-${i + 1}`,
        total: Math.floor(Math.random() * 50000)
        }))
    });
})

export default router;