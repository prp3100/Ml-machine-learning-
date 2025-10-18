"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.smartRouter = void 0;
const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
const google_vertexai_1 = require("@langchain/google-vertexai");
const chains_1 = require("langchain/chains");
const langchain_memory_1 = require("./langchain_memory");
const complexity_analyzer_1 = require("./complexity_analyzer");
const thai_nlp_service_1 = require("./thai_nlp_service");
const rag_service_1 = require("./rag_service");
/**
 * Production Vertex AI Implementation for 100,000 users
 * Using Firebase Admin SDK for authentication
 * Supports gemini-2.0-flash model with auto-scaling
 * Enhanced with LangChain for automatic conversation memory management
 */
/**
 * Smart Router Function - Main entry point for AI requests
 * Handles routing, rate limiting, caching, and model selection
 */
exports.smartRouter = functions
    .runWith({
    memory: '1GB',
    timeoutSeconds: 540,
})
    .https.onRequest(async (req, res) => {
    var _a;
    try {
        console.log('🚀 Smart Router: Processing request...');
        // CORS headers
        res.set('Access-Control-Allow-Origin', '*');
        res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        if (req.method === 'OPTIONS') {
            res.status(204).send('');
            return;
        }
        if (req.method !== 'POST') {
            res.status(405).json({ error: 'Method not allowed' });
            return;
        }
        // Verify authentication
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.status(401).json({ error: 'Unauthorized - Missing or invalid token' });
            return;
        }
        const idToken = authHeader.split('Bearer ')[1];
        let decodedToken;
        try {
            decodedToken = await admin.auth().verifyIdToken(idToken);
        }
        catch (error) {
            console.error('Token verification failed:', error);
            res.status(401).json({ error: 'Unauthorized - Invalid token' });
            return;
        }
        const userId = decodedToken.uid;
        const { message, conversationHistory, systemPrompt, aiSettings, conversationId, useLangChain = true, 
        // RAG parameters
        useRAG = false, ragCharacter = null, // 'jenny_alex', 'custom_ai', or 'wealthy_huffington'
        ragTopK = 5, ragThreshold = 0.7, } = req.body;
        // Validate request
        if (!message || typeof message !== 'string') {
            res.status(400).json({ error: 'Invalid request - message is required' });
            return;
        }
        console.log(`📝 Processing request for user: ${userId}`);
        // Step 1: Check rate limiting
        const rateLimitResult = await checkRateLimit(userId);
        if (!rateLimitResult.allowed) {
            res.status(429).json({
                error: 'Rate limit exceeded',
                details: rateLimitResult,
            });
            return;
        }
        // Step 2: Generate cache key
        const cacheKey = generateCacheKey(message, conversationHistory, systemPrompt, aiSettings);
        // Step 3: Check cache
        const cachedResponse = await getCachedResponse(cacheKey);
        if (cachedResponse) {
            console.log('💾 Returning cached response');
            res.status(200).json({
                success: true,
                content: cachedResponse.content,
                model: cachedResponse.model,
                fromCache: true,
                tokensUsed: cachedResponse.tokensUsed,
                timestamp: new Date().toISOString(),
            });
            return;
        }
        // Step 3.5: RAG Search (if enabled)
        let ragContext = null;
        let ragResults = [];
        if (useRAG && ragCharacter) {
            // Validate RAG character
            const validCharacters = ['jenny_alex', 'custom_ai', 'wealthy_huffington'];
            if (!validCharacters.includes(ragCharacter)) {
                console.error(`❌ Invalid RAG character: ${ragCharacter}`);
                res.status(400).json({
                    error: 'Invalid RAG character',
                    message: `RAG character must be one of: ${validCharacters.join(', ')}`,
                    validCharacters,
                });
                return;
            }
            try {
                console.log(`🔍 RAG Search enabled for character: ${ragCharacter}`);
                ragResults = await (0, rag_service_1.searchKnowledgeBase)(message, {
                    targetCharacter: ragCharacter,
                    topK: ragTopK,
                    similarityThreshold: ragThreshold,
                });
                if (ragResults.length > 0) {
                    console.log(`✅ Found ${ragResults.length} relevant KB documents`);
                    // Build RAG context string
                    ragContext = '📚 ข้อมูลที่เกี่ยวข้องจาก Knowledge Base:\n\n';
                    ragResults.forEach((result, index) => {
                        ragContext += `[${index + 1}] (ความคล้าย: ${(result.similarity * 100).toFixed(1)}%)\n`;
                        ragContext += `คำถาม: ${result.metadata.input}\n`;
                        ragContext += `คำตอบ: ${result.metadata.output}\n`;
                        if (result.metadata.instruction) {
                            ragContext += `คำแนะนำ: ${result.metadata.instruction}\n`;
                        }
                        ragContext += '\n';
                    });
                    ragContext += '💡 กรุณาใช้ข้อมูลเหล่านี้เป็นแนวทางในการตอบคำถาม\n';
                    ragContext += '⚠️ หากข้อมูลข้างต้นไม่เพียงพอ ให้ใช้ความรู้ทั่วไปของคุณเพิ่มเติม\n\n';
                    console.log(`📝 RAG context built: ${ragContext.length} characters`);
                }
                else {
                    console.log('⚠️ No relevant KB documents found');
                }
            }
            catch (ragError) {
                console.error('❌ RAG search failed:', ragError);
                // Don't fail the request if RAG fails, just continue without it
                ragContext = null;
                ragResults = [];
            }
        }
        // Step 4: Select model (using gemini-2.0-flash for now)
        const selectedModel = selectModel(message, aiSettings);
        console.log(`🤖 Selected model: ${selectedModel}`);
        // Step 5: Call Vertex AI (with LangChain if enabled)
        const aiResponse = useLangChain && conversationId
            ? await callVertexAIWithLangChain({
                model: selectedModel,
                message,
                userId,
                conversationId,
                conversationHistory,
                systemPrompt,
                aiSettings,
                ragContext, // ← Inject RAG context
            })
            : await callVertexAI({
                model: selectedModel,
                message,
                conversationHistory,
                systemPrompt,
                aiSettings,
                ragContext, // ← Inject RAG context
            });
        // Step 6: Cache response
        await cacheResponse(cacheKey, {
            content: aiResponse.content,
            model: selectedModel,
            tokensUsed: aiResponse.tokensUsed,
        });
        // Step 7: Analyze sentiment (Thai NLP)
        let analysis;
        try {
            const sentiment = (0, thai_nlp_service_1.analyzeSentiment)([message]);
            const keywords = (0, thai_nlp_service_1.extractKeywords)(message, 5);
            const tokenization = (0, thai_nlp_service_1.tokenizeThaiText)(message);
            analysis = {
                sentiment: sentiment.overall.mood,
                sentimentConfidence: ((_a = sentiment.sentiments[0]) === null || _a === void 0 ? void 0 : _a.confidence) || 0,
                recommendation: sentiment.overall.recommendation,
                keywords: keywords.map(k => k.term),
                tokenCount: tokenization.tokenCount,
            };
            console.log(`🎭 Sentiment: ${sentiment.overall.mood}, Keywords: ${keywords.map(k => k.term).join(', ')}`);
        }
        catch (nlpError) {
            console.warn('⚠️ NLP analysis failed:', nlpError);
            analysis = null; // Optional, won't break if NLP fails
        }
        // Step 8: Log usage
        await logUsage(userId, Object.assign({ model: selectedModel, tokensUsed: aiResponse.tokensUsed, fromCache: false }, (analysis && { sentiment: analysis.sentiment })));
        console.log('✅ Smart Router: Request processed successfully');
        res.status(200).json(Object.assign(Object.assign({ success: true, content: aiResponse.content, model: selectedModel, fromCache: false, tokensUsed: aiResponse.tokensUsed, timestamp: new Date().toISOString() }, (analysis && { analysis })), (useRAG && {
            rag: {
                used: ragResults.length > 0,
                sourcesCount: ragResults.length,
                sources: ragResults.map(r => ({
                    id: r.id,
                    similarity: r.similarity,
                    category: r.metadata.category,
                    difficulty: r.metadata.difficulty,
                })),
                character: ragCharacter,
            }
        })));
    }
    catch (error) {
        console.error('❌ Smart Router Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error instanceof Error ? error.message : String(error),
        });
    }
});
/**
 * Check rate limiting for user
 * ✅ UPDATED: Use nested collection structure users/{userId}/usage_logs/{date}
 */
async function checkRateLimit(userId) {
    const db = admin.firestore();
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    // ✅ NEW: Use nested collection users/{userId}/usage_logs/{date}
    const docRef = db
        .collection('users')
        .doc(userId)
        .collection('usage_logs')
        .doc(today);
    return await db.runTransaction(async (transaction) => {
        const doc = await transaction.get(docRef);
        const dailyLimit = 80;
        if (!doc.exists) {
            // First request of the day
            transaction.set(docRef, {
                userId,
                date: today,
                requestCount: 1,
                lastRequest: admin.firestore.FieldValue.serverTimestamp(),
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            return { allowed: true, remainingRequests: dailyLimit - 1 };
        }
        else {
            const data = doc.data();
            const requestCount = data.requestCount || 0;
            if (requestCount < dailyLimit) {
                transaction.update(docRef, {
                    requestCount: admin.firestore.FieldValue.increment(1),
                    lastRequest: admin.firestore.FieldValue.serverTimestamp(),
                });
                return { allowed: true, remainingRequests: dailyLimit - (requestCount + 1) };
            }
            else {
                return { allowed: false, remainingRequests: 0 };
            }
        }
    });
}
/**
 * Generate cache key for request
 */
function generateCacheKey(message, conversationHistory, systemPrompt, aiSettings) {
    const crypto = require('crypto');
    const data = JSON.stringify({
        message,
        conversationHistory,
        systemPrompt,
        aiSettings,
    });
    return crypto.createHash('sha256').update(data).digest('hex');
}
/**
 * Get cached response
 */
async function getCachedResponse(cacheKey) {
    const db = admin.firestore();
    const doc = await db.collection('response_cache').doc(cacheKey).get();
    if (!doc.exists) {
        return null;
    }
    const data = doc.data();
    const createdAt = data.createdAt.toDate();
    const ttl = data.ttl || 3600; // 1 hour default
    // Check if cache is expired
    if (Date.now() - createdAt.getTime() > ttl * 1000) {
        await doc.ref.delete(); // Delete expired cache
        return null;
    }
    return data;
}
/**
 * Cache response
 */
async function cacheResponse(cacheKey, response) {
    const db = admin.firestore();
    await db.collection('response_cache').doc(cacheKey).set(Object.assign(Object.assign({}, response), { createdAt: admin.firestore.FieldValue.serverTimestamp(), ttl: 3600 }));
}
/**
 * Select model based on request characteristics
 */
function selectModel(message, aiSettings) {
    // For now, always use gemini-2.0-flash as requested
    // TODO: Enable complexity-based selection in future
    if (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.preferredModel) {
        return aiSettings.preferredModel;
    }
    return 'gemini-2.0-flash';
}
/**
 * Call Vertex AI API with retry logic and error handling
 * Production-ready implementation for 100K users
 */
async function callVertexAI(params) {
    var _a, _b, _c, _d, _e;
    const { message, conversationHistory, systemPrompt, aiSettings, ragContext } = params;
    const maxRetries = 3;
    let lastError;
    // Get access token using Firebase Admin SDK
    const accessToken = await admin.credential.applicationDefault().getAccessToken();
    const bearerToken = accessToken.access_token;
    // Analyze complexity and get dynamic token limit
    const complexity = (0, complexity_analyzer_1.analyzeComplexity)(message);
    console.log(`📊 Complexity Analysis: ${complexity.level} (score: ${complexity.score})`);
    console.log(`🎯 Target: ${complexity.targetChars} chars, maxTokens: ${complexity.maxTokens}`);
    // Build the prompt
    let fullPrompt = '';
    // Add system prompt if provided
    if (systemPrompt) {
        fullPrompt += `${systemPrompt}\n\n`;
    }
    // Add RAG context if provided
    if (ragContext) {
        fullPrompt += `${ragContext}\n`;
        console.log('📚 RAG context injected into prompt');
    }
    // Add greeting control instructions based on conversation history
    const isFirstMessage = !conversationHistory || conversationHistory.length === 0;
    const isNewChat = message.toLowerCase().includes('new chat') || message.toLowerCase().includes('เริ่มใหม่');
    const isTrain = message.toLowerCase().includes('train') || message.toLowerCase().includes('เทรน');
    fullPrompt += '📝 คำแนะนำการทักทาย:\n';
    if (isFirstMessage || isNewChat || isTrain) {
        fullPrompt += '- นี่คือข้อความแรกของการสนทนา กรุณาทักทายด้วย "สวัสดีครับ!"\n';
        fullPrompt += '- หลังจากทักทายแล้ว ให้ตอบคำถามโดยตรง\n';
    }
    else {
        fullPrompt += '- นี่ไม่ใช่ข้อความแรกของการสนทนา ห้ามทักทาย\n';
        fullPrompt += '- ตอบโดยตรงโดยไม่ใช้คำทักทายใดๆ\n';
    }
    fullPrompt += '- ใช้รูปแบบการตอบที่กระชับและตรงประเด็น\n';
    fullPrompt += '- ห้ามใช้ code blocks (```) หรือ markdown formatting\n';
    fullPrompt += '- ตอบเป็นข้อความธรรมดาที่อ่านง่าย\n\n';
    // Debug logging
    console.log(`🎭 Greeting Control: isFirstMessage=${isFirstMessage}, isNewChat=${isNewChat}, isTrain=${isTrain}`);
    console.log(`📊 Conversation History Length: ${(conversationHistory === null || conversationHistory === void 0 ? void 0 : conversationHistory.length) || 0}`);
    // ADD: Response length instructions based on complexity
    fullPrompt += '📏 คำแนะนำความยาวคำตอบ:\n';
    switch (complexity.level) {
        case 'low':
            fullPrompt += '- ตอบแบบกระชับและตรงประเด็น\n';
            fullPrompt += '- ใช้ความยาว 1200-1500 ตัวอักษร (300-400 คำ)\n';
            fullPrompt += '- เน้นข้อมูลสำคัญที่สุดเท่านั้น\n';
            fullPrompt += '- ใช้ตารางหรือรายการเมื่อเหมาะสม\n';
            break;
        case 'medium':
            fullPrompt += '- ตอบแบบละเอียดพอสมควร\n';
            fullPrompt += '- ใช้ความยาว 2000-3000 ตัวอักษร (500-700 คำ)\n';
            fullPrompt += '- ให้รายละเอียดที่เพียงพอต่อความเข้าใจ\n';
            fullPrompt += '- ใช้ตารางเปรียบเทียบเมื่อจำเป็น\n';
            break;
        case 'high':
            fullPrompt += '- ตอบแบบละเอียดครบถ้วน\n';
            fullPrompt += '- ใช้ความยาว 4000-6000 ตัวอักษร (1000-1500 คำ)\n';
            fullPrompt += '- ให้ข้อมูลลึกซึ้งและตัวอย่างหลากหลาย\n';
            fullPrompt += '- ใช้ตาราง, รายการ, และตัวอย่างโค้ดเมื่อเหมาะสม\n';
            break;
    }
    fullPrompt += '\n';
    // Add conversation history if provided
    if (conversationHistory && conversationHistory.length > 0) {
        const historyText = conversationHistory
            .map((msg) => `${msg.role || 'user'}: ${msg.content}`)
            .join('\n');
        fullPrompt += `${historyText}\n\n`;
    }
    // Add current message
    fullPrompt += message;
    console.log(`🤖 Calling Vertex AI with model: ${params.model}`);
    console.log(`📝 Prompt length: ${fullPrompt.length} characters`);
    // Retry logic with exponential backoff
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const startTime = Date.now();
            // Vertex AI API endpoint
            const projectId = 'deeptutor-ai-2025';
            const location = 'us-central1';
            const modelName = params.model;
            const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${modelName}:generateContent`;
            // Request body
            const requestBody = {
                contents: [{
                        role: 'user',
                        parts: [{
                                text: fullPrompt
                            }]
                    }],
                generationConfig: {
                    maxOutputTokens: (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.maxTokens) || complexity.maxTokens,
                    temperature: (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.temperature) || 0.7,
                    topP: (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.topP) || 0.95,
                    topK: (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.topK) || 40,
                },
                safetySettings: [
                    {
                        category: 'HARM_CATEGORY_HATE_SPEECH',
                        threshold: 'BLOCK_MEDIUM_AND_ABOVE'
                    },
                    {
                        category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
                        threshold: 'BLOCK_MEDIUM_AND_ABOVE'
                    },
                    {
                        category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
                        threshold: 'BLOCK_MEDIUM_AND_ABOVE'
                    },
                    {
                        category: 'HARM_CATEGORY_HARASSMENT',
                        threshold: 'BLOCK_MEDIUM_AND_ABOVE'
                    }
                ]
            };
            // Make API call
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${bearerToken}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody),
            });
            const responseTime = Date.now() - startTime;
            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Vertex AI API error (${response.status}): ${errorText}`);
            }
            const result = await response.json();
            // Extract content
            let content = (_e = (_d = (_c = (_b = (_a = result.candidates) === null || _a === void 0 ? void 0 : _a[0]) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c.parts) === null || _d === void 0 ? void 0 : _d[0]) === null || _e === void 0 ? void 0 : _e.text;
            if (!content) {
                throw new Error('No content in Vertex AI response');
            }
            // Post-process: Remove code blocks and markdown formatting
            content = content
                .replace(/```[\s\S]*?```/g, '') // Remove code blocks
                .replace(/`[^`]*`/g, '') // Remove inline code
                .replace(/\*\*([^*]+)\*\*/g, '$1') // Remove bold formatting
                .replace(/\*([^*]+)\*/g, '$1') // Remove italic formatting
                .replace(/#{1,6}\s+/g, '') // Remove headers
                .replace(/^\s*[-*+]\s+/gm, '') // Remove list markers
                .replace(/^\s*\d+\.\s+/gm, '') // Remove numbered list markers
                .replace(/\n{3,}/g, '\n\n') // Remove excessive line breaks
                .trim();
            // Calculate token usage (rough estimation)
            const inputTokens = Math.ceil(fullPrompt.length / 4);
            const outputTokens = Math.ceil(content.length / 4);
            const tokensUsed = inputTokens + outputTokens;
            console.log(`✅ Vertex AI response received (${responseTime}ms, ${tokensUsed} tokens)`);
            return {
                content,
                tokensUsed,
            };
        }
        catch (error) {
            lastError = error;
            console.error(`❌ Vertex AI attempt ${attempt}/${maxRetries} failed:`, error);
            if (attempt < maxRetries) {
                // Exponential backoff: 1s, 2s, 4s
                const delay = Math.pow(2, attempt - 1) * 1000;
                console.log(`⏳ Retrying in ${delay}ms...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }
    // All retries failed
    console.error('❌ All Vertex AI retry attempts failed');
    throw new Error(`Vertex AI API call failed after ${maxRetries} attempts: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}
/**
 * Call Vertex AI with LangChain integration
 * Provides automatic memory management and conversation context
 */
async function callVertexAIWithLangChain(params) {
    const { message, userId, conversationId, conversationHistory, systemPrompt, aiSettings, ragContext } = params;
    console.log('🦜 Using LangChain for conversation management');
    try {
        // Initialize Vertex AI model with LangChain
        const model = new google_vertexai_1.ChatVertexAI({
            model: params.model,
            temperature: (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.temperature) || 0.7,
            maxOutputTokens: (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.maxTokens) || 8192,
            topP: (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.topP) || 0.95,
            topK: (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.topK) || 40,
        });
        let memory;
        // Load or create memory
        if (conversationId) {
            // Load existing memory from Firestore
            memory = await (0, langchain_memory_1.loadMemoryFromFirestore)(userId, conversationId);
            console.log('✅ Loaded memory from Firestore');
        }
        else if (conversationHistory && conversationHistory.length > 0) {
            // Create memory from provided history (backward compatibility)
            memory = await (0, langchain_memory_1.createMemoryFromHistory)(conversationHistory);
            console.log('✅ Created memory from conversation history');
        }
        else {
            // Create new empty memory
            const { BufferMemory } = require('langchain/memory');
            memory = new BufferMemory({
                returnMessages: true,
                memoryKey: 'chat_history',
            });
            console.log('✅ Created new empty memory');
        }
        // Check if we should upgrade to summary memory
        const messages = await memory.chatHistory.getMessages();
        const estimatedTokens = Math.ceil(messages.reduce((sum, msg) => sum + msg.content.length, 0) / 4);
        if ((0, langchain_memory_1.shouldUpgradeToSummary)(messages.length, estimatedTokens)) {
            console.log('📊 Upgrading to ConversationSummaryMemory...');
            memory = await (0, langchain_memory_1.upgradeToSummaryMemory)(memory);
        }
        // Create conversation chain with system prompt
        let promptPrefix = systemPrompt || '';
        if (!promptPrefix && (aiSettings === null || aiSettings === void 0 ? void 0 : aiSettings.customPrompts)) {
            const customPromptsArray = Array.isArray(aiSettings.customPrompts)
                ? aiSettings.customPrompts
                : [];
            promptPrefix = customPromptsArray.join('\n');
        }
        // Add RAG context to prompt if provided
        if (ragContext) {
            promptPrefix += `\n\n${ragContext}`;
            console.log('📚 RAG context injected into LangChain prompt');
        }
        const chain = new chains_1.ConversationChain({
            llm: model,
            memory: memory,
            verbose: false,
        });
        // Add system prompt if provided
        const fullMessage = promptPrefix ? `${promptPrefix}\n\n${message}` : message;
        // Generate response
        const startTime = Date.now();
        const response = await chain.call({ input: fullMessage });
        const responseTime = Date.now() - startTime;
        const content = response.response;
        // Calculate token usage
        const inputTokens = Math.ceil(fullMessage.length / 4);
        const outputTokens = Math.ceil(content.length / 4);
        const tokensUsed = inputTokens + outputTokens;
        console.log(`✅ LangChain response received (${responseTime}ms, ${tokensUsed} tokens)`);
        // Save memory back to Firestore if we have a conversationId
        if (conversationId) {
            await (0, langchain_memory_1.saveMemoryToFirestore)(userId, conversationId, memory);
            console.log('💾 Saved memory to Firestore');
        }
        return {
            content,
            tokensUsed,
        };
    }
    catch (error) {
        console.error('❌ LangChain error:', error);
        // Fallback to original implementation
        console.log('⚠️ Falling back to original callVertexAI implementation');
        return await callVertexAI(params);
    }
}
/**
 * Log usage statistics
 * ✅ UPDATED: Also log to user-specific usage_logs subcollection
 */
async function logUsage(userId, usage) {
    const db = admin.firestore();
    // Log to general user_usage collection (existing)
    await db.collection('user_usage').add(Object.assign(Object.assign({ userId }, usage), { timestamp: admin.firestore.FieldValue.serverTimestamp() }));
    // ✅ NEW: Also increment daily usage count in nested structure
    const today = new Date().toISOString().split('T')[0];
    const usageLogRef = db
        .collection('users')
        .doc(userId)
        .collection('usage_logs')
        .doc(today);
    try {
        await db.runTransaction(async (transaction) => {
            const doc = await transaction.get(usageLogRef);
            if (doc.exists) {
                // Update existing usage log
                transaction.update(usageLogRef, {
                    lastRequest: admin.firestore.FieldValue.serverTimestamp(),
                });
            }
            // Note: We don't create new usage logs here as that's handled by checkRateLimit
        });
    }
    catch (error) {
        console.warn('⚠️ Failed to update usage log in nested structure:', error);
        // Don't throw error to avoid breaking the main flow
    }
}
//# sourceMappingURL=smart_router.js.map