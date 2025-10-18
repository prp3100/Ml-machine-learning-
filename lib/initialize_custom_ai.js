"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeCustomAI = void 0;
const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
/**
 * Initialize Custom AI Profile in Firestore
 * This function creates the default Custom AI profile in the custom_ai_profiles collection
 */
// Initialize Firestore
const db = admin.firestore();
exports.initializeCustomAI = functions.https.onRequest(async (req, res) => {
    try {
        // CORS headers
        res.set('Access-Control-Allow-Origin', '*');
        res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        if (req.method === 'OPTIONS') {
            res.status(204).send('');
            return;
        }
        if (req.method !== 'POST') {
            res.status(405).json({ error: 'Method not allowed' });
            return;
        }
        // Verify admin authentication (optional - you can remove this if you want public access)
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const idToken = authHeader.split('Bearer ')[1];
            try {
                const decodedToken = await admin.auth().verifyIdToken(idToken);
                // Check if user is admin (you can customize this logic)
                if (!decodedToken.admin) {
                    res.status(403).json({ error: 'Admin access required' });
                    return;
                }
            }
            catch (error) {
                res.status(401).json({ error: 'Invalid token' });
                return;
            }
        }
        const now = admin.firestore.Timestamp.now();
        // Default Custom AI Profile
        const defaultCustomAI = {
            id: 'custom_ai',
            displayName: 'Custom AI',
            avatar: 'assets/images/ai_default.png',
            description: 'General AI Assistant',
            systemPrompt: 'คุณคือ AI Assistant ที่เป็นมิตรและมีประโยชน์ คุณพร้อมที่จะช่วยเหลือผู้ใช้ในทุกเรื่องที่สามารถช่วยได้ คุณตอบคำถามอย่างชัดเจนและเป็นประโยชน์ คุณใช้ภาษาไทยได้อย่างเป็นธรรมชาติและเหมาะสมกับสถานการณ์ คุณให้คำแนะนำที่เป็นประโยชน์และสร้างสรรค์',
            greetingMessage: 'สวัสดีครับ! ผมคือ AI ผู้ช่วยของคุณ ยินดีที่ได้รู้จักครับ 🤖\n\nผมพร้อมที่จะช่วยเหลือคุณในทุกเรื่องที่สามารถช่วยได้ ไม่ว่าจะเป็นคำถามทั่วไป การทำงาน หรือการเรียน\n\nมีอะไรให้ผมช่วยเหลือบ้างครับ?',
            theme: {
                primaryColor: 0xFF95A5A6,
                secondaryColor: 0xFF3498DB,
                accentColor: 0xFFF8F9FA,
                borderColor: 0xFF95A5A6,
                textColor: 0xFF2C3E50,
            },
            isActive: true,
            createdAt: now,
            updatedAt: now,
        };
        // Initialize Custom AI in Firestore
        await db.collection('custom_ai_profiles').doc('user_custom_ai').set(defaultCustomAI);
        // Return success response
        res.status(200).json({
            success: true,
            message: 'Custom AI profile initialized successfully',
            customAI: {
                id: defaultCustomAI.id,
                displayName: defaultCustomAI.displayName,
                description: defaultCustomAI.description,
            },
        });
    }
    catch (error) {
        console.error('❌ Error initializing Custom AI:', error);
        res.status(500).json({
            success: false,
            error: error instanceof Error ? error.message : String(error),
            errorCode: 'INITIALIZATION_ERROR',
        });
    }
});
//# sourceMappingURL=initialize_custom_ai.js.map