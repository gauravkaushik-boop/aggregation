import express from 'express';

const router = express.Router();

router.get("/document",(req,res)=>{
    const sizeMB = 350;

    // const data = "A".repeat(sizeMB * 1024 * 1024);
    // res.status(200).json({ data });

    const buffer = Buffer.alloc(sizeMB * 1024 * 1024, 'A'); 
    
    console.log("Document sizes:");
    console.log("Binary size (MB):", buffer.length / 1024 / 1024);
    console.log("Base64 size (MB):", Buffer.byteLength(buffer.toString('base64')) / 1024 / 1024);

    res.json({
        pdf: buffer.toString('base64')
    })
})
export default router;