"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.testGemini25Pro = void 0;
const firebase_functions_1 = require("firebase-functions");
const app_1 = require("firebase-admin/app");
const auth_1 = require("firebase-admin/auth");
// Initialize Firebase Admin if not already initialized
if (!app_1.initializeApp.length) {
    (0, app_1.initializeApp)();
}
/**
 * Test function specifically for Gemini 2.5 Pro
 */
exports.testGemini25Pro = firebase_functions_1.functions.https.onRequest(async (req, res) => {
    var _a, _b, _c, _d, _e, _f;
    try {
        console.log('🧪 เริ่มทดสอบ Gemini 2.5 Pro...');
        // ข้อความทดสอบ
        const testMessage = 'สวัสดีครับ! ผมต้องการทดสอบการทำงานของ Gemini 2.5 Pro คุณสามารถช่วยอธิบายความสามารถใหม่ๆ ของคุณได้ไหมครับ?';
        console.log(`📝 ข้อความทดสอบ: "${testMessage}"`);
        // ใช้ Firebase Admin SDK เพื่อขอ Access Token
        const auth = (0, auth_1.getAuth)();
        const accessToken = await ((_a = auth.credential.applicationDefault()) === null || _a === void 0 ? void 0 : _a.getAccessToken());
        if (!(accessToken === null || accessToken === void 0 ? void 0 : accessToken.access_token)) {
            throw new Error('Failed to get access token');
        }
        console.log('✅ Access Token obtained successfully');
        // ใช้ Project ID จาก Firebase
        const projectId = 'deeptutor-ai-2025';
        console.log(`🏗️ Project ID: ${projectId}`);
        // URL สำหรับ Gemini 2.5 Pro
        const modelName = 'gemini-2.5-pro-preview-03-25';
        const url = `https://us-central1-aiplatform.googleapis.com/v1/projects/${projectId}/locations/us-central1/publishers/google/models/${modelName}:generateContent`;
        console.log(`🌐 URL: ${url}`);
        // สร้าง request body
        const requestBody = {
            contents: [{
                role: 'user',
                parts: [{
                    text: testMessage
                }]
            }],
            generationConfig: {
                maxOutputTokens: 1000,
                temperature: 0.7
            }
        };
        console.log(`📦 Request Body Size: ${JSON.stringify(requestBody).length} bytes`);
        const startTime = Date.now();
        // เรียกใช้ Gemini 2.5 Pro API
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken.access_token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
        });
        const endTime = Date.now();
        const responseTime = endTime - startTime;
        console.log(`📊 Response Status: ${response.status} (${responseTime}ms)`);
        if (response.ok) {
            const result = await response.json();
            const content = ((_f = (_e = (_d = (_c = (_b = result.candidates) === null || _b === void 0 ? void 0 : _b[0]) === null || _c === void 0 ? void 0 : _c.content) === null || _d === void 0 ? void 0 : _d.parts) === null || _e === void 0 ? void 0 : _e[0]) === null || _f === void 0 ? void 0 : _f.text) || 'No content';
            console.log(`✅ Gemini 2.5 Pro: สำเร็จ (${responseTime}ms)`);
            console.log(`📄 คำตอบ: "${content.substring(0, 200)}..."`);
            console.log(`📈 Response Size: ${JSON.stringify(result).length} bytes`);
            res.status(200).json({
                success: true,
                model: modelName,
                responseTime: responseTime,
                content: content,
                message: 'Gemini 2.5 Pro test successful!',
                timestamp: new Date().toISOString()
            });
        }
        else {
            const errorText = await response.text();
            console.log(`❌ Gemini 2.5 Pro: ล้มเหลว - ${response.status}`);
            console.log(`🚫 ข้อผิดพลาด: ${errorText.substring(0, 200)}...`);
            res.status(response.status).json({
                success: false,
                model: modelName,
                error: errorText,
                message: 'Gemini 2.5 Pro test failed',
                timestamp: new Date().toISOString()
            });
        }
    }
    catch (error) {
        console.log(`❌ Gemini 2.5 Pro: Exception - ${error}`);
        console.log(`🚫 Error Type: ${typeof error}`);
        console.log(`🚫 Error Message: ${error instanceof Error ? error.message : String(error)}`);
        res.status(500).json({
            success: false,
            error: error instanceof Error ? error.message : String(error),
            message: 'Internal server error during Gemini 2.5 Pro test',
            timestamp: new Date().toISOString()
        });
    }
});
//# sourceMappingURL=test_gemini_25_pro.js.map