"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateMigration = exports.rollbackMigration = exports.getMigrationStatus = exports.migrateAllUsers = exports.migrateUserData = void 0;
const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
const firestore = admin.firestore();
/**
 * ===================================================================
 * DATA MIGRATION FUNCTIONS
 * ===================================================================
 *
 * These functions migrate data from old structure to new structure:
 *
 * OLD:
 * - conversations/{conversationId}
 * - messages/{messageId}
 * - custom_ai_profiles/user_custom_ai
 *
 * NEW:
 * - users/{userId}/conversations/{conversationId}/messages/{messageId}
 * - users/{userId}/custom_ai_profiles/{profileId}
 *
 * SAFETY FEATURES:
 * - Dry-run mode for testing
 * - Detailed logging
 * - Rollback capability
 * - Progress tracking
 */
/**
 * Migrate single user's data from old structure to new structure
 *
 * @param userId - User ID to migrate (optional, defaults to caller's ID)
 * @param dryRun - If true, only count data without migrating (default: false)
 *
 * @returns Migration statistics
 */
exports.migrateUserData = functions
    .runWith({
    memory: '512MB',
    timeoutSeconds: 540,
})
    .https.onCall(async (data, context) => {
    var _a;
    // Authentication check
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated to migrate data');
    }
    const userId = data.userId || context.auth.uid;
    const dryRun = data.dryRun || false;
    // Security check: Users can only migrate their own data (unless admin)
    if (userId !== context.auth.uid) {
        const callerDoc = await firestore.collection('users').doc(context.auth.uid).get();
        const callerRole = (_a = callerDoc.data()) === null || _a === void 0 ? void 0 : _a.role;
        if (callerRole !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'You can only migrate your own data. Admin access required for other users.');
        }
    }
    try {
        console.log(`🚀 Starting migration for user: ${userId}, dryRun: ${dryRun}`);
        const stats = {
            conversationsMigrated: 0,
            conversationsSkipped: 0,
            messagesMigrated: 0,
            messagesSkipped: 0,
            customAIMigrated: 0,
            errors: [],
        };
        // ============================================================
        // STEP 1: Migrate Conversations
        // ============================================================
        console.log('📂 Step 1: Migrating conversations...');
        const conversationsSnap = await firestore
            .collection('conversations')
            .where('userId', '==', userId)
            .get();
        console.log(`   Found ${conversationsSnap.size} conversations to migrate`);
        for (const convDoc of conversationsSnap.docs) {
            try {
                const convData = convDoc.data();
                const conversationId = convDoc.id;
                // Check if already exists in new path
                const newPathDoc = await firestore
                    .collection('users')
                    .doc(userId)
                    .collection('conversations')
                    .doc(conversationId)
                    .get();
                if (newPathDoc.exists) {
                    console.log(`   ⏭️  Conversation ${conversationId} already exists in new path - skipping`);
                    stats.conversationsSkipped++;
                    continue;
                }
                if (!dryRun) {
                    // Write to new path
                    await firestore
                        .collection('users')
                        .doc(userId)
                        .collection('conversations')
                        .doc(conversationId)
                        .set(convData);
                }
                stats.conversationsMigrated++;
                console.log(`   ✅ Migrated conversation: ${conversationId}`);
                // ============================================================
                // STEP 2: Migrate Messages for this conversation
                // ============================================================
                const messagesSnap = await firestore
                    .collection('messages')
                    .where('conversationId', '==', conversationId)
                    .get();
                console.log(`      Found ${messagesSnap.size} messages in conversation ${conversationId}`);
                for (const msgDoc of messagesSnap.docs) {
                    try {
                        const msgData = msgDoc.data();
                        const messageId = msgDoc.id;
                        // Check if already exists
                        const newPathMsgDoc = await firestore
                            .collection('users')
                            .doc(userId)
                            .collection('conversations')
                            .doc(conversationId)
                            .collection('messages')
                            .doc(messageId)
                            .get();
                        if (newPathMsgDoc.exists) {
                            stats.messagesSkipped++;
                            continue;
                        }
                        if (!dryRun) {
                            await firestore
                                .collection('users')
                                .doc(userId)
                                .collection('conversations')
                                .doc(conversationId)
                                .collection('messages')
                                .doc(messageId)
                                .set(msgData);
                        }
                        stats.messagesMigrated++;
                    }
                    catch (msgError) {
                        const errorMsg = `Failed to migrate message ${msgDoc.id}: ${msgError}`;
                        console.error(`      ❌ ${errorMsg}`);
                        stats.errors.push(errorMsg);
                    }
                }
                console.log(`      ✅ Migrated ${messagesSnap.size} messages`);
            }
            catch (convError) {
                const errorMsg = `Failed to migrate conversation ${convDoc.id}: ${convError}`;
                console.error(`   ❌ ${errorMsg}`);
                stats.errors.push(errorMsg);
            }
        }
        // ============================================================
        // STEP 3: Migrate Custom AI (if exists)
        // ============================================================
        console.log('🤖 Step 3: Migrating custom AI...');
        const customAISnap = await firestore
            .collection('custom_ai_profiles')
            .doc('user_custom_ai')
            .get();
        if (customAISnap.exists) {
            const customAIData = customAISnap.data();
            // Check if already exists
            const newPathCustomAI = await firestore
                .collection('users')
                .doc(userId)
                .collection('custom_ai_profiles')
                .doc('custom_ai')
                .get();
            if (!newPathCustomAI.exists && !dryRun) {
                await firestore
                    .collection('users')
                    .doc(userId)
                    .collection('custom_ai_profiles')
                    .doc('custom_ai')
                    .set(Object.assign(Object.assign({}, customAIData), { createdBy: userId, isPublic: false, isApproved: true }));
                stats.customAIMigrated = 1;
                console.log(`   ✅ Migrated custom AI profile`);
            }
            else if (newPathCustomAI.exists) {
                console.log(`   ⏭️  Custom AI already exists - skipping`);
            }
            else {
                console.log(`   ℹ️  No custom AI to migrate (dry-run)`);
            }
        }
        else {
            console.log(`   ℹ️  No custom AI profile found`);
        }
        // ============================================================
        // FINAL SUMMARY
        // ============================================================
        console.log('');
        console.log('🏁 ========================================');
        console.log(`   Migration ${dryRun ? 'DRY-RUN' : 'COMPLETE'} for user: ${userId}`);
        console.log('   ========================================');
        console.log(`   Conversations: ${stats.conversationsMigrated} migrated, ${stats.conversationsSkipped} skipped`);
        console.log(`   Messages: ${stats.messagesMigrated} migrated, ${stats.messagesSkipped} skipped`);
        console.log(`   Custom AI: ${stats.customAIMigrated} migrated`);
        console.log(`   Errors: ${stats.errors.length}`);
        console.log('   ========================================');
        return {
            success: true,
            userId,
            dryRun,
            stats,
            timestamp: new Date().toISOString(),
        };
    }
    catch (error) {
        console.error(`❌ Migration failed for user ${userId}:`, error);
        throw new functions.https.HttpsError('internal', `Migration failed: ${error instanceof Error ? error.message : String(error)}`);
    }
});
/**
 * Migrate ALL users data (Admin only)
 *
 * @param dryRun - If true, only count data without migrating
 * @param batchSize - Number of users to process in parallel (default: 5)
 *
 * @returns Overall migration statistics
 */
exports.migrateAllUsers = functions
    .runWith({
    memory: '1GB',
    timeoutSeconds: 540,
})
    .https.onCall(async (data, context) => {
    var _a;
    // Check authentication
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    }
    // Check admin role
    const userDoc = await firestore.collection('users').doc(context.auth.uid).get();
    if (!userDoc.exists || ((_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
        throw new functions.https.HttpsError('permission-denied', 'Admin access required to migrate all users');
    }
    const dryRun = data.dryRun || false;
    const batchSize = data.batchSize || 5;
    try {
        console.log('🚀 Starting batch migration for ALL users');
        console.log(`   Dry-run: ${dryRun}, Batch size: ${batchSize}`);
        // Get all unique userIds from conversations collection
        const conversationsSnap = await firestore.collection('conversations').get();
        const userIds = new Set();
        conversationsSnap.forEach(doc => {
            const userId = doc.data().userId;
            if (userId)
                userIds.add(userId);
        });
        console.log(`📊 Found ${userIds.size} unique users to migrate`);
        const results = [];
        const errors = [];
        let completed = 0;
        // Process users in batches
        const userIdArray = Array.from(userIds);
        for (let i = 0; i < userIdArray.length; i += batchSize) {
            const batch = userIdArray.slice(i, i + batchSize);
            console.log(`\n📦 Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(userIdArray.length / batchSize)}`);
            console.log(`   Users: ${batch.join(', ')}`);
            // Process batch in parallel
            const batchPromises = batch.map(async (userId) => {
                try {
                    // Call migrateUserData for each user
                    const result = await exports.migrateUserData.run({ userId, dryRun }, context);
                    completed++;
                    console.log(`   ✅ [${completed}/${userIds.size}] Completed: ${userId}`);
                    return { userId, success: true, result };
                }
                catch (error) {
                    const errorMsg = `Failed to migrate user ${userId}: ${error}`;
                    console.error(`   ❌ ${errorMsg}`);
                    errors.push(errorMsg);
                    return { userId, success: false, error: errorMsg };
                }
            });
            const batchResults = await Promise.all(batchPromises);
            results.push(...batchResults);
        }
        // Calculate totals
        const totalStats = {
            conversationsMigrated: 0,
            messagesMigrated: 0,
            customAIMigrated: 0,
        };
        results.forEach((r) => {
            var _a, _b;
            if (r.success && ((_b = (_a = r.result) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.stats)) {
                totalStats.conversationsMigrated += r.result.data.stats.conversationsMigrated || 0;
                totalStats.messagesMigrated += r.result.data.stats.messagesMigrated || 0;
                totalStats.customAIMigrated += r.result.data.stats.customAIMigrated || 0;
            }
        });
        console.log('');
        console.log('🏁 ==========================================');
        console.log('   BATCH MIGRATION COMPLETE');
        console.log('   ==========================================');
        console.log(`   Total Users: ${userIds.size}`);
        console.log(`   Successful: ${results.filter((r) => r.success).length}`);
        console.log(`   Failed: ${errors.length}`);
        console.log(`   Conversations: ${totalStats.conversationsMigrated}`);
        console.log(`   Messages: ${totalStats.messagesMigrated}`);
        console.log(`   Custom AI: ${totalStats.customAIMigrated}`);
        console.log('   ==========================================');
        return {
            success: true,
            dryRun,
            totalUsers: userIds.size,
            successful: results.filter((r) => r.success).length,
            failed: errors.length,
            totalStats,
            results,
            errors,
            timestamp: new Date().toISOString(),
        };
    }
    catch (error) {
        console.error('❌ Batch migration failed:', error);
        throw new functions.https.HttpsError('internal', `Batch migration failed: ${error instanceof Error ? error.message : String(error)}`);
    }
});
/**
 * Get migration status for a specific user
 *
 * @param userId - User ID to check
 *
 * @returns Migration status and statistics
 */
exports.getMigrationStatus = functions.https.onCall(async (data, context) => {
    var _a;
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    }
    const userId = data.userId || context.auth.uid;
    // Security check
    if (userId !== context.auth.uid) {
        const callerDoc = await firestore.collection('users').doc(context.auth.uid).get();
        if (((_a = callerDoc.data()) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Admin access required');
        }
    }
    try {
        // Count data in old paths
        const oldConversationsSnap = await firestore
            .collection('conversations')
            .where('userId', '==', userId)
            .get();
        let oldMessagesCount = 0;
        for (const conv of oldConversationsSnap.docs) {
            const messagesSnap = await firestore
                .collection('messages')
                .where('conversationId', '==', conv.id)
                .get();
            oldMessagesCount += messagesSnap.size;
        }
        const oldCustomAIDoc = await firestore
            .collection('custom_ai_profiles')
            .doc('user_custom_ai')
            .get();
        // Count data in new paths
        const newConversationsSnap = await firestore
            .collection('users')
            .doc(userId)
            .collection('conversations')
            .get();
        let newMessagesCount = 0;
        for (const conv of newConversationsSnap.docs) {
            const messagesSnap = await firestore
                .collection('users')
                .doc(userId)
                .collection('conversations')
                .doc(conv.id)
                .collection('messages')
                .get();
            newMessagesCount += messagesSnap.size;
        }
        const newCustomAISnap = await firestore
            .collection('users')
            .doc(userId)
            .collection('custom_ai_profiles')
            .get();
        // Calculate migration status
        const isMigrated = {
            conversations: newConversationsSnap.size > 0 && newConversationsSnap.size >= oldConversationsSnap.size,
            messages: newMessagesCount > 0 && newMessagesCount >= oldMessagesCount,
            customAI: newCustomAISnap.size > 0 || !oldCustomAIDoc.exists,
        };
        const overallStatus = isMigrated.conversations && isMigrated.messages && isMigrated.customAI;
        return {
            userId,
            migrated: overallStatus,
            details: {
                conversations: {
                    old: oldConversationsSnap.size,
                    new: newConversationsSnap.size,
                    migrated: isMigrated.conversations,
                },
                messages: {
                    old: oldMessagesCount,
                    new: newMessagesCount,
                    migrated: isMigrated.messages,
                },
                customAI: {
                    old: oldCustomAIDoc.exists ? 1 : 0,
                    new: newCustomAISnap.size,
                    migrated: isMigrated.customAI,
                },
            },
            timestamp: new Date().toISOString(),
        };
    }
    catch (error) {
        console.error('❌ Error checking migration status:', error);
        throw new functions.https.HttpsError('internal', `Failed to check migration status: ${error instanceof Error ? error.message : String(error)}`);
    }
});
/**
 * Rollback migration for a user (Admin only)
 * Deletes data from new paths (keeps old data intact)
 *
 * @param userId - User ID to rollback
 * @param confirm - Must be true to execute (safety check)
 */
exports.rollbackMigration = functions
    .runWith({
    memory: '512MB',
    timeoutSeconds: 540,
})
    .https.onCall(async (data, context) => {
    var _a;
    // Admin only
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    }
    const callerDoc = await firestore.collection('users').doc(context.auth.uid).get();
    if (((_a = callerDoc.data()) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
        throw new functions.https.HttpsError('permission-denied', 'Admin access required');
    }
    const userId = data.userId;
    const confirm = data.confirm;
    if (!userId) {
        throw new functions.https.HttpsError('invalid-argument', 'userId is required');
    }
    if (confirm !== true) {
        throw new functions.https.HttpsError('invalid-argument', 'confirm must be true to rollback (safety check)');
    }
    try {
        console.log(`🔄 Starting rollback for user: ${userId}`);
        const stats = {
            conversationsDeleted: 0,
            messagesDeleted: 0,
            customAIDeleted: 0,
        };
        // Delete conversations and nested messages
        const conversationsSnap = await firestore
            .collection('users')
            .doc(userId)
            .collection('conversations')
            .get();
        for (const convDoc of conversationsSnap.docs) {
            // Delete all messages first
            const messagesSnap = await firestore
                .collection('users')
                .doc(userId)
                .collection('conversations')
                .doc(convDoc.id)
                .collection('messages')
                .get();
            const batch = firestore.batch();
            messagesSnap.docs.forEach(msgDoc => {
                batch.delete(msgDoc.ref);
                stats.messagesDeleted++;
            });
            // Delete conversation
            batch.delete(convDoc.ref);
            stats.conversationsDeleted++;
            await batch.commit();
        }
        // Delete custom AI profiles
        const customAISnap = await firestore
            .collection('users')
            .doc(userId)
            .collection('custom_ai_profiles')
            .get();
        const aiBatch = firestore.batch();
        customAISnap.docs.forEach(doc => {
            aiBatch.delete(doc.ref);
            stats.customAIDeleted++;
        });
        await aiBatch.commit();
        console.log('');
        console.log('🔄 ==========================================');
        console.log(`   ROLLBACK COMPLETE for user: ${userId}`);
        console.log('   ==========================================');
        console.log(`   Conversations deleted: ${stats.conversationsDeleted}`);
        console.log(`   Messages deleted: ${stats.messagesDeleted}`);
        console.log(`   Custom AI deleted: ${stats.customAIDeleted}`);
        console.log('   ==========================================');
        console.log('   ℹ️  Old data remains intact in legacy collections');
        return {
            success: true,
            userId,
            stats,
            timestamp: new Date().toISOString(),
        };
    }
    catch (error) {
        console.error(`❌ Rollback failed for user ${userId}:`, error);
        throw new functions.https.HttpsError('internal', `Rollback failed: ${error instanceof Error ? error.message : String(error)}`);
    }
});
/**
 * Validate data consistency between old and new paths
 *
 * @param userId - User ID to validate
 *
 * @returns Validation report
 */
exports.validateMigration = functions.https.onCall(async (data, context) => {
    var _a;
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    }
    const userId = data.userId || context.auth.uid;
    // Security check
    if (userId !== context.auth.uid) {
        const callerDoc = await firestore.collection('users').doc(context.auth.uid).get();
        if (((_a = callerDoc.data()) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Admin access required');
        }
    }
    try {
        console.log(`🔍 Validating migration for user: ${userId}`);
        const issues = [];
        let totalChecks = 0;
        let passedChecks = 0;
        // Validate conversations
        const oldConvs = await firestore
            .collection('conversations')
            .where('userId', '==', userId)
            .get();
        for (const oldConv of oldConvs.docs) {
            totalChecks++;
            const newConv = await firestore
                .collection('users')
                .doc(userId)
                .collection('conversations')
                .doc(oldConv.id)
                .get();
            if (!newConv.exists) {
                issues.push(`Conversation ${oldConv.id} missing in new path`);
            }
            else {
                passedChecks++;
            }
            // Validate messages
            const oldMsgs = await firestore
                .collection('messages')
                .where('conversationId', '==', oldConv.id)
                .get();
            for (const oldMsg of oldMsgs.docs) {
                totalChecks++;
                const newMsg = await firestore
                    .collection('users')
                    .doc(userId)
                    .collection('conversations')
                    .doc(oldConv.id)
                    .collection('messages')
                    .doc(oldMsg.id)
                    .get();
                if (!newMsg.exists) {
                    issues.push(`Message ${oldMsg.id} missing in new path`);
                }
                else {
                    passedChecks++;
                }
            }
        }
        const validationPassed = issues.length === 0;
        console.log('');
        console.log('🔍 ==========================================');
        console.log('   VALIDATION REPORT');
        console.log('   ==========================================');
        console.log(`   User: ${userId}`);
        console.log(`   Total checks: ${totalChecks}`);
        console.log(`   Passed: ${passedChecks}`);
        console.log(`   Issues: ${issues.length}`);
        console.log(`   Status: ${validationPassed ? '✅ PASSED' : '❌ FAILED'}`);
        console.log('   ==========================================');
        return {
            userId,
            valid: validationPassed,
            totalChecks,
            passedChecks,
            issues,
            timestamp: new Date().toISOString(),
        };
    }
    catch (error) {
        console.error('❌ Validation failed:', error);
        throw new functions.https.HttpsError('internal', `Validation failed: ${error instanceof Error ? error.message : String(error)}`);
    }
});
//# sourceMappingURL=migration.js.map