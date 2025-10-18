"use strict";
/**
 * Migration Service: Training Data → Knowledge Base
 * Converts approved training data to Knowledge Base documents with embeddings
 *
 * CRITICAL: Maintains character separation throughout migration
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanupOrphanedKBDocuments = exports.estimateMigrationCost = exports.estimateMigrationTime = exports.validateMigrationPreconditions = exports.migrateTrainingDataToKnowledgeBase = void 0;
const admin = require("firebase-admin");
const tensorflow_service_1 = require("./tensorflow_service");
// ============================================================
// MAIN MIGRATION FUNCTION
// ============================================================
/**
 * Migrate training data to Knowledge Base with embeddings
 *
 * Process:
 * 1. Query ai_training_datasets (with filters)
 * 2. Create embeddings in batches (100 docs at a time)
 * 3. Write to knowledge_base in batches (500 docs per batch)
 * 4. Track progress in real-time
 *
 * @param options - Migration options
 * @returns Migration result with counts and errors
 */
async function migrateTrainingDataToKnowledgeBase(options = {}) {
    const { targetCharacter, approvedOnly = true, batchSize = 100, writeBatchSize = 500, } = options;
    const startTime = Date.now();
    const db = admin.firestore();
    const errors = [];
    let jennyCount = 0;
    let customCount = 0;
    let wealthyCount = 0;
    let totalCreated = 0;
    try {
        console.log('🚀 Starting Knowledge Base migration...');
        console.log(`   Target Character: ${targetCharacter || 'ALL'}`);
        console.log(`   Approved Only: ${approvedOnly}`);
        console.log(`   Batch Size: ${batchSize}`);
        // Step 1: Query training data
        let query = db.collection('ai_training_datasets');
        if (targetCharacter) {
            query = query.where('targetCharacter', '==', targetCharacter);
            console.log(`   ✅ Filtering by character: ${targetCharacter}`);
        }
        if (approvedOnly) {
            query = query.where('isApproved', '==', true);
            console.log(`   ✅ Filtering approved only`);
        }
        const trainingSnapshot = await query.get();
        const totalDocs = trainingSnapshot.size;
        console.log(`📊 Found ${totalDocs} training data documents to migrate`);
        if (totalDocs === 0) {
            console.log('ℹ️ No documents to migrate');
            await updateMigrationProgress({
                status: 'completed',
                totalDocs: 0,
                processedDocs: 0,
                createdDocs: 0,
                errors: 0,
                currentBatch: 0,
                totalBatches: 0,
                startTime: new Date(startTime),
            });
            return {
                success: true,
                count: 0,
                jennyAlexCount: 0,
                customAICount: 0,
                wealthyHuffingtonCount: 0,
                errors: [],
                duration: 0,
            };
        }
        // Step 2: Process in batches
        const trainingDocs = trainingSnapshot.docs;
        const totalBatches = Math.ceil(totalDocs / batchSize);
        console.log(`🔄 Processing ${totalBatches} batches...`);
        for (let batchNum = 0; batchNum < totalBatches; batchNum++) {
            const batchStart = batchNum * batchSize;
            const batchEnd = Math.min(batchStart + batchSize, totalDocs);
            const batchDocs = trainingDocs.slice(batchStart, batchEnd);
            console.log(`\n📦 Batch ${batchNum + 1}/${totalBatches}: Processing ${batchDocs.length} documents`);
            // Step 2.1: Prepare texts for batch embedding
            const texts = [];
            const docsMetadata = [];
            for (const doc of batchDocs) {
                const data = doc.data();
                // Validate required fields
                if (!data.input || !data.output) {
                    console.warn(`⚠️ Skipping ${doc.id}: Missing input or output`);
                    errors.push(`${doc.id}: Missing required fields`);
                    continue;
                }
                // Create full text for embedding
                const fullText = createFullText(data);
                texts.push(fullText);
                docsMetadata.push({ docId: doc.id, data });
            }
            if (texts.length === 0) {
                console.warn(`⚠️ Batch ${batchNum + 1}: No valid documents to process`);
                continue;
            }
            // Step 2.2: Create embeddings (batch for efficiency)
            let embeddings;
            try {
                console.log(`   🧠 Creating ${texts.length} embeddings...`);
                const batchResult = await (0, tensorflow_service_1.getBatchEmbeddings)(texts);
                embeddings = batchResult.embeddings;
                console.log(`   ✅ Embeddings created (${batchResult.dimension} dimensions)`);
            }
            catch (embeddingError) {
                console.error(`   ❌ Batch embedding failed:`, embeddingError);
                errors.push(`Batch ${batchNum + 1}: Embedding creation failed`);
                continue; // Skip this batch
            }
            // Step 2.3: Write to knowledge_base (Firestore batch)
            let writeBatch = db.batch();
            let batchWriteCount = 0;
            for (let i = 0; i < docsMetadata.length; i++) {
                const { docId, data } = docsMetadata[i];
                const embedding = embeddings[i];
                const fullText = texts[i];
                // Validate embedding
                if (!embedding || embedding.length !== 512) {
                    console.warn(`⚠️ Invalid embedding for ${docId}, skipping`);
                    errors.push(`${docId}: Invalid embedding dimension`);
                    continue;
                }
                // Create KB document
                const kbDocRef = db.collection('knowledge_base').doc();
                const kbDocument = createKBDocument(fullText, embedding, docId, data);
                writeBatch.set(kbDocRef, kbDocument);
                batchWriteCount++;
                totalCreated++;
                // Count by character
                if (data.targetCharacter === 'jenny_alex')
                    jennyCount++;
                if (data.targetCharacter === 'custom_ai')
                    customCount++;
                if (data.targetCharacter === 'wealthy_huffington')
                    wealthyCount++;
                // Commit batch if reached Firestore limit
                if (batchWriteCount >= writeBatchSize) {
                    await writeBatch.commit();
                    console.log(`   💾 Committed ${batchWriteCount} documents to Knowledge Base`);
                    writeBatch = db.batch(); // Start new batch
                    batchWriteCount = 0;
                }
            }
            // Commit remaining documents
            if (batchWriteCount > 0) {
                await writeBatch.commit();
                console.log(`   💾 Committed final ${batchWriteCount} documents`);
            }
            // Update progress for real-time UI
            await updateMigrationProgress({
                status: 'running',
                totalDocs,
                processedDocs: batchEnd,
                createdDocs: totalCreated,
                errors: errors.length,
                currentBatch: batchNum + 1,
                totalBatches,
                startTime: new Date(startTime),
            });
            console.log(`   ✅ Batch ${batchNum + 1} complete: ${totalCreated} total docs created`);
        }
        // Step 3: Final success
        const duration = Math.round((Date.now() - startTime) / 1000); // seconds
        await updateMigrationProgress({
            status: 'completed',
            totalDocs,
            processedDocs: totalDocs,
            createdDocs: totalCreated,
            errors: errors.length,
            currentBatch: totalBatches,
            totalBatches,
            startTime: new Date(startTime),
        });
        console.log('\n🎉 Migration complete!');
        console.log(`   Total Created: ${totalCreated}`);
        console.log(`   Jenny Alex: ${jennyCount}`);
        console.log(`   Custom AI: ${customCount}`);
        console.log(`   Wealthy Huffington: ${wealthyCount}`);
        console.log(`   Errors: ${errors.length}`);
        console.log(`   Duration: ${duration}s`);
        return {
            success: true,
            count: totalCreated,
            jennyAlexCount: jennyCount,
            customAICount: customCount,
            wealthyHuffingtonCount: wealthyCount,
            errors,
            duration,
        };
    }
    catch (error) {
        console.error('❌ Migration failed:', error);
        await updateMigrationProgress({
            status: 'failed',
            totalDocs: 0,
            processedDocs: 0,
            createdDocs: 0,
            errors: errors.length + 1,
            currentBatch: 0,
            totalBatches: 0,
            startTime: new Date(startTime),
        });
        throw new Error(`Migration failed: ${error instanceof Error ? error.message : String(error)}`);
    }
}
exports.migrateTrainingDataToKnowledgeBase = migrateTrainingDataToKnowledgeBase;
// ============================================================
// HELPER FUNCTIONS
// ============================================================
/**
 * Create full text from training data for embedding
 * Combines question, answer, and context into single text
 *
 * @param trainingData - Training data document
 * @returns Combined text ready for embedding
 */
function createFullText(trainingData) {
    const parts = [
        `Question: ${trainingData.input}`,
        `Answer: ${trainingData.output}`,
    ];
    if (trainingData.instruction) {
        parts.push(`Context: ${trainingData.instruction}`);
    }
    parts.push(`Category: ${trainingData.category || 'general'}`);
    parts.push(`Difficulty: ${trainingData.difficulty || 'beginner'}`);
    return parts.join('\n').trim();
}
/**
 * Create Knowledge Base document structure
 *
 * @param text - Full combined text
 * @param embedding - 512-dimensional vector
 * @param sourceId - Original training data document ID
 * @param trainingData - Original training data
 * @returns KB document ready for Firestore
 */
function createKBDocument(text, embedding, sourceId, trainingData) {
    return {
        text,
        embedding,
        metadata: {
            sourceId,
            sourceCollection: 'ai_training_datasets',
            targetCharacter: trainingData.targetCharacter,
            category: trainingData.category || 'general',
            difficulty: trainingData.difficulty || 'beginner',
            input: trainingData.input,
            output: trainingData.output,
            instruction: trainingData.instruction || '',
            language: detectLanguage(text),
            tokenCount: Math.ceil(text.length / 4), // Rough estimate
        },
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        usageCount: 0,
        lastUsedAt: null,
    };
}
/**
 * Detect primary language in text (simple heuristic)
 *
 * @param text - Text to analyze
 * @returns Language code: 'th', 'en', or 'mixed'
 */
function detectLanguage(text) {
    const thaiChars = text.match(/[\u0E00-\u0E7F]/g);
    const englishChars = text.match(/[a-zA-Z]/g);
    const thaiCount = (thaiChars === null || thaiChars === void 0 ? void 0 : thaiChars.length) || 0;
    const englishCount = (englishChars === null || englishChars === void 0 ? void 0 : englishChars.length) || 0;
    if (thaiCount > englishCount * 2)
        return 'th';
    if (englishCount > thaiCount * 2)
        return 'en';
    return 'mixed';
}
/**
 * Update migration progress in Firestore (for real-time UI)
 * Admin UI can listen to this document for live updates
 *
 * @param progress - Migration progress data
 */
async function updateMigrationProgress(progress) {
    try {
        const db = admin.firestore();
        // Calculate estimated time remaining
        let estimatedTimeRemaining;
        if (progress.status === 'running' && progress.processedDocs > 0) {
            const elapsed = Date.now() - progress.startTime.getTime();
            const avgTimePerDoc = elapsed / progress.processedDocs;
            const remaining = progress.totalDocs - progress.processedDocs;
            estimatedTimeRemaining = Math.round((avgTimePerDoc * remaining) / 1000); // seconds
        }
        await db.collection('migration_progress').doc('current').set({
            status: progress.status,
            totalDocs: progress.totalDocs,
            processedDocs: progress.processedDocs,
            createdDocs: progress.createdDocs,
            errors: progress.errors,
            currentBatch: progress.currentBatch,
            totalBatches: progress.totalBatches,
            progressPercentage: progress.totalDocs > 0
                ? Math.round((progress.processedDocs / progress.totalDocs) * 100)
                : 0,
            estimatedTimeRemaining,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    }
    catch (error) {
        console.warn('⚠️ Failed to update migration progress:', error);
        // Don't throw - progress update is optional (nice to have for UI)
    }
}
// ============================================================
// VALIDATION FUNCTIONS
// ============================================================
/**
 * Check if migration is safe to run
 * Validates that there are no conflicts or issues
 *
 * @param targetCharacter - Optional character filter
 * @returns Validation result
 */
async function validateMigrationPreconditions(targetCharacter) {
    const issues = [];
    const warnings = [];
    const db = admin.firestore();
    try {
        // Check training data count
        let trainingQuery = db.collection('ai_training_datasets')
            .where('isApproved', '==', true);
        if (targetCharacter) {
            trainingQuery = trainingQuery.where('targetCharacter', '==', targetCharacter);
        }
        const trainingSnapshot = await trainingQuery.get();
        const trainingDataCount = trainingSnapshot.size;
        // Check existing KB count
        let kbQuery = db.collection('knowledge_base');
        if (targetCharacter) {
            kbQuery = kbQuery.where('metadata.targetCharacter', '==', targetCharacter);
        }
        const kbSnapshot = await kbQuery.get();
        const existingKBCount = kbSnapshot.size;
        // Validations
        if (trainingDataCount === 0) {
            issues.push('No approved training data found');
        }
        if (trainingDataCount < 10) {
            warnings.push(`Only ${trainingDataCount} documents found. Recommended: 50+ for better results`);
        }
        if (existingKBCount > 0) {
            warnings.push(`Knowledge Base already has ${existingKBCount} documents. Migration will add more.`);
        }
        return {
            canMigrate: issues.length === 0,
            issues,
            warnings,
            stats: {
                trainingDataCount,
                existingKBCount,
            },
        };
    }
    catch (error) {
        console.error('❌ Validation check failed:', error);
        return {
            canMigrate: false,
            issues: ['Validation check failed: ' + (error instanceof Error ? error.message : String(error))],
            warnings: [],
            stats: {
                trainingDataCount: 0,
                existingKBCount: 0,
            },
        };
    }
}
exports.validateMigrationPreconditions = validateMigrationPreconditions;
/**
 * Get estimated migration time
 * Based on document count and average processing time
 *
 * @param documentCount - Number of documents to migrate
 * @returns Estimated time in seconds
 */
function estimateMigrationTime(documentCount) {
    // Average: 0.6 seconds per document (embedding creation + write)
    const avgTimePerDoc = 0.6;
    // Add overhead for batching
    const overhead = Math.ceil(documentCount / 100) * 2; // 2s per batch
    return Math.ceil(documentCount * avgTimePerDoc + overhead);
}
exports.estimateMigrationTime = estimateMigrationTime;
/**
 * Get estimated cost for migration
 *
 * @param documentCount - Number of documents
 * @returns Estimated cost in USD
 */
function estimateMigrationCost(documentCount) {
    // Firestore writes: $0.18 per 100K writes
    const firestoreWrites = documentCount;
    const firestoreWriteCost = (firestoreWrites / 100000) * 0.18;
    // Cloud Function compute: ~5 minutes for 500 docs
    const estimatedMinutes = (documentCount / 500) * 5;
    const computeCost = (estimatedMinutes * 60) * 0.000016; // $0.000016/sec for 2GB
    // Total
    return firestoreWriteCost + computeCost;
}
exports.estimateMigrationCost = estimateMigrationCost;
// ============================================================
// CLEANUP FUNCTIONS
// ============================================================
/**
 * Remove orphaned KB documents
 * Deletes KB docs whose source training data no longer exists
 *
 * @returns Number of orphaned documents removed
 */
async function cleanupOrphanedKBDocuments() {
    var _a;
    try {
        console.log('🧹 Cleaning up orphaned KB documents...');
        const db = admin.firestore();
        const kbSnapshot = await db.collection('knowledge_base').get();
        let orphanedCount = 0;
        const batch = db.batch();
        for (const kbDoc of kbSnapshot.docs) {
            const kbData = kbDoc.data();
            const sourceId = (_a = kbData.metadata) === null || _a === void 0 ? void 0 : _a.sourceId;
            if (!sourceId) {
                console.warn(`⚠️ KB doc ${kbDoc.id} has no sourceId`);
                continue;
            }
            // Check if source training data still exists
            const sourceDoc = await db
                .collection('ai_training_datasets')
                .doc(sourceId)
                .get();
            if (!sourceDoc.exists) {
                console.log(`🗑️ Orphaned: ${kbDoc.id} (source ${sourceId} not found)`);
                batch.delete(kbDoc.ref);
                orphanedCount++;
            }
        }
        if (orphanedCount > 0) {
            await batch.commit();
            console.log(`✅ Removed ${orphanedCount} orphaned documents`);
        }
        else {
            console.log('✅ No orphaned documents found');
        }
        return orphanedCount;
    }
    catch (error) {
        console.error('❌ Cleanup failed:', error);
        throw error;
    }
}
exports.cleanupOrphanedKBDocuments = cleanupOrphanedKBDocuments;
// ============================================================
// EXPORT SUMMARY
// ============================================================
/**
 * Exported functions:
 *
 * - migrateTrainingDataToKnowledgeBase: Main migration function
 * - validateMigrationPreconditions: Pre-migration checks
 * - estimateMigrationTime: Time estimation
 * - estimateMigrationCost: Cost estimation
 * - cleanupOrphanedKBDocuments: Remove orphaned docs
 */
//# sourceMappingURL=migrate_to_rag.js.map