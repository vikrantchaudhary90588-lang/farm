# FARMOV वेबसाइट को Hostinger पर Supabase के साथ लाइव करने की गाइड

## 1. Hostinger में कौन-से Environment Variables सेट करने हैं?
Hostinger के **Node.js App / Cloud / VPS** पैनल में (या प्रोजेक्ट के `.env` फाइल में) ये 5 वेरिएबल्स डालें:

```env
PORT=4050
NODE_ENV=production
SUPABASE_URL=https://kpjfpskyxhgptahboyby.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_7lpb_PI-f49sMNglRgRYaQ_Cr_JfvpX
SUPABASE_SERVICE_ROLE_KEY=यहाँ_अपना_Supabase_Secret_Key_पेस्ट_करें
FARMOV_ADMIN_PASSWORD=FarmovAdmin@2026
FARMOV_SESSION_SECRET=कोई_भी_लंबा_रैंडम_पासवर्ड_लिखें
```

### `SUPABASE_SERVICE_ROLE_KEY` कहाँ से मिलेगा?
1. [Supabase Dashboard](https://supabase.com/dashboard/project/kpjfpskyxhgptahboyby/settings/api-keys) खोलें (`farmov` प्रोजेक्ट चुनें)।
2. **Project Settings → API Keys** में जाएँ।
3. **Secret key (`sb_secret_...`)** या **Legacy `service_role` key** को कॉपी करके `SUPABASE_SERVICE_ROLE_KEY` में पेस्ट करें।
> ⚠️ सुरक्षा नियम: `service_role` / `Secret key` को कभी भी ब्राउज़र (फ्रंटएंड कोड) या सार्वजनिक GitHub रेपो में न डालें।

## 2. Hostinger Node.js सेटअप के पैरामीटर
- **Node.js वर्ज़न:** 18, 20, 22 या 24 (कोई भी वर्ज़न काम करेगा, कोई `npm install` की ज़रूरत नहीं है)
- **Start Command:** `npm start` (या `node src/server.js`)
- **Entry File:** `src/server.js`

## 3. कनेक्शन चेक करने का तरीका
सर्वर चलने के बाद ब्राउज़र में यह URL खोलें:
`https://your-domain.com/api/health`

अगर वहां `"storage":"supabase"` दिख रहा है, तो आपकी पूरी वेबसाइट, एडमिन पैनल, सभी इन्क्वायरी फ़ॉर्म और मीडिया अपलोड्स सीधे Supabase से जुड़ चुके हैं।
