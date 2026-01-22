import express from 'express';
import { randomUUID } from 'crypto';

const router = express.Router();

router.get("/statement",(req,res)=>{
    const transactionCount = 500000;

    const transactions = Array.from({ length: transactionCount }, () => ({
        id: randomUUID(),
        description: "Sample Transaction",
    }))
    res.status(200).json({ transactions });
})

export default router;