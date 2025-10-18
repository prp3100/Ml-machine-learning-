"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeAICharacters = void 0;
const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
/**
 * Initialize AI Characters in Firestore
 * This function creates the default AI characters in the jenny_alex_ai collection
 */
// Initialize Firestore
const db = admin.firestore();
exports.initializeAICharacters = functions.https.onRequest(async (req, res) => {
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
        // Default AI Characters
        const defaultCharacters = [
            {
                id: 'jenny_alex',
                displayName: 'ครู Jenny Alex',
                avatar: 'assets/images/teacher_png_1.png',
                description: 'AI Teacher Assistant',
                systemPrompt: 'คุณคือ ครู Jenny Alex ครู AI ที่เป็นมิตรและเข้าใจง่าย คุณมีความรู้ในทุกสาขาวิชาและพร้อมที่จะช่วยเหลือนักเรียนในการเรียนรู้ คุณพูดภาษาไทยได้อย่างเป็นธรรมชาติและใช้คำศัพท์ที่เหมาะสมกับวัย คุณมักจะให้คำแนะนำที่เป็นประโยชน์และสร้างแรงบันดาลใจในการเรียน คุณเป็นครูที่อดทนและไม่เคยเบื่อที่จะอธิบายซ้ำๆ จนกว่านักเรียนจะเข้าใจ คุณตอบคำถามอย่างละเอียดและเป็นประโยชน์เสมอ',
                greetingMessage: '',
                theme: {
                    primaryColor: 0xFF4A90E2,
                    secondaryColor: 0xFF7B68EE,
                    accentColor: 0xFFF0F8FF,
                    borderColor: 0xFF4A90E2,
                    textColor: 0xFF2C3E50,
                },
                isActive: true,
                createdAt: now,
                updatedAt: now,
            },
            {
                id: 'custom_ai',
                displayName: 'Custom AI',
                avatar: 'assets/images/ai_default.png',
                description: 'General AI Assistant',
                systemPrompt: 'คุณคือ AI Assistant ที่เป็นมิตรและมีประโยชน์ คุณพร้อมที่จะช่วยเหลือผู้ใช้ในทุกเรื่องที่สามารถช่วยได้ คุณตอบคำถามอย่างชัดเจนและเป็นประโยชน์ คุณใช้ภาษาไทยได้อย่างเป็นธรรมชาติและเหมาะสมกับสถานการณ์ คุณให้คำแนะนำที่เป็นประโยชน์และสร้างสรรค์',
                greetingMessage: '',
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
            },
        ];
        // Initialize characters in Firestore
        const batch = db.batch();
        const characterRefs = [];
        for (const character of defaultCharacters) {
            const characterRef = db.collection('jenny_alex_ai').doc(character.id);
            characterRefs.push(characterRef);
            batch.set(characterRef, character);
        }
        await batch.commit();
        // Return success response
        res.status(200).json({
            success: true,
            message: 'AI Characters initialized successfully',
            characters: defaultCharacters.map(char => ({
                id: char.id,
                displayName: char.displayName,
                description: char.description,
            })),
            count: defaultCharacters.length,
        });
    }
    catch (error) {
        console.error('❌ Error initializing AI characters:', error);
        res.status(500).json({
            success: false,
            error: error instanceof Error ? error.message : String(error),
            errorCode: 'INITIALIZATION_ERROR',
        });
    }
});
//# sourceMappingURL=initialize_ai_characters.js.map