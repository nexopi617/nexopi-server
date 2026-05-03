const express = require('express');
const axios = require('axios');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 1. تحقق من الـ API Key قبل ما يطلع السيرفر
const PI_API_KEY = process.env.PI_API_KEY;
if (!PI_API_KEY) {
    console.error('❌ FATAL: PI_API_KEY غير موجود في Environment Variables');
    process.exit(1);
}
console.log('✅ PI_API_KEY موجود');

const PI_API_URL = 'https://api.minepi.com/v2';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public/index.html'));
});

// 2. Health check باش نتأكد السيرفر حي
app.get('/health', (req, res) => {
    res.json({ status: 'ok', time: new Date() });
});

app.post('/approve-payment', async (req, res) => {
    const { paymentId } = req.body;
    console.log('🔥 APPROVE REQUEST وصل:', paymentId); // مهم برشا للـ Debug
    
    if (!paymentId) {
        console.log('❌ paymentId ناقص');
        return res.status(400).json({ error: 'paymentId مطلوب' });
    }
    
    try {
        const response = await axios.post(
            `${PI_API_URL}/payments/${paymentId}/approve`,
            {},
            { 
                headers: { 'Authorization': `Key ${PI_API_KEY}` },
                timeout: 10000 // 10 ثواني timeout
            }
        );
        console.log('✅ APPROVE نجح:', response.data);
        res.status(200).json({ message: 'Approved', data: response.data });
    } catch (error) {
        const errorData = error.response?.data || error.message;
        console.error('❌ APPROVE فشل:', errorData);
        
        // 3. معالجة حالة "already approved" 
        if (error.response?.status === 400 && errorData?.error === 'payment_already_approved') {
            console.log('ℹ️ الدفع موافق عليه مسبقا');
            return res.status(200).json({ message: 'Already Approved' });
        }
        
        res.status(500).json({ error: 'فشل الموافقة', details: errorData });
    }
});

app.post('/complete-payment', async (req, res) => {
    const { paymentId, txid } = req.body;
    console.log('🔥 COMPLETE REQUEST وصل:', { paymentId, txid });
    
    if (!paymentId || !txid) {
        console.log('❌ paymentId أو txid ناقص');
        return res.status(400).json({ error: 'paymentId و txid مطلوبين' });
    }
    
    try {
        const response = await axios.post(
            `${PI_API_URL}/payments/${paymentId}/complete`,
            { txid: txid },
            { 
                headers: { 'Authorization': `Key ${PI_API_KEY}` },
                timeout: 10000
            }
        );
        console.log('✅ COMPLETE نجح:', response.data);
        res.status(200).json({ message: 'Completed', data: response.data });
    } catch (error) {
        const errorData = error.response?.data || error.message;
        console.error('❌ COMPLETE فشل:', errorData);
        
        // معالجة حالة "already completed"
        if (error.response?.status === 400 && errorData?.error === 'payment_already_completed') {
            console.log('ℹ️ الدفع مكتمل مسبقا');
            return res.status(200).json({ message: 'Already Completed' });
        }
        
        res.status(500).json({ error: 'فشل الإكمال', details: errorData });
    }
});

app.listen(PORT, () => {
    console.log(`✅ NexoPi server running on port ${PORT}`);
});
