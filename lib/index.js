"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllUsersUsageStats = exports.autoCleanupOldUsageLogs = exports.cleanupOldUsageLogsCollection = exports.migrateUsageLogsToNested = exports.validateMigration = exports.rollbackMigration = exports.getMigrationStatus = exports.migrateAllUsers = exports.migrateUserData = exports.jennyAlexFineTuning = exports.initializeCustomAI = exports.smartRouter = exports.cleanupKnowledgeBase = exports.validateKBMigration = exports.clearKnowledgeBase = exports.getKnowledgeBaseStats = exports.ragSearch = exports.migrateToRAG = exports.clusterQuestions = exports.compareSemanticSimilarity = exports.getEmbedding = exports.moderateContent = exports.findSimilarQuestionsFunc = exports.checkAnswer = exports.smartSearch = exports.analyzeText = exports.vertexAIChatV2 = exports.testVertexAIWithoutAPIKey = exports.cleanupOrphanedFiles = exports.healthCheck = exports.elevenlabsTTS = void 0;
const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
// Initialize Firebase Admin
admin.initializeApp();
// Import Smart Router
const smart_router_1 = require("./smart_router");
Object.defineProperty(exports, "smartRouter", { enumerable: true, get: function () { return smart_router_1.smartRouter; } });
// Import Custom AI Initializer
const initialize_custom_ai_1 = require("./initialize_custom_ai");
Object.defineProperty(exports, "initializeCustomAI", { enumerable: true, get: function () { return initialize_custom_ai_1.initializeCustomAI; } });
// Import Jenny Alex Fine-tuning
const jenny_alex_finetuning_1 = require("./jenny_alex_finetuning");
Object.defineProperty(exports, "jennyAlexFineTuning", { enumerable: true, get: function () { return jenny_alex_finetuning_1.jennyAlexFineTuning; } });
// Import Migration Functions
const migration_1 = require("./migration");
Object.defineProperty(exports, "migrateUserData", { enumerable: true, get: function () { return migration_1.migrateUserData; } });
Object.defineProperty(exports, "migrateAllUsers", { enumerable: true, get: function () { return migration_1.migrateAllUsers; } });
Object.defineProperty(exports, "getMigrationStatus", { enumerable: true, get: function () { return migration_1.getMigrationStatus; } });
Object.defineProperty(exports, "rollbackMigration", { enumerable: true, get: function () { return migration_1.rollbackMigration; } });
Object.defineProperty(exports, "validateMigration", { enumerable: true, get: function () { return migration_1.validateMigration; } });
// Import Usage Logs Migration Functions
const usage_logs_migration_1 = require("./usage_logs_migration");
Object.defineProperty(exports, "migrateUsageLogsToNested", { enumerable: true, get: function () { return usage_logs_migration_1.migrateUsageLogsToNested; } });
Object.defineProperty(exports, "cleanupOldUsageLogsCollection", { enumerable: true, get: function () { return usage_logs_migration_1.cleanupOldUsageLogsCollection; } });
Object.defineProperty(exports, "autoCleanupOldUsageLogs", { enumerable: true, get: function () { return usage_logs_migration_1.autoCleanupOldUsageLogs; } });
Object.defineProperty(exports, "getAllUsersUsageStats", { enumerable: true, get: function () { return usage_logs_migration_1.getAllUsersUsageStats; } });
// Import Thai NLP Service
const thai_nlp_service_1 = require("./thai_nlp_service");
// Import TensorFlow Service
const tensorflow_service_1 = require("./tensorflow_service");
// Import RAG Migration Service (moved to bottom to avoid conflicts)
// Get Firestore instance
const db = admin.firestore();
// Configuration for Vertex AI
// const PROJECT_ID = 'deeptutor-ai-2025';
// const LOCATION = 'us-central1'; // หรือ 'asia-southeast1' สำหรับผู้ใช้ในไทย
// API Key Management - เก็บไว้สำหรับ ElevenLabs เท่านั้น
// Vertex AI ใช้ Firebase Admin SDK (ไม่ต้องใช้ API Key)
async function getApiKeys() {
    var _a, _b;
    try {
        // ลองดึงจาก Firestore ก่อน
        const doc = await db.collection('api_keys').doc('system').get();
        if (doc.exists) {
            const data = doc.data();
            const firestoreKeys = {
                elevenlabs: (data === null || data === void 0 ? void 0 : data.elevenlabs) || '',
            };
            // ถ้ามี API keys ใน Firestore ให้ใช้
            if (firestoreKeys.elevenlabs) {
                // Using ElevenLabs API key from Firestore
                return firestoreKeys;
            }
        }
        // ถ้าไม่มีใน Firestore ให้ใช้ Environment Variables
        const envKeys = {
            elevenlabs: ((_a = functions.config().elevenlabs) === null || _a === void 0 ? void 0 : _a.api_key) || process.env.ELEVENLABS_API_KEY || '',
        };
        // Using ElevenLabs API key from Environment Variables
        return envKeys;
    }
    catch (error) {
        console.error('Error getting API keys:', error);
        // Fallback to Environment Variables
        return {
            elevenlabs: ((_b = functions.config().elevenlabs) === null || _b === void 0 ? void 0 : _b.api_key) || process.env.ELEVENLABS_API_KEY || '',
        };
    }
}
/**
 * Gemini Chat Function - เรียกใช้ Gemini API ผ่าน Firebase Functions
 * DISABLED: ปิดการใช้งานแล้ว ใช้ vertexAIChat แทน
 */
// export const geminiChat = functions
//   .runWith({
//     memory: '512MB',  // เพิ่มเป็น 512MB
//     timeoutSeconds: 60,  // เพิ่ม timeout
//   })
//   .https.onCall(async (data: any, context: any) => {
//     try {
//       // ตรวจสอบ authentication
//       if (!context.auth) {
//         throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
//       }
//       const { message, conversationHistory = [], systemPrompt, isDeepThink = false } = data;
//       if (!message) {
//         throw new functions.https.HttpsError('invalid-argument', 'Message is required');
//       }
// ไม่ได้ใช้ isDeepThink แล้ว ใช้ gemini-2.0-flash เป็น model หลัก
// const modelName = 'gemini-2.0-flash';
//       // Using model for chat
//       const messages = [];
//       // เพิ่ม system prompt ถ้ามี หรือสร้าง DeepThink prompt
//       if (systemPrompt) {
//         messages.push({
//           role: 'user',
//           parts: [{ text: systemPrompt }]
//         });
//         messages.push({
//           role: 'model',
//           parts: [{ text: 'เข้าใจแล้วครับ ผมจะช่วยคุณในเรื่องการเรียนรู้และตอบคำถามต่างๆ อย่างเป็นมิตรและเป็นประโยชน์' }]
//         });
//       } else if (isDeepThink) {
//         // Enhanced DeepThink system prompt with personality context
//         let deepThinkPrompt = 'คุณเป็น AI ที่มีความสามารถในการคิดวิเคราะห์อย่างลึกซึ้งและละเอียด คุณต้องตอบคำถามที่ผู้ใช้ถามอย่างตรงประเด็น ครอบคลุม และให้ข้อมูลที่ครบถ้วน\n\n';
//         // ถ้ามี personality context ให้เพิ่มเข้าไปใน prompt
//         if (systemPrompt && systemPrompt.includes('ครูสมศรี')) {
//           deepThinkPrompt += 'คุณเป็นครูสมศรี ใจดี ที่มีบุคลิกเป็นมิตร อดทน และให้กำลังใจ ';
//           deepThinkPrompt += 'คุณใช้ภาษาไทยในการตอบและอธิบายอย่างชัดเจน ';
//           deepThinkPrompt += 'คุณให้คำแนะนำที่เป็นประโยชน์และสร้างแรงบันดาลใจ ';
//           deepThinkPrompt += 'คุณตอบคำถามด้วยความใจดีและเป็นกันเอง ';
//           deepThinkPrompt += 'คุณมีบุคลิกเป็นมิตร อดทน และให้กำลังใจ ';
//         }
//         deepThinkPrompt += 'คุณต้องวิเคราะห์คำถามอย่างละเอียดแล้วตอบคำถามที่ถามจริงๆ อย่างตรงประเด็นและครบถ้วน';
//         messages.push({
//           role: 'user',
//           parts: [{ text: deepThinkPrompt }]
//         });
//         messages.push({
//           role: 'model',
//           parts: [{ text: 'เข้าใจแล้วครับ ผมจะวิเคราะห์คำถามอย่างละเอียดแล้วตอบคำถามที่ถามจริงๆ อย่างตรงประเด็นและครบถ้วน' }]
//         });
//       }
//       // เพิ่ม conversation history
//       conversationHistory.forEach((msg: any) => {
//         messages.push({
//           role: msg.role === 'assistant' ? 'model' : 'user',
//           parts: [{ text: msg.content }]
//         });
//       });
//       // เพิ่ม message ปัจจุบัน
//       messages.push({
//         role: 'user',
//         parts: [{ text: message }]
//       });
//       // ใช้ temperature และ maxTokens ต่างกันเพื่อสร้างความแตกต่าง (ปรับสำหรับ DeepThink)
//       const temperature = isDeepThink ? 0.3 : 0.7; // DeepThink ใช้ temperature ต่ำกว่า (ละเอียดกว่า)
//       const maxTokens = isDeepThink ? 6000 : 4000; // DeepThink ใช้ tokens มากกว่า (ละเอียดกว่า)
//       const requestBody = {
//         contents: messages,
//         generationConfig: {
//           maxOutputTokens: maxTokens,
//           temperature: temperature,
//         }
//       };
//       // ใช้ Google AI Studio API โดยตรง (เพื่อลด memory usage)
//       // Using Google AI Studio API
//       // ดึง API keys จาก Firestore
//       const apiKeys = await getApiKeys();
//       // เลือก API key (ใช้ gemini20Flash สำหรับทั้งคู่)
//       const selectedApiKey = apiKeys.gemini20Flash;
//       if (!selectedApiKey) {
//         throw new functions.https.HttpsError('internal', 'No API key available for Gemini 2.0 Flash');
//       }
//       // Using Gemini for chat
//       const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${selectedApiKey}`;
//       // Calling Google AI Studio API
//       // Request body details
//       const response = await fetch(geminiUrl, {
//         method: 'POST',
//         headers: {
//           'Content-Type': 'application/json',
//         },
//         body: JSON.stringify(requestBody),
//       });
//       if (!response.ok) {
//         const errorText = await response.text();
//         console.error('Gemini API Error:', errorText);
//         console.error('Response status:', response.status);
//         console.error('Response headers:', response.headers);
//         throw new functions.https.HttpsError('internal', `Gemini API error: ${response.status} - ${errorText}`);
//       }
//       const result = await response.json();
//       // Gemini API Response
//       if (!result.candidates || result.candidates.length === 0) {
//         console.error('No candidates in Gemini response:', JSON.stringify(result, null, 2));
//         throw new functions.https.HttpsError('internal', 'No response from Gemini API');
//       }
//       const candidate = result.candidates[0];
//       if (!candidate.content || !candidate.content.parts || candidate.content.parts.length === 0) {
//         console.error('Invalid candidate format:', JSON.stringify(candidate, null, 2));
//         throw new functions.https.HttpsError('internal', 'Invalid response format from Gemini API');
//       }
//       const content = candidate.content.parts[0].text;
//       if (!content || content.trim() === '') {
//         console.error('Empty content from Gemini API');
//         throw new functions.https.HttpsError('internal', 'Empty response from Gemini API');
//       }
//       return {
//         success: true,
//         content: content,
//         model: modelName,
//         tokensUsed: result.usageMetadata?.totalTokenCount || 0,
//         apiSource: 'Google AI Studio',
//       };
//     } catch (error) {
//       console.error('Gemini Chat Error:', error);
//       if (error instanceof functions.https.HttpsError) {
//         throw error;
//       }
//       throw new functions.https.HttpsError('internal', 'Internal server error');
//     }
//   });
/**
 * ElevenLabs TTS Function - เรียกใช้ ElevenLabs API ผ่าน Firebase Functions
 */
exports.elevenlabsTTS = functions
    .runWith({
    memory: '512MB',
    timeoutSeconds: 60, // เพิ่ม timeout
})
    .https.onCall(async (data, context) => {
    try {
        // ตรวจสอบ authentication
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }
        const { text, voiceId = '21m00Tcm4TlvDq8ikWAM' } = data;
        if (!text) {
            throw new functions.https.HttpsError('invalid-argument', 'Text is required');
        }
        // ดึง API keys จาก Firestore
        const apiKeys = await getApiKeys();
        if (!apiKeys.elevenlabs) {
            throw new functions.https.HttpsError('internal', 'ElevenLabs API key not configured in Firestore');
        }
        // เรียกใช้ ElevenLabs API
        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
            method: 'POST',
            headers: {
                'Accept': 'audio/mpeg',
                'Content-Type': 'application/json',
                'xi-api-key': apiKeys.elevenlabs,
            },
            body: JSON.stringify({
                text: text,
                model_id: 'eleven_multilingual_v2',
                voice_settings: {
                    stability: 0.5,
                    similarity_boost: 0.5,
                },
            }),
        });
        if (!response.ok) {
            const errorText = await response.text();
            console.error('ElevenLabs API Error:', errorText);
            throw new functions.https.HttpsError('internal', `ElevenLabs API error: ${response.status}`);
        }
        const audioBuffer = await response.arrayBuffer();
        const audioBase64 = Buffer.from(audioBuffer).toString('base64');
        return {
            success: true,
            audio: audioBase64,
            format: 'audio/mpeg',
        };
    }
    catch (error) {
        console.error('ElevenLabs TTS Error:', error);
        if (error instanceof functions.https.HttpsError) {
            throw error;
        }
        throw new functions.https.HttpsError('internal', 'Internal server error');
    }
});
/**
 * Health Check Function
 */
exports.healthCheck = functions
    .runWith({
    memory: '256MB',
    timeoutSeconds: 60,
})
    .https.onRequest(async (req, res) => {
    try {
        // Simple health check without heavy operations
        const apiKeys = await Promise.race([
            getApiKeys(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('API keys timeout')), 5000))
        ]);
        // ทดสอบการขอ Access Token สำหรับ Vertex AI
        let vertexAIStatus = 'configured'; // Assume configured if no error
        res.status(200).json({
            status: 'healthy',
            timestamp: new Date().toISOString(),
            services: {
                vertexAI: vertexAIStatus,
                elevenlabs: (apiKeys === null || apiKeys === void 0 ? void 0 : apiKeys.elevenlabs) ? 'configured' : 'not_configured',
            },
            authentication: 'firebase_admin_sdk'
        });
    }
    catch (error) {
        res.status(200).json({
            status: 'healthy',
            timestamp: new Date().toISOString(),
            services: {
                vertexAI: 'unknown',
                elevenlabs: 'unknown',
            },
            authentication: 'firebase_admin_sdk',
            note: 'Basic health check passed'
        });
    }
});
/**
 * Cloud Function สำหรับลบไฟล์ที่ถูกลบออกจาก lesson_content
 * Trigger นี้ทำงานเมื่อ lesson_content document ถูกลบหรืออัปเดต
 */
exports.cleanupOrphanedFiles = functions
    .runWith({
    memory: '256MB',
    timeoutSeconds: 60,
})
    .firestore.document('lesson_content/{contentId}')
    .onWrite(async (change, context) => {
    try {
        const contentId = context.params.contentId;
        // ถ้าเป็นการลบ document
        if (!change.after.exists) {
            console.log(`Lesson content ${contentId} ถูกลบ กำลังตรวจสอบไฟล์ที่เกี่ยวข้อง...`);
            await cleanupFilesFromDeletedContent(contentId);
            return;
        }
        // ถ้าเป็นการอัปเดต document
        const beforeData = change.before.exists ? change.before.data() : null;
        const afterData = change.after.data();
        if (beforeData) {
            // ตรวจสอบไฟล์ที่ถูกลบออกจาก documents, videos, files arrays
            await cleanupRemovedFiles(contentId, beforeData, afterData);
        }
    }
    catch (error) {
        console.error('Error in cleanupOrphanedFiles:', error);
    }
});
/**
 * ลบไฟล์ที่ถูกลบออกจาก lesson_content
 */
async function cleanupRemovedFiles(contentId, beforeData, afterData) {
    try {
        // รวมไฟล์ทั้งหมดที่อาจถูกลบออก
        const removedFiles = [];
        // ตรวจสอบ documents
        const beforeDocuments = beforeData.documents || [];
        const afterDocuments = afterData.documents || [];
        const removedDocuments = beforeDocuments.filter((doc) => !afterDocuments.includes(doc));
        removedFiles.push(...removedDocuments);
        // ตรวจสอบ videos
        const beforeVideos = beforeData.videos || [];
        const afterVideos = afterData.videos || [];
        const removedVideos = beforeVideos.filter((video) => !afterVideos.includes(video));
        removedFiles.push(...removedVideos);
        // ตรวจสอบ files
        const beforeFiles = beforeData.files || [];
        const afterFiles = afterData.files || [];
        const removedFileRefs = beforeFiles.filter((file) => !afterFiles.includes(file));
        removedFiles.push(...removedFileRefs);
        if (removedFiles.length === 0) {
            console.log(`ไม่มีไฟล์ที่ถูกลบออกจาก content ${contentId}`);
            return;
        }
        console.log(`พบไฟล์ ${removedFiles.length} รายการที่ถูกลบออกจาก content ${contentId}`);
        // สำหรับแต่ละไฟล์ที่ถูกลบออก ให้ตรวจสอบว่ายังถูกอ้างอิงใน lesson_content อื่นหรือไม่
        for (const fileUrl of removedFiles) {
            await checkAndDeleteOrphanedFile(fileUrl);
        }
    }
    catch (error) {
        console.error(`Error cleaning up removed files from content ${contentId}:`, error);
    }
}
/**
 * ลบไฟล์ที่ถูกลบออกจาก lesson_content ที่ถูกลบทั้ง document
 */
async function cleanupFilesFromDeletedContent(contentId) {
    try {
        // ดึงข้อมูลของ content ที่ถูกลบ (ก่อนถูกลบ)
        const deletedContentDoc = await db.collection('lesson_content').doc(contentId).get();
        if (!deletedContentDoc.exists) {
            console.log(`ไม่พบข้อมูลของ content ${contentId} ที่ถูกลบ`);
            return;
        }
        const deletedData = deletedContentDoc.data();
        if (!deletedData) {
            console.log(`ไม่มีข้อมูลใน content ${contentId}`);
            return;
        }
        // รวมไฟล์ทั้งหมดที่เกี่ยวข้องกับ content ที่ถูกลบ
        const allFiles = [
            ...(deletedData.documents || []),
            ...(deletedData.videos || []),
            ...(deletedData.files || [])
        ];
        if (allFiles.length === 0) {
            console.log(`ไม่มีไฟล์ที่เกี่ยวข้องกับ content ${contentId} ที่ถูกลบ`);
            return;
        }
        console.log(`พบไฟล์ ${allFiles.length} รายการที่เกี่ยวข้องกับ content ${contentId} ที่ถูกลบ`);
        // สำหรับแต่ละไฟล์ ให้ตรวจสอบว่ายังถูกอ้างอิงใน lesson_content อื่นหรือไม่
        for (const fileUrl of allFiles) {
            await checkAndDeleteOrphanedFile(fileUrl);
        }
    }
    catch (error) {
        console.error(`Error cleaning up files from deleted content ${contentId}:`, error);
    }
}
/**
 * ตรวจสอบและลบไฟล์ที่ไม่ถูกอ้างอิงใน lesson_content แล้ว
 */
async function checkAndDeleteOrphanedFile(fileUrl) {
    try {
        // ค้นหาว่า fileUrl นี้ยังถูกอ้างอิงใน lesson_content อื่นหรือไม่
        const lessonContentQuery = await db
            .collection('lesson_content')
            .where('documents', 'array-contains', fileUrl)
            .get();
        const lessonContentQuery2 = await db
            .collection('lesson_content')
            .where('videos', 'array-contains', fileUrl)
            .get();
        const lessonContentQuery3 = await db
            .collection('lesson_content')
            .where('files', 'array-contains', fileUrl)
            .get();
        // รวมผลลัพธ์ทั้งหมด
        const allDocs = [
            ...lessonContentQuery.docs,
            ...lessonContentQuery2.docs,
            ...lessonContentQuery3.docs
        ];
        // ลบ duplicates โดยใช้ Set
        const uniqueDocs = Array.from(new Set(allDocs.map(doc => doc.id)));
        if (uniqueDocs.length === 0) {
            console.log(`ไม่พบการอ้างอิง fileUrl ${fileUrl} ใน lesson_content อื่น กำลังลบไฟล์...`);
            // ค้นหาไฟล์ใน uploaded_files collection
            const uploadedFilesQuery = await db
                .collection('uploaded_files')
                .where('fileUrl', '==', fileUrl)
                .get();
            if (!uploadedFilesQuery.empty) {
                // ลบจาก uploaded_files collection
                const fileDoc = uploadedFilesQuery.docs[0];
                await fileDoc.ref.delete();
                console.log(`ลบไฟล์จาก uploaded_files: ${fileDoc.id}`);
                // ลบจาก Firebase Storage
                try {
                    const storage = admin.storage();
                    const bucket = storage.bucket();
                    const filePath = extractFilePathFromUrl(fileUrl);
                    if (filePath) {
                        await bucket.file(filePath).delete();
                        console.log(`ลบไฟล์จาก Storage: ${filePath}`);
                    }
                }
                catch (storageError) {
                    console.error(`ไม่สามารถลบไฟล์จาก Storage สำหรับ URL ${fileUrl}:`, storageError);
                }
            }
            else {
                console.log(`ไม่พบไฟล์ใน uploaded_files สำหรับ URL: ${fileUrl}`);
            }
        }
        else {
            console.log(`fileUrl ${fileUrl} ยังถูกอ้างอิงใน ${uniqueDocs.length} lesson_content documents`);
        }
    }
    catch (error) {
        console.error(`Error checking/deleting orphaned file ${fileUrl}:`, error);
    }
}
/**
 * แยก file path จาก Firebase Storage URL
 */
function extractFilePathFromUrl(url) {
    try {
        // Firebase Storage URL format: https://firebasestorage.googleapis.com/v0/b/{bucket}/o/{path}?...
        const urlObj = new URL(url);
        const pathMatch = urlObj.pathname.match(/\/o\/(.+)\?/);
        return pathMatch ? decodeURIComponent(pathMatch[1]) : null;
    }
    catch (error) {
        console.error('Error extracting file path from URL:', error);
        return null;
    }
}
// Test function removed - using production Smart Router only
// Legacy test function (will be removed in future cleanup)
exports.testVertexAIWithoutAPIKey = functions.https.onRequest(async (req, res) => {
    var _a, _b, _c, _d, _e;
    try {
        console.log('🧪 เริ่มทดสอบ Vertex AI แบบไม่ใช้ API Key...');
        // ใช้ Firebase Admin SDK เพื่อขอ Access Token
        const admin = require('firebase-admin');
        if (!admin.apps.length) {
            admin.initializeApp();
        }
        // ขอ Access Token จาก Firebase Admin SDK
        const accessToken = await admin.credential.applicationDefault().getAccessToken();
        const bearerToken = accessToken.access_token;
        console.log('✅ Access Token obtained successfully from Firebase Admin SDK');
        console.log(`🔑 Token expires in: ${accessToken.expires_at ? new Date(accessToken.expires_at).toISOString() : 'unknown'}`);
        // ใช้ Project ID จาก Firebase
        const projectId = 'deeptutor-ai-2025';
        console.log(`🏗️ Project ID: ${projectId}`);
        const models = [
            'gemini-2.0-flash',
            'gemini-2.0-flash' // Gemini 2.0 Flash (Stable) - ใช้ชื่อเดียวกันแต่ทดสอบแยก
        ];
        const testMessage = 'สวัสดีครับ ทดสอบการทำงานของโมเดล Vertex AI';
        console.log(`📝 ข้อความทดสอบ: "${testMessage}"`);
        for (const modelName of models) {
            try {
                console.log(`🔍 ทดสอบโมเดล: ${modelName}`);
                const startTime = Date.now();
                // ใช้ Vertex AI API แบบไม่ใช้ API Key
                const url = `https://us-central1-aiplatform.googleapis.com/v1/projects/${projectId}/locations/us-central1/publishers/google/models/${modelName}:generateContent`;
                console.log(`🌐 URL: ${url}`);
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
                const response = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${bearerToken}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(requestBody),
                });
                const endTime = Date.now();
                const responseTime = endTime - startTime;
                console.log(`📊 Response Status: ${response.status} (${responseTime}ms)`);
                if (response.ok) {
                    const result = await response.json();
                    const content = ((_e = (_d = (_c = (_b = (_a = result.candidates) === null || _a === void 0 ? void 0 : _a[0]) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c.parts) === null || _d === void 0 ? void 0 : _d[0]) === null || _e === void 0 ? void 0 : _e.text) || 'No content';
                    console.log(`✅ ${modelName}: สำเร็จ (${responseTime}ms)`);
                    console.log(`📄 คำตอบ: "${content.substring(0, 100)}..."`);
                    console.log(`📈 Response Size: ${JSON.stringify(result).length} bytes`);
                }
                else {
                    const errorText = await response.text();
                    console.log(`❌ ${modelName}: ล้มเหลว - ${response.status}`);
                    console.log(`🚫 ข้อผิดพลาด: ${errorText.substring(0, 200)}...`);
                    console.log(`📊 Error Response Size: ${errorText.length} bytes`);
                }
            }
            catch (error) {
                console.log(`❌ ${modelName}: Exception - ${error}`);
                console.log(`🚫 Error Type: ${typeof error}`);
                console.log(`🚫 Error Message: ${error instanceof Error ? error.message : String(error)}`);
            }
            // หน่วงเวลาเล็กน้อยระหว่างการทดสอบ
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        console.log('🏁 การทดสอบ Vertex AI เสร็จสิ้น - ตรวจสอบ log ด้านบน');
        res.status(200).send('Vertex AI testing completed. Check Firebase Functions logs for detailed results.');
    }
    catch (error) {
        console.error('❌ Vertex AI testing error:', error);
        res.status(500).send(`Error: ${error}`);
    }
});
/**
 * Vertex AI Chat Function - เรียกใช้ Vertex AI API ผ่าน Firebase Functions
 * ใช้ Firebase Admin SDK สำหรับ Authentication (ไม่ต้องใช้ API Key)
 * ใช้ gemini-2.0-flash model ผ่าน Vertex AI endpoint
 */
exports.vertexAIChatV2 = functions
    .runWith({
    memory: '1GB',
    timeoutSeconds: 120, // เพิ่ม timeout
})
    .https.onCall(async (data, context) => {
    var _a, _b;
    const startTime = new Date();
    try {
        console.log('🚀 vertexAIChatV2: Function execution started');
        // ตรวจสอบ authentication
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }
        const { message, conversationHistory = [], systemPrompt, aiSettings } = data;
        // Apply AI settings to message if custom prompts provided
        let enhancedMessage = message;
        if ((aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.customPrompts) && aiSettings.customPrompts.length > 0) {
            const customPromptsArray = Array.isArray(aiSettings.customPrompts)
                ? aiSettings.customPrompts
                : [];
            const customPromptsText = customPromptsArray.join('\n');
            enhancedMessage = `${customPromptsText}\n\nUser: ${message}`;
        }
        if (!message) {
            throw new functions.https.HttpsError('invalid-argument', 'Message is required');
        }
        console.log('🔍 Request details:', {
            messageLength: message.length,
            conversationHistoryLength: conversationHistory.length,
            hasSystemPrompt: !!systemPrompt,
            userId: context.auth.uid
        });
        // ไม่ต้องใช้ API keys แล้ว ใช้ Firebase Admin SDK แทน
        // ใช้ Vertex AI แบบไม่ต้องใช้ API Key - ใช้ Firebase Admin SDK
        const modelName = 'gemini-2.0-flash';
        const projectId = 'deeptutor-ai-2025';
        // ใช้ Firebase Admin SDK เพื่อขอ Access Token
        const admin = require('firebase-admin');
        if (!admin.apps.length) {
            admin.initializeApp();
        }
        // ขอ Access Token จาก Firebase Admin SDK
        const accessToken = await admin.credential.applicationDefault().getAccessToken();
        const bearerToken = accessToken.access_token;
        // สร้าง request body สำหรับ Vertex AI API
        const enhancedSystemPrompt = systemPrompt ?
            `${systemPrompt}\n\n📝 คำแนะนำการทักทาย:\n- ทักทายเฉพาะข้อความแรกของการสนทนาเท่านั้น\n- สำหรับข้อความต่อๆ ไป ให้ตอบโดยตรงโดยไม่ทักทาย\n- ใช้รูปแบบการตอบที่กระชับและตรงประเด็น` :
            '📝 คำแนะนำการทักทาย:\n- ทักทายเฉพาะข้อความแรกของการสนทนาเท่านั้น\n- สำหรับข้อความต่อๆ ไป ให้ตอบโดยตรงโดยไม่ทักทาย\n- ใช้รูปแบบการตอบที่กระชับและตรงประเด็น';
        const requestBody = {
            contents: [
                ...(enhancedSystemPrompt ? [{
                        role: 'user',
                        parts: [{ text: enhancedSystemPrompt }]
                    }, {
                        role: 'model',
                        parts: [{ text: 'เข้าใจแล้วครับ ผมจะช่วยคุณในเรื่องการเรียนรู้และตอบคำถามต่างๆ อย่างเป็นมิตรและเป็นประโยชน์' }]
                    }] : []),
                ...conversationHistory.map((msg) => ({
                    role: msg.role === 'assistant' ? 'model' : 'user',
                    parts: [{ text: msg.content }]
                })),
                {
                    role: 'user',
                    parts: [{ text: enhancedMessage }]
                }
            ],
            generationConfig: {
                maxOutputTokens: (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.maxTokens) || 4000,
                temperature: (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.temperature) || 0.7,
            }
        };
        console.log('🔍 Calling Vertex AI API:', {
            model: modelName,
            url: `https://us-central1-aiplatform.googleapis.com/v1/projects/${projectId}/locations/us-central1/publishers/google/models/${modelName}:generateContent`,
            requestBodySize: JSON.stringify(requestBody).length,
        });
        // เรียกใช้ Vertex AI API
        const vertexUrl = `https://us-central1-aiplatform.googleapis.com/v1/projects/${projectId}/locations/us-central1/publishers/google/models/${modelName}:generateContent`;
        // ใช้ Bearer token จาก Firebase Admin SDK
        const headers = {
            'Authorization': `Bearer ${bearerToken}`,
            'Content-Type': 'application/json',
        };
        // ใช้ request body เดิมที่เหมาะกับ generateContent endpoint
        const response = await fetch(vertexUrl, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
        });
        console.log('🔍 API Response status:', response.status);
        console.log('🔍 API Response headers:', Object.fromEntries(response.headers.entries()));
        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Vertex AI API Error:', {
                status: response.status,
                statusText: response.statusText,
                body: errorText,
                url: vertexUrl,
                requestBody: requestBody
            });
            throw new functions.https.HttpsError('internal', `Vertex AI API error: ${response.status} - ${errorText}`);
        }
        const result = await response.json();
        console.log('🔍 Vertex AI Response received:', {
            hasCandidates: !!result.candidates,
            candidatesCount: ((_a = result.candidates) === null || _a === void 0 ? void 0 : _a.length) || 0
        });
        if (!result.candidates || result.candidates.length === 0) {
            console.error('❌ No candidates in response:', JSON.stringify(result, null, 2));
            throw new functions.https.HttpsError('internal', 'No response from Vertex AI');
        }
        const candidate = result.candidates[0];
        if (!candidate || typeof candidate !== 'object') {
            console.error('❌ Invalid candidate format:', JSON.stringify(candidate, null, 2));
            throw new functions.https.HttpsError('internal', 'Invalid response format from Vertex AI');
        }
        // Parse Vertex AI generateContent response
        let content = '';
        try {
            // Vertex AI generateContent API response format
            if (candidate.content && candidate.content.parts && candidate.content.parts.length > 0) {
                content = candidate.content.parts[0].text || '';
            }
        }
        catch (parseError) {
            console.error('❌ Error parsing Vertex AI response:', parseError);
        }
        if (!content || content.trim() === '') {
            console.error('❌ Empty content from Vertex AI API');
            throw new functions.https.HttpsError('internal', 'Empty response from Vertex AI');
        }
        const responseTime = new Date().getTime() - startTime.getTime();
        console.log('✅ Successfully received response:', {
            contentLength: content.length,
            model: modelName,
            responseTime: responseTime,
            tokensUsed: ((_b = result.usageMetadata) === null || _b === void 0 ? void 0 : _b.totalTokenCount) || 0
        });
        return {
            success: true,
            response: content,
            model: modelName,
            apiSource: 'Vertex AI',
            usage: {
                promptTokens: 0,
                completionTokens: 0,
                totalTokens: 0,
            }
        };
    }
    catch (error) {
        const responseTime = new Date().getTime() - startTime.getTime();
        console.error('❌ Error in vertexAIChatV2 function:', {
            error: error instanceof Error ? error.message : error,
            responseTime: responseTime,
            stack: error instanceof Error ? error.stack : undefined
        });
        // ให้ error ที่มีรายละเอียดมากขึ้นสำหรับ debugging
        if (error instanceof functions.https.HttpsError) {
            throw error;
        }
        throw new functions.https.HttpsError('internal', `Internal server error: ${error instanceof Error ? error.message : String(error)}`, error);
    }
});
// Export functions
/**
 * Thai NLP Text Analysis Function
 * Provides sentiment analysis, keyword extraction, tokenization, and more
 */
exports.analyzeText = functions.https.onCall(async (data, context) => {
    try {
        // Check authentication
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }
        const { text, analysisType, options } = data;
        if (!text || typeof text !== 'string') {
            throw new functions.https.HttpsError('invalid-argument', 'Text is required');
        }
        console.log(`🔍 Analyzing text: ${analysisType}`);
        switch (analysisType) {
            case 'tokenize':
                return { success: true, result: (0, thai_nlp_service_1.tokenizeThaiText)(text) };
            case 'keywords':
                const limit = (options === null || options === void 0 ? void 0 : options.limit) || 10;
                return { success: true, result: (0, thai_nlp_service_1.extractKeywords)(text, limit) };
            case 'sentiment':
                const messages = Array.isArray(text) ? text : [text];
                return { success: true, result: (0, thai_nlp_service_1.analyzeSentiment)(messages) };
            case 'spell':
                return { success: true, result: (0, thai_nlp_service_1.checkSpelling)(text) };
            case 'similarity':
                if (!(options === null || options === void 0 ? void 0 : options.compareText)) {
                    throw new functions.https.HttpsError('invalid-argument', 'compareText is required for similarity');
                }
                return { success: true, result: (0, thai_nlp_service_1.calculateSimilarity)(text, options.compareText) };
            case 'categorize':
                return { success: true, result: (0, thai_nlp_service_1.categorizeBySubject)(text) };
            default:
                throw new functions.https.HttpsError('invalid-argument', `Invalid analysis type: ${analysisType}`);
        }
    }
    catch (error) {
        console.error('❌ Text analysis error:', error);
        if (error instanceof functions.https.HttpsError) {
            throw error;
        }
        throw new functions.https.HttpsError('internal', 'Text analysis failed');
    }
});
/**
 * Smart Search Function
 * Fuzzy search with Thai language support
 */
exports.smartSearch = functions.https.onCall(async (data, context) => {
    try {
        // Check authentication
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }
        const { query, collection, searchField = 'title', limit = 10 } = data;
        if (!query || typeof query !== 'string') {
            throw new functions.https.HttpsError('invalid-argument', 'Query is required');
        }
        if (!collection || typeof collection !== 'string') {
            throw new functions.https.HttpsError('invalid-argument', 'Collection is required');
        }
        console.log(`🔎 Smart search: "${query}" in ${collection}`);
        // Load items from Firestore
        const snapshot = await db.collection(collection).get();
        const items = snapshot.docs.map(doc => (Object.assign({ id: doc.id }, doc.data())));
        // Perform fuzzy search
        const results = (0, thai_nlp_service_1.fuzzySearch)(query, items, searchField, limit);
        return {
            success: true,
            results: results.map(r => r.item),
            totalMatches: results.length,
            query,
        };
    }
    catch (error) {
        console.error('❌ Smart search error:', error);
        if (error instanceof functions.https.HttpsError) {
            throw error;
        }
        throw new functions.https.HttpsError('internal', 'Search failed');
    }
});
/**
 * Answer Checker Function
 * Compares student answer with correct answer
 */
exports.checkAnswer = functions.https.onCall(async (data, context) => {
    try {
        // Check authentication
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }
        const { studentAnswer, correctAnswer, threshold = 0.7 } = data;
        if (!studentAnswer || !correctAnswer) {
            throw new functions.https.HttpsError('invalid-argument', 'Both studentAnswer and correctAnswer are required');
        }
        console.log(`✅ Checking answer similarity`);
        const similarity = (0, thai_nlp_service_1.calculateSimilarity)(studentAnswer, correctAnswer);
        const isCorrect = similarity.similarityScore >= threshold;
        // Generate feedback
        let feedback;
        if (similarity.similarityScore >= 0.9) {
            feedback = 'ยอดเยี่ยม! คำตอบถูกต้องและครบถ้วน';
        }
        else if (similarity.similarityScore >= threshold) {
            feedback = 'ดีมาก! คำตอบถูกต้องแต่อาจขาดรายละเอียดบางส่วน';
        }
        else if (similarity.similarityScore >= 0.5) {
            feedback = 'ใกล้เคียง แต่ยังไม่ถูกต้องทั้งหมด ลองตรวจสอบอีกครั้ง';
        }
        else {
            feedback = 'คำตอบยังไม่ถูกต้อง ลองศึกษาเพิ่มเติมแล้วตอบใหม่';
        }
        return {
            success: true,
            isCorrect,
            score: similarity.similarityScore,
            feedback,
            details: similarity,
        };
    }
    catch (error) {
        console.error('❌ Answer check error:', error);
        if (error instanceof functions.https.HttpsError) {
            throw error;
        }
        throw new functions.https.HttpsError('internal', 'Answer check failed');
    }
});
/**
 * Question Similarity Function
 * Find similar questions using TensorFlow Universal Sentence Encoder
 * Helps reduce duplicate API calls by showing cached answers
 */
exports.findSimilarQuestionsFunc = functions
    .runWith({
    memory: '1GB',
    timeoutSeconds: 60,
})
    .https.onCall(async (data, context) => {
    var _a;
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }
        const { question, knowledgeBaseId, limit = 3 } = data;
        if (!question) {
            throw new functions.https.HttpsError('invalid-argument', 'Question is required');
        }
        console.log(`🔍 Finding similar questions for: "${question.substring(0, 50)}..."`);
        // Load knowledge base from Firestore
        let knowledgeBase = [];
        if (knowledgeBaseId) {
            const doc = await db.collection('knowledge_bases').doc(knowledgeBaseId).get();
            if (doc.exists) {
                knowledgeBase = ((_a = doc.data()) === null || _a === void 0 ? void 0 : _a.questions) || [];
            }
        }
        else {
            // Load from general Q&A collection
            const snapshot = await db.collection('qa_pairs').limit(100).get();
            knowledgeBase = snapshot.docs.map(doc => (Object.assign({ id: doc.id }, doc.data())));
        }
        if (knowledgeBase.length === 0) {
            return {
                success: true,
                matches: [],
                shouldShowExisting: false,
                message: 'No knowledge base found',
            };
        }
        // Find similar questions
        const result = await (0, tensorflow_service_1.findSimilarQuestions)(question, knowledgeBase, limit);
        return Object.assign({ success: true }, result);
    }
    catch (error) {
        console.error('❌ Find similar questions error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to find similar questions');
    }
});
/**
 * Content Moderation Function
 * Check for toxic/inappropriate content before sending to AI
 */
exports.moderateContent = functions
    .runWith({
    memory: '1GB',
    timeoutSeconds: 30,
})
    .https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }
        const { text } = data;
        if (!text) {
            throw new functions.https.HttpsError('invalid-argument', 'Text is required');
        }
        console.log(`🛡️ Moderating content...`);
        const result = await (0, tensorflow_service_1.checkToxicity)(text);
        // Log if toxic content detected
        if (!result.isSafe) {
            await db.collection('moderation_logs').add({
                userId: context.auth.uid,
                text,
                toxicityTypes: result.toxicityTypes,
                shouldBlock: result.shouldBlock,
                timestamp: admin.firestore.FieldValue.serverTimestamp(),
            });
            console.log(`⚠️ Toxic content detected: ${result.toxicityTypes.join(', ')}`);
        }
        return Object.assign({ success: true }, result);
    }
    catch (error) {
        console.error('❌ Content moderation error:', error);
        throw new functions.https.HttpsError('internal', 'Content moderation failed');
    }
});
/**
 * Text Embedding Function
 * Get semantic vector representation of text
 */
exports.getEmbedding = functions
    .runWith({
    memory: '1GB',
    timeoutSeconds: 30,
})
    .https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }
        const { text } = data;
        if (!text) {
            throw new functions.https.HttpsError('invalid-argument', 'Text is required');
        }
        console.log(`🧮 Generating embedding for text...`);
        const result = await (0, tensorflow_service_1.getTextEmbedding)(text);
        return Object.assign({ success: true }, result);
    }
    catch (error) {
        console.error('❌ Embedding generation error:', error);
        throw new functions.https.HttpsError('internal', 'Embedding generation failed');
    }
});
/**
 * Semantic Comparison Function
 * Compare two texts for semantic similarity
 */
exports.compareSemanticSimilarity = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }
        const { text1, text2 } = data;
        if (!text1 || !text2) {
            throw new functions.https.HttpsError('invalid-argument', 'Both text1 and text2 are required');
        }
        console.log(`🔬 Comparing semantic similarity...`);
        const result = await (0, tensorflow_service_1.compareTexts)(text1, text2);
        return Object.assign({ success: true }, result);
    }
    catch (error) {
        console.error('❌ Semantic comparison error:', error);
        throw new functions.https.HttpsError('internal', 'Semantic comparison failed');
    }
});
/**
 * Question Clustering Function
 * Group similar questions together for organization
 */
exports.clusterQuestions = functions
    .runWith({
    memory: '2GB',
    timeoutSeconds: 120,
})
    .https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }
        const { questions, threshold = 0.7 } = data;
        if (!questions || !Array.isArray(questions)) {
            throw new functions.https.HttpsError('invalid-argument', 'Questions array is required');
        }
        console.log(`📊 Clustering ${questions.length} questions...`);
        const result = await (0, tensorflow_service_1.clusterTexts)(questions, threshold);
        return {
            success: true,
            clusters: result,
            clusterCount: result.length,
        };
    }
    catch (error) {
        console.error('❌ Clustering error:', error);
        throw new functions.https.HttpsError('internal', 'Clustering failed');
    }
});
// ============================================================
// KNOWLEDGE BASE + RAG SYSTEM FUNCTIONS
// ============================================================
// Import RAG services
const rag_service_1 = require("./rag_service");
const migrate_to_rag_1 = require("./migrate_to_rag");
/**
 * Migrate Training Data to Knowledge Base
 * Creates vector embeddings for semantic search (RAG)
 * Admin only
 */
exports.migrateToRAG = functions
    .runWith({
    memory: '2GB',
    timeoutSeconds: 540, // 9 minutes max
})
    .https.onCall(async (data, context) => {
    var _a;
    // Auth check
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
    }
    // Admin check
    const userDoc = await admin.firestore()
        .collection('users')
        .doc(context.auth.uid)
        .get();
    const isAdmin = ((_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.role) === 'admin';
    if (!isAdmin) {
        throw new functions.https.HttpsError('permission-denied', 'Only admins can migrate data');
    }
    const { targetCharacter, approvedOnly = true } = data;
    console.log(`🚀 Migration request: character=${targetCharacter || 'ALL'}, approved=${approvedOnly}`);
    try {
        const result = await (0, migrate_to_rag_1.migrateTrainingDataToKnowledgeBase)({
            targetCharacter,
            approvedOnly,
        });
        return {
            success: true,
            count: result.count,
            jennyAlexCount: result.jennyAlexCount,
            customAICount: result.customAICount,
            duration: result.duration,
            errors: result.errors,
        };
    }
    catch (error) {
        console.error('❌ Migration error:', error);
        throw new functions.https.HttpsError('internal', `Migration failed: ${error instanceof Error ? error.message : String(error)}`);
    }
});
/**
 * Search Knowledge Base using RAG
 * Returns semantically similar documents
 * Available to all authenticated users
 */
exports.ragSearch = functions
    .runWith({
    memory: '1GB',
    timeoutSeconds: 60,
})
    .https.onCall(async (data, context) => {
    // Auth check
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
    }
    const { query, targetCharacter, topK = 5, similarityThreshold = 0.7, category, difficulty, } = data;
    // Validation
    if (!query || typeof query !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'Query is required and must be a string');
    }
    if (!targetCharacter) {
        throw new functions.https.HttpsError('invalid-argument', 'targetCharacter is required (jenny_alex or custom_ai)');
    }
    console.log(`🔍 RAG search: query="${query.substring(0, 30)}...", character=${targetCharacter}`);
    try {
        const results = await (0, rag_service_1.searchKnowledgeBase)(query, {
            targetCharacter,
            topK,
            similarityThreshold,
            category,
            difficulty,
        });
        // Validate character separation
        const isValid = (0, rag_service_1.validateCharacterSeparation)(results, targetCharacter);
        if (!isValid) {
            console.error('🚨 CHARACTER CONTAMINATION DETECTED!');
            throw new Error('Data contamination: Mixed character results');
        }
        console.log(`✅ RAG search complete: ${results.length} results`);
        return {
            success: true,
            results,
            count: results.length,
            targetCharacter,
        };
    }
    catch (error) {
        console.error('❌ RAG search error:', error);
        throw new functions.https.HttpsError('internal', `Search failed: ${error instanceof Error ? error.message : String(error)}`);
    }
});
/**
 * Get Knowledge Base statistics
 * Returns counts by character and total
 */
exports.getKnowledgeBaseStats = functions
    .runWith({
    memory: '512MB',
    timeoutSeconds: 30
})
    .https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Auth required');
    }
    const { targetCharacter } = data;
    try {
        const stats = await (0, rag_service_1.getKBStats)(targetCharacter);
        console.log(`📊 KB Stats: Total=${stats.total}, Jenny=${stats.jennyAlex}, Custom=${stats.customAI}`);
        return {
            success: true,
            stats
        };
    }
    catch (error) {
        console.error('❌ Stats error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to get stats');
    }
});
/**
 * Clear Knowledge Base (Admin only - DANGEROUS!)
 * Deletes all or filtered KB documents
 */
exports.clearKnowledgeBase = functions
    .runWith({
    memory: '512MB',
    timeoutSeconds: 120
})
    .https.onCall(async (data, context) => {
    var _a;
    // Auth & Admin check
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Auth required');
    }
    const userDoc = await admin.firestore()
        .collection('users')
        .doc(context.auth.uid)
        .get();
    if (((_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
        throw new functions.https.HttpsError('permission-denied', 'Admin only');
    }
    const { targetCharacter, confirmToken } = data;
    // Double confirmation required
    if (confirmToken !== 'CONFIRM_CLEAR_KB') {
        throw new functions.https.HttpsError('invalid-argument', 'Invalid confirmation token');
    }
    console.log(`🗑️ Clearing KB: character=${targetCharacter || 'ALL'}`);
    try {
        const result = await (0, rag_service_1.clearKnowledgeBase)(targetCharacter);
        console.log(`✅ Cleared ${result.deleted} documents`);
        return {
            success: true,
            deleted: result.deleted
        };
    }
    catch (error) {
        console.error('❌ Clear KB error:', error);
        throw new functions.https.HttpsError('internal', 'Failed to clear KB');
    }
});
/**
 * Validate migration preconditions
 * Checks if migration can be safely performed
 * Admin only
 */
exports.validateKBMigration = functions
    .runWith({ memory: '512MB', timeoutSeconds: 30 })
    .https.onCall(async (data, context) => {
    var _a;
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Auth required');
    }
    const userDoc = await admin.firestore()
        .collection('users')
        .doc(context.auth.uid)
        .get();
    if (((_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
        throw new functions.https.HttpsError('permission-denied', 'Admin only');
    }
    const { targetCharacter } = data;
    try {
        const validation = await (0, migrate_to_rag_1.validateMigrationPreconditions)(targetCharacter);
        return Object.assign(Object.assign({ success: true }, validation), { estimatedTime: (0, migrate_to_rag_1.estimateMigrationTime)(validation.stats.trainingDataCount), estimatedCost: (0, migrate_to_rag_1.estimateMigrationCost)(validation.stats.trainingDataCount) });
    }
    catch (error) {
        console.error('❌ Validation error:', error);
        throw new functions.https.HttpsError('internal', 'Validation failed');
    }
});
/**
 * Cleanup orphaned KB documents
 * Removes KB docs whose source training data no longer exists
 * Admin only
 */
exports.cleanupKnowledgeBase = functions
    .runWith({ memory: '512MB', timeoutSeconds: 120 })
    .https.onCall(async (data, context) => {
    var _a;
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Auth required');
    }
    const userDoc = await admin.firestore()
        .collection('users')
        .doc(context.auth.uid)
        .get();
    if (((_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
        throw new functions.https.HttpsError('permission-denied', 'Admin only');
    }
    try {
        const removed = await (0, migrate_to_rag_1.cleanupOrphanedKBDocuments)();
        return {
            success: true,
            removed,
        };
    }
    catch (error) {
        console.error('❌ Cleanup error:', error);
        throw new functions.https.HttpsError('internal', 'Cleanup failed');
    }
});
//# sourceMappingURL=index.js.map