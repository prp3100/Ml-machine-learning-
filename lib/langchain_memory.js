"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMemoryStats = exports.clearMemory = exports.upgradeToSummaryMemory = exports.shouldUpgradeToSummary = exports.createMemoryFromHistory = exports.saveMemoryToFirestore = exports.loadMemoryFromFirestore = void 0;
const admin = require("firebase-admin");
const memory_1 = require("langchain/memory");
const google_vertexai_1 = require("@langchain/google-vertexai");
const messages_1 = require("@langchain/core/messages");
/**
 * LangChain Memory Management for DeepTutor
 * Handles conversation memory persistence to/from Firestore
 */
const db = admin.firestore();
// Memory type configuration
const BUFFER_MEMORY_THRESHOLD = 10; // Switch to summary after 10 messages
const MAX_TOKENS_BEFORE_SUMMARY = 2000; // Approximate token limit before summarizing
/**
 * Load conversation memory from Firestore
 * Automatically chooses between BufferMemory and ConversationSummaryMemory
 */
async function loadMemoryFromFirestore(userId, conversationId) {
    try {
        // Get conversation document
        const conversationRef = db
            .collection('users')
            .doc(userId)
            .collection('conversations')
            .doc(conversationId);
        const conversationDoc = await conversationRef.get();
        if (!conversationDoc.exists) {
            console.log(`Creating new memory for conversation ${conversationId}`);
            return new memory_1.BufferMemory({
                returnMessages: true,
                memoryKey: 'chat_history',
            });
        }
        const data = conversationDoc.data();
        const memoryConfig = data === null || data === void 0 ? void 0 : data.memory;
        if (!memoryConfig) {
            // No memory config exists, create new BufferMemory
            console.log(`No memory config found for ${conversationId}, creating new`);
            return new memory_1.BufferMemory({
                returnMessages: true,
                memoryKey: 'chat_history',
            });
        }
        // Determine which memory type to use
        const shouldUseSummary = memoryConfig.messageCount > BUFFER_MEMORY_THRESHOLD ||
            memoryConfig.type === 'summary';
        if (shouldUseSummary) {
            console.log(`Loading ConversationSummaryMemory for ${conversationId}`);
            return await loadSummaryMemory(memoryConfig);
        }
        else {
            console.log(`Loading BufferMemory for ${conversationId}`);
            return await loadBufferMemory(memoryConfig);
        }
    }
    catch (error) {
        console.error('Error loading memory from Firestore:', error);
        // Fallback to new BufferMemory on error
        return new memory_1.BufferMemory({
            returnMessages: true,
            memoryKey: 'chat_history',
        });
    }
}
exports.loadMemoryFromFirestore = loadMemoryFromFirestore;
/**
 * Load BufferMemory from stored data
 */
async function loadBufferMemory(config) {
    var _a;
    const memory = new memory_1.BufferMemory({
        returnMessages: true,
        memoryKey: 'chat_history',
    });
    // Restore messages
    if (((_a = config.data) === null || _a === void 0 ? void 0 : _a.messages) && Array.isArray(config.data.messages)) {
        for (const msg of config.data.messages) {
            const message = msg.type === 'human'
                ? new messages_1.HumanMessage(msg.content)
                : new messages_1.AIMessage(msg.content);
            await memory.chatHistory.addMessage(message);
        }
    }
    return memory;
}
/**
 * Load ConversationSummaryMemory from stored data
 */
async function loadSummaryMemory(config) {
    var _a, _b;
    // Initialize Vertex AI model for summarization
    const llm = new google_vertexai_1.ChatVertexAI({
        model: 'gemini-2.0-flash',
        temperature: 0.3,
        maxOutputTokens: 1024,
    });
    const memory = new memory_1.ConversationSummaryMemory({
        llm: llm,
        memoryKey: 'chat_history',
        returnMessages: true,
    });
    // Restore summary if exists
    if ((_a = config.data) === null || _a === void 0 ? void 0 : _a.summary) {
        // Load existing summary and recent messages
        await memory.saveContext({ input: '[Previous conversation summary]' }, { output: config.data.summary });
    }
    // Restore recent messages
    if (((_b = config.data) === null || _b === void 0 ? void 0 : _b.recentMessages) && Array.isArray(config.data.recentMessages)) {
        for (const msg of config.data.recentMessages) {
            const message = msg.type === 'human'
                ? new messages_1.HumanMessage(msg.content)
                : new messages_1.AIMessage(msg.content);
            await memory.chatHistory.addMessage(message);
        }
    }
    return memory;
}
/**
 * Save conversation memory to Firestore
 */
async function saveMemoryToFirestore(userId, conversationId, memory) {
    try {
        const conversationRef = db
            .collection('users')
            .doc(userId)
            .collection('conversations')
            .doc(conversationId);
        // Get messages from memory
        const messages = await memory.chatHistory.getMessages();
        const messageCount = messages.length;
        // Determine memory type
        const isSummaryMemory = memory instanceof memory_1.ConversationSummaryMemory;
        if (isSummaryMemory) {
            // Save as ConversationSummaryMemory
            const summaryMemory = memory;
            // Get summary (if exists)
            let summary = '';
            try {
                const memoryVars = await summaryMemory.loadMemoryVariables({});
                summary = memoryVars.chat_history || '';
            }
            catch (e) {
                console.warn('Could not load summary:', e);
            }
            // Keep only recent messages (last 5)
            const recentMessages = messages.slice(-5).map((msg) => ({
                type: msg._getType() === 'human' ? 'human' : 'ai',
                content: msg.content,
                timestamp: new Date().toISOString(),
            }));
            await conversationRef.set({
                memory: {
                    type: 'summary',
                    data: {
                        summary: summary,
                        recentMessages: recentMessages,
                    },
                    messageCount: messageCount,
                    lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
                },
                lastMessageAt: admin.firestore.FieldValue.serverTimestamp(),
            }, { merge: true });
            console.log(`Saved ConversationSummaryMemory for ${conversationId} (${messageCount} messages)`);
        }
        else {
            // Save as BufferMemory
            const allMessages = messages.map((msg) => ({
                type: msg._getType() === 'human' ? 'human' : 'ai',
                content: msg.content,
                timestamp: new Date().toISOString(),
            }));
            await conversationRef.set({
                memory: {
                    type: 'buffer',
                    data: {
                        messages: allMessages,
                    },
                    messageCount: messageCount,
                    lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
                },
                lastMessageAt: admin.firestore.FieldValue.serverTimestamp(),
            }, { merge: true });
            console.log(`Saved BufferMemory for ${conversationId} (${messageCount} messages)`);
        }
    }
    catch (error) {
        console.error('Error saving memory to Firestore:', error);
        throw error;
    }
}
exports.saveMemoryToFirestore = saveMemoryToFirestore;
/**
 * Create memory from existing conversation history
 * Used for backward compatibility with existing conversations
 */
async function createMemoryFromHistory(conversationHistory) {
    const memory = new memory_1.BufferMemory({
        returnMessages: true,
        memoryKey: 'chat_history',
    });
    // Load history into memory
    for (const msg of conversationHistory) {
        const message = msg.role === 'user' || msg.role === 'human'
            ? new messages_1.HumanMessage(msg.content)
            : new messages_1.AIMessage(msg.content);
        await memory.chatHistory.addMessage(message);
    }
    return memory;
}
exports.createMemoryFromHistory = createMemoryFromHistory;
/**
 * Check if conversation should upgrade to summary memory
 */
function shouldUpgradeToSummary(messageCount, estimatedTokens) {
    return (messageCount > BUFFER_MEMORY_THRESHOLD ||
        estimatedTokens > MAX_TOKENS_BEFORE_SUMMARY);
}
exports.shouldUpgradeToSummary = shouldUpgradeToSummary;
/**
 * Upgrade BufferMemory to ConversationSummaryMemory
 */
async function upgradeToSummaryMemory(bufferMemory) {
    console.log('Upgrading BufferMemory to ConversationSummaryMemory...');
    // Initialize Vertex AI model for summarization
    const llm = new google_vertexai_1.ChatVertexAI({
        model: 'gemini-2.0-flash',
        temperature: 0.3,
        maxOutputTokens: 1024,
    });
    const summaryMemory = new memory_1.ConversationSummaryMemory({
        llm: llm,
        memoryKey: 'chat_history',
        returnMessages: true,
    });
    // Get all messages from buffer
    const messages = await bufferMemory.chatHistory.getMessages();
    // Add messages to summary memory (will auto-summarize)
    for (const message of messages) {
        await summaryMemory.chatHistory.addMessage(message);
    }
    console.log('Successfully upgraded to ConversationSummaryMemory');
    return summaryMemory;
}
exports.upgradeToSummaryMemory = upgradeToSummaryMemory;
/**
 * Clear conversation memory
 */
async function clearMemory(userId, conversationId) {
    try {
        const conversationRef = db
            .collection('users')
            .doc(userId)
            .collection('conversations')
            .doc(conversationId);
        await conversationRef.update({
            memory: admin.firestore.FieldValue.delete(),
        });
        console.log(`Cleared memory for conversation ${conversationId}`);
    }
    catch (error) {
        console.error('Error clearing memory:', error);
        throw error;
    }
}
exports.clearMemory = clearMemory;
/**
 * Get memory statistics
 */
async function getMemoryStats(userId, conversationId) {
    try {
        const conversationRef = db
            .collection('users')
            .doc(userId)
            .collection('conversations')
            .doc(conversationId);
        const doc = await conversationRef.get();
        const data = doc.data();
        const memoryConfig = data === null || data === void 0 ? void 0 : data.memory;
        if (!memoryConfig) {
            return {
                type: 'none',
                messageCount: 0,
                lastUpdated: null,
            };
        }
        return {
            type: memoryConfig.type,
            messageCount: memoryConfig.messageCount || 0,
            lastUpdated: memoryConfig.lastUpdated ? memoryConfig.lastUpdated.toDate() : null,
        };
    }
    catch (error) {
        console.error('Error getting memory stats:', error);
        return {
            type: 'error',
            messageCount: 0,
            lastUpdated: null,
        };
    }
}
exports.getMemoryStats = getMemoryStats;
//# sourceMappingURL=langchain_memory.js.map