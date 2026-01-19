import express  from 'express';

const router = express.Router();

router.get("/analytics",(req,res)=>{
    res.status(200).json({
        message: "Analytics data"
    })
})

export default router;