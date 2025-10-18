"use strict";
/**
 * RAG (Retrieval-Augmented Generation) Service
 * Provides semantic search over Knowledge Base using TensorFlow embeddings
 *
 * CRITICAL: Always filter by targetCharacter to prevent data mixing!
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateAllKBDocuments = exports.validateKBDocument = exports.batchIncrementUsage = exports.incrementDocumentUsage = exports.clearKnowledgeBase = exports.getDocumentStats = exports.getKBStats = exports.validateCharacterSeparation = exports.searchKnowledgeBase = void 0;
const admin = require("firebase-admin");
const tensorflow_service_1 = require("./tensorflow_service");
// ============================================================
// MAIN SEARCH FUNCTION
// ============================================================
/**
 * Search Knowledge Base using semantic similarity
 * Returns top K most relevant documents for the query
 *
 * @param query - User's question or search text
 * @param options - Search options including REQUIRED targetCharacter
 * @returns Array of relevant documents sorted by similarity
 */
async function searchKnowledgeBase(query, options) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j;
    const { targetCharacter, topK = 5, similarityThreshold = 0.7, category, difficulty, } = options;
    // VALIDATION: targetCharacter is REQUIRED to prevent data mixing
    if (!targetCharacter) {
        throw new Error('targetCharacter is required for RAG search');
    }
    // Validate targetCharacter value
    if (targetCharacter !== 'jenny_alex' && targetCharacter !== 'custom_ai') {
        throw new Error(`Invalid targetCharacter: ${targetCharacter}. Must be 'jenny_alex' or 'custom_ai'`);
    }
    try {
        console.log(`🔍 RAG Search: character=${targetCharacter}, query="${query.substring(0, 50)}..."`);
        // Step 1: Create embedding for query
        const queryEmbeddingResult = await (0, tensorflow_service_1.getTextEmbedding)(query);
        const queryEmbedding = queryEmbeddingResult.embedding;
        console.log(`✅ Query embedding created (${queryEmbeddingResult.dimension} dimensions)`);
        // Step 2: Query knowledge_base collection with character filter
        const db = admin.firestore();
        let kbQuery = db
            .collection('knowledge_base')
            .where('metadata.targetCharacter', '==', targetCharacter); // ← CRITICAL FILTER!
        // Optional filters
        if (category) {
            kbQuery = kbQuery.where('metadata.category', '==', category);
        }
        if (difficulty) {
            kbQuery = kbQuery.where('metadata.difficulty', '==', difficulty);
        }
        const snapshot = await kbQuery.get();
        console.log(`📊 Found ${snapshot.size} KB documents for ${targetCharacter}`);
        if (snapshot.empty) {
            console.log('⚠️ Knowledge Base is empty for this character');
            return [];
        }
        // Step 3: Calculate similarity scores
        const results = [];
        let validDocs = 0;
        let skippedDocs = 0;
        for (const doc of snapshot.docs) {
            const data = doc.data();
            const docEmbedding = data.embedding;
            // Validate embedding
            if (!docEmbedding || !Array.isArray(docEmbedding)) {
                console.warn(`⚠️ Document ${doc.id} has invalid embedding, skipping`);
                skippedDocs++;
                continue;
            }
            if (docEmbedding.length !== queryEmbedding.length) {
                console.warn(`⚠️ Document ${doc.id} embedding dimension mismatch: ${docEmbedding.length} vs ${queryEmbedding.length}`);
                skippedDocs++;
                continue;
            }
            // Calculate cosine similarity
            const similarity = cosineSimilarity(queryEmbedding, docEmbedding);
            // Only include if above threshold
            if (similarity >= similarityThreshold) {
                results.push({
                    id: doc.id,
                    text: data.text || '',
                    similarity: Math.round(similarity * 1000) / 1000,
                    metadata: {
                        sourceId: ((_a = data.metadata) === null || _a === void 0 ? void 0 : _a.sourceId) || '',
                        targetCharacter: ((_b = data.metadata) === null || _b === void 0 ? void 0 : _b.targetCharacter) || '',
                        category: ((_c = data.metadata) === null || _c === void 0 ? void 0 : _c.category) || '',
                        difficulty: ((_d = data.metadata) === null || _d === void 0 ? void 0 : _d.difficulty) || '',
                        input: ((_e = data.metadata) === null || _e === void 0 ? void 0 : _e.input) || '',
                        output: ((_f = data.metadata) === null || _f === void 0 ? void 0 : _f.output) || '',
                        instruction: ((_g = data.metadata) === null || _g === void 0 ? void 0 : _g.instruction) || '',
                        language: (_h = data.metadata) === null || _h === void 0 ? void 0 : _h.language,
                        tokenCount: (_j = data.metadata) === null || _j === void 0 ? void 0 : _j.tokenCount,
                    },
                });
                validDocs++;
            }
        }
        if (skippedDocs > 0) {
            console.warn(`⚠️ Skipped ${skippedDocs} documents due to invalid embeddings`);
        }
        // Step 4: Sort by similarity (highest first)
        results.sort((a, b) => b.similarity - a.similarity);
        // Step 5: Return top K
        const topResults = results.slice(0, topK);
        console.log(`✅ RAG Search complete: ${topResults.length} relevant docs found (${validDocs} above threshold)`);
        if (topResults.length > 0) {
            console.log(`   Top similarity: ${topResults[0].similarity.toFixed(3)}`);
            console.log(`   Avg similarity: ${(topResults.reduce((sum, r) => sum + r.similarity, 0) / topResults.length).toFixed(3)}`);
        }
        return topResults;
    }
    catch (error) {
        console.error('❌ RAG search error:', error);
        throw new Error(`RAG search failed: ${error instanceof Error ? error.message : String(error)}`);
    }
}
exports.searchKnowledgeBase = searchKnowledgeBase;
// ============================================================
// HELPER FUNCTIONS
// ============================================================
/**
 * Calculate cosine similarity between two vectors
 * Returns value between -1 and 1 (1 = identical, 0 = orthogonal, -1 = opposite)
 *
 * Formula: cos(θ) = (A · B) / (||A|| × ||B||)
 *
 * @param vecA - First vector
 * @param vecB - Second vector
 * @returns Similarity score (-1 to 1)
 */
function cosineSimilarity(vecA, vecB) {
    if (vecA.length !== vecB.length) {
        throw new Error(`Vector length mismatch: ${vecA.length} vs ${vecB.length}`);
    }
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
    }
    // Prevent division by zero
    if (normA === 0 || normB === 0) {
        console.warn('⚠️ Zero vector detected in similarity calculation');
        return 0;
    }
    const similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    // Clamp to [-1, 1] to handle floating point errors
    return Math.max(-1, Math.min(1, similarity));
}
/**
 * Validate character separation in search results
 * Ensures all results are from the expected character
 *
 * @param results - Search results to validate
 * @param expectedCharacter - Expected character ID
 * @returns True if all results match expected character
 */
function validateCharacterSeparation(results, expectedCharacter) {
    if (results.length === 0) {
        return true; // Empty results are valid
    }
    const allMatch = results.every((result) => result.metadata.targetCharacter === expectedCharacter);
    if (!allMatch) {
        console.error('🚨 CHARACTER CONTAMINATION DETECTED!');
        console.error(`   Expected: ${expectedCharacter}`);
        const contaminatedDocs = results.filter(r => r.metadata.targetCharacter !== expectedCharacter);
        console.error(`   Found ${contaminatedDocs.length} contaminated documents:`);
        contaminatedDocs.forEach(doc => {
            console.error(`   - ${doc.id}: ${doc.metadata.targetCharacter}`);
        });
    }
    return allMatch;
}
exports.validateCharacterSeparation = validateCharacterSeparation;
// ============================================================
// STATISTICS FUNCTIONS
// ============================================================
/**
 * Get Knowledge Base statistics
 *
 * @param targetCharacter - Optional filter by character
 * @returns Statistics object
 */
async function getKBStats(targetCharacter) {
    try {
        const db = admin.firestore();
        let query = db.collection('knowledge_base');
        if (targetCharacter) {
            query = query.where('metadata.targetCharacter', '==', targetCharacter);
        }
        const snapshot = await query.get();
        let jennyCount = 0;
        let customCount = 0;
        let wealthyCount = 0;
        let totalSize = 0;
        snapshot.docs.forEach((doc) => {
            var _a;
            const data = doc.data();
            const character = (_a = data.metadata) === null || _a === void 0 ? void 0 : _a.targetCharacter;
            // Count by character
            if (character === 'jenny_alex')
                jennyCount++;
            if (character === 'custom_ai')
                customCount++;
            if (character === 'wealthy_huffington')
                wealthyCount++;
            // Calculate size (approximate in bytes)
            totalSize += JSON.stringify(data).length;
        });
        const avgSize = snapshot.size > 0 ? Math.round(totalSize / snapshot.size) : 0;
        const stats = {
            total: snapshot.size,
            jennyAlex: jennyCount,
            customAI: customCount,
            wealthyHuffington: wealthyCount,
            avgSize,
        };
        console.log('📊 KB Stats:', stats);
        return stats;
    }
    catch (error) {
        console.error('❌ Error getting KB stats:', error);
        return {
            total: 0,
            jennyAlex: 0,
            customAI: 0,
            wealthyHuffington: 0,
            avgSize: 0
        };
    }
}
exports.getKBStats = getKBStats;
/**
 * Get detailed statistics for a specific document
 *
 * @param documentId - Knowledge Base document ID
 * @returns Document statistics or null if not found
 */
async function getDocumentStats(documentId) {
    var _a;
    try {
        const db = admin.firestore();
        const doc = await db.collection('knowledge_base').doc(documentId).get();
        if (!doc.exists) {
            return null;
        }
        const data = doc.data();
        return {
            usageCount: data.usageCount || 0,
            lastUsedAt: data.lastUsedAt ? data.lastUsedAt.toDate() : null,
            size: JSON.stringify(data).length,
            embeddingDimension: ((_a = data.embedding) === null || _a === void 0 ? void 0 : _a.length) || 0,
        };
    }
    catch (error) {
        console.error('❌ Error getting document stats:', error);
        return null;
    }
}
exports.getDocumentStats = getDocumentStats;
// ============================================================
// MANAGEMENT FUNCTIONS
// ============================================================
/**
 * Clear Knowledge Base (DANGEROUS!)
 * Deletes all or filtered KB documents
 *
 * @param targetCharacter - Optional: clear only specific character's KB
 * @returns Number of documents deleted
 */
async function clearKnowledgeBase(targetCharacter) {
    try {
        const db = admin.firestore();
        let query = db.collection('knowledge_base');
        if (targetCharacter) {
            query = query.where('metadata.targetCharacter', '==', targetCharacter);
            console.log(`🗑️ Clearing KB for ${targetCharacter}...`);
        }
        else {
            console.log('🗑️ Clearing ALL Knowledge Base...');
        }
        const snapshot = await query.get();
        const totalDocs = snapshot.size;
        if (totalDocs === 0) {
            console.log('ℹ️ Knowledge Base is already empty');
            return { deleted: 0 };
        }
        // Delete in batches (Firestore limit: 500 per batch)
        const batchSize = 500;
        let deleted = 0;
        for (let i = 0; i < snapshot.docs.length; i += batchSize) {
            const batch = db.batch();
            const batchDocs = snapshot.docs.slice(i, Math.min(i + batchSize, snapshot.docs.length));
            batchDocs.forEach((doc) => {
                batch.delete(doc.ref);
            });
            await batch.commit();
            deleted += batchDocs.length;
            console.log(`🗑️ Deleted ${deleted} / ${totalDocs} documents`);
        }
        console.log(`✅ Cleared ${deleted} KB documents`);
        return { deleted };
    }
    catch (error) {
        console.error('❌ Clear KB failed:', error);
        throw new Error(`Failed to clear Knowledge Base: ${error instanceof Error ? error.message : String(error)}`);
    }
}
exports.clearKnowledgeBase = clearKnowledgeBase;
/**
 * Increment usage count for a Knowledge Base document
 * Called when document is used in RAG response
 *
 * @param documentId - KB document ID
 */
async function incrementDocumentUsage(documentId) {
    try {
        const db = admin.firestore();
        await db.collection('knowledge_base').doc(documentId).update({
            usageCount: admin.firestore.FieldValue.increment(1),
            lastUsedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    }
    catch (error) {
        // Non-critical error, just log and continue
        console.warn(`⚠️ Failed to increment usage for ${documentId}:`, error);
    }
}
exports.incrementDocumentUsage = incrementDocumentUsage;
/**
 * Batch increment usage for multiple documents
 * More efficient than incrementing one by one
 *
 * @param documentIds - Array of KB document IDs
 */
async function batchIncrementUsage(documentIds) {
    if (documentIds.length === 0)
        return;
    try {
        const db = admin.firestore();
        const batch = db.batch();
        const timestamp = admin.firestore.FieldValue.serverTimestamp();
        documentIds.forEach((docId) => {
            const docRef = db.collection('knowledge_base').doc(docId);
            batch.update(docRef, {
                usageCount: admin.firestore.FieldValue.increment(1),
                lastUsedAt: timestamp,
            });
        });
        await batch.commit();
        console.log(`✅ Updated usage for ${documentIds.length} documents`);
    }
    catch (error) {
        // Non-critical, just log
        console.warn('⚠️ Failed to batch increment usage:', error);
    }
}
exports.batchIncrementUsage = batchIncrementUsage;
// ============================================================
// VALIDATION FUNCTIONS
// ============================================================
/**
 * Validate Knowledge Base document structure
 * Ensures document has all required fields
 *
 * @param doc - Firestore document snapshot
 * @returns Validation result with errors
 */
function validateKBDocument(doc) {
    const errors = [];
    if (!doc.exists) {
        errors.push('Document does not exist');
        return { valid: false, errors };
    }
    const data = doc.data();
    // Required fields
    if (!data.text || typeof data.text !== 'string') {
        errors.push('Missing or invalid "text" field');
    }
    if (!data.embedding || !Array.isArray(data.embedding)) {
        errors.push('Missing or invalid "embedding" field');
    }
    else if (data.embedding.length !== 512) {
        errors.push(`Invalid embedding dimension: ${data.embedding.length} (expected 512)`);
    }
    if (!data.metadata || typeof data.metadata !== 'object') {
        errors.push('Missing or invalid "metadata" field');
    }
    else {
        // Validate metadata fields
        if (!data.metadata.targetCharacter) {
            errors.push('Missing metadata.targetCharacter');
        }
        else if (data.metadata.targetCharacter !== 'jenny_alex' && data.metadata.targetCharacter !== 'custom_ai') {
            errors.push(`Invalid metadata.targetCharacter: ${data.metadata.targetCharacter}`);
        }
        if (!data.metadata.sourceId) {
            errors.push('Missing metadata.sourceId');
        }
        if (!data.metadata.category) {
            errors.push('Missing metadata.category');
        }
        if (!data.metadata.difficulty) {
            errors.push('Missing metadata.difficulty');
        }
    }
    return { valid: errors.length === 0, errors };
}
exports.validateKBDocument = validateKBDocument;
/**
 * Run validation check on all KB documents
 * Returns summary of invalid documents
 *
 * @param targetCharacter - Optional filter
 * @returns Validation summary
 */
async function validateAllKBDocuments(targetCharacter) {
    try {
        const db = admin.firestore();
        let query = db.collection('knowledge_base');
        if (targetCharacter) {
            query = query.where('metadata.targetCharacter', '==', targetCharacter);
        }
        const snapshot = await query.get();
        let validCount = 0;
        let invalidCount = 0;
        const invalidDocIds = [];
        const errors = {};
        for (const doc of snapshot.docs) {
            const validation = validateKBDocument(doc);
            if (validation.valid) {
                validCount++;
            }
            else {
                invalidCount++;
                invalidDocIds.push(doc.id);
                errors[doc.id] = validation.errors;
            }
        }
        console.log(`📊 Validation: ${validCount} valid, ${invalidCount} invalid`);
        return {
            total: snapshot.size,
            valid: validCount,
            invalid: invalidCount,
            invalidDocIds,
            errors,
        };
    }
    catch (error) {
        console.error('❌ Validation failed:', error);
        throw error;
    }
}
exports.validateAllKBDocuments = validateAllKBDocuments;
// ============================================================
// EXPORT SUMMARY
// ============================================================
/**
 * Exported functions:
 *
 * - searchKnowledgeBase: Main RAG search function
 * - validateCharacterSeparation: Validate search results
 * - getKBStats: Get statistics
 * - getDocumentStats: Get individual doc stats
 * - clearKnowledgeBase: Delete KB documents
 * - incrementDocumentUsage: Track usage
 * - batchIncrementUsage: Batch usage tracking
 * - validateKBDocument: Validate single document
 * - validateAllKBDocuments: Validate all documents
 */
//# sourceMappingURL=rag_service.js.map