"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllUsersUsageStats = exports.autoCleanupOldUsageLogs = exports.cleanupOldUsageLogsCollection = exports.migrateUsageLogsToNested = void 0;
const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
/**
 * Usage Logs Migration Functions
 * Handles migration from old structure to nested structure and auto-cleanup
 */
/**
 * Migrate usage logs from old structure to nested structure
 * OLD: usage_logs/{userId}_{date} → NEW: users/{userId}/usage_logs/{date}
 */
exports.migrateUsageLogsToNested = functions
    .runWith({ memory: '512MB', timeoutSeconds: 540 })
    .https.onCall(async (data, context) => {
    // Verify authentication
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
    }
    // Check if user is admin
    const userDoc = await admin.firestore()
        .collection('users')
        .doc(context.auth.uid)
        .get();
    const userData = userDoc.data();
    if (!userData || userData.role !== 'admin') {
        throw new functions.https.HttpsError('permission-denied', 'Only admins can run migration');
    }
    try {
        console.log('🔄 Starting usage logs migration to nested structure...');
        const db = admin.firestore();
        // Query all old usage logs
        const oldUsageLogsSnapshot = await db.collection('usage_logs').get();
        if (oldUsageLogsSnapshot.docs.length === 0) {
            return {
                success: true,
                message: 'No old usage logs to migrate',
                migrated: 0,
                errors: 0,
            };
        }
        let migrated = 0;
        let errors = 0;
        const errorMessages = [];
        // Process each old usage log
        for (const doc of oldUsageLogsSnapshot.docs) {
            try {
                const data = doc.data();
                const userId = data.userId;
                const date = data.date;
                if (!userId || !date) {
                    errors++;
                    errorMessages.push(`Missing userId or date in document ${doc.id}`);
                    continue;
                }
                // Create new document in nested structure
                await db
                    .collection('users')
                    .doc(userId)
                    .collection('usage_logs')
                    .doc(date)
                    .set({
                    userId,
                    date,
                    requestCount: data.requestCount || 0,
                    lastRequest: data.lastRequest,
                    createdAt: data.createdAt || admin.firestore.FieldValue.serverTimestamp(),
                    migratedAt: admin.firestore.FieldValue.serverTimestamp(),
                });
                migrated++;
                console.log(`✅ Migrated usage log: ${userId}/${date}`);
            }
            catch (e) {
                errors++;
                const errorMsg = `Error migrating ${doc.id}: ${e}`;
                errorMessages.push(errorMsg);
                console.error(`❌ ${errorMsg}`);
            }
        }
        const result = {
            success: true,
            message: 'Migration completed',
            migrated,
            errors,
            total: oldUsageLogsSnapshot.docs.length,
            errorMessages,
        };
        console.log(`🎉 Migration completed: ${migrated} migrated, ${errors} errors`);
        return result;
    }
    catch (error) {
        console.error('❌ Migration failed:', error);
        throw new functions.https.HttpsError('internal', `Migration failed: ${error}`);
    }
});
/**
 * Clean up old usage logs collection after successful migration
 */
exports.cleanupOldUsageLogsCollection = functions
    .runWith({ memory: '256MB', timeoutSeconds: 300 })
    .https.onCall(async (data, context) => {
    // Verify authentication
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
    }
    // Check if user is admin
    const userDoc = await admin.firestore()
        .collection('users')
        .doc(context.auth.uid)
        .get();
    const userData = userDoc.data();
    if (!userData || userData.role !== 'admin') {
        throw new functions.https.HttpsError('permission-denied', 'Only admins can clean up old collections');
    }
    try {
        console.log('🗑️ Cleaning up old usage_logs collection...');
        const db = admin.firestore();
        // Delete all documents in old usage_logs collection
        const oldUsageLogsSnapshot = await db.collection('usage_logs').get();
        if (oldUsageLogsSnapshot.docs.length === 0) {
            return {
                success: true,
                message: 'No old usage logs to clean up',
                deleted: 0,
            };
        }
        const batch = db.batch();
        for (const doc of oldUsageLogsSnapshot.docs) {
            batch.delete(doc.ref);
        }
        await batch.commit();
        console.log(`✅ Cleaned up ${oldUsageLogsSnapshot.docs.length} old usage logs`);
        return {
            success: true,
            message: 'Old usage logs collection cleaned up',
            deleted: oldUsageLogsSnapshot.docs.length,
        };
    }
    catch (error) {
        console.error('❌ Cleanup failed:', error);
        throw new functions.https.HttpsError('internal', `Cleanup failed: ${error}`);
    }
});
/**
 * Auto-cleanup old usage logs - runs daily at midnight Bangkok time
 * Deletes usage logs older than 7 days from all users' nested collections
 */
exports.autoCleanupOldUsageLogs = functions
    .runWith({ memory: '512MB', timeoutSeconds: 540 })
    .pubsub
    .schedule('0 0 * * *') // Every day at midnight
    .timeZone('Asia/Bangkok')
    .onRun(async (context) => {
    try {
        console.log('🧹 Starting auto-cleanup of old usage logs...');
        const db = admin.firestore();
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - 7); // 7 days ago
        const cutoffString = cutoffDate.toISOString().split('T')[0]; // YYYY-MM-DD
        console.log(`🗓️ Cleaning up usage logs older than: ${cutoffString}`);
        // Get all users
        const usersSnapshot = await db.collection('users').get();
        let totalDeleted = 0;
        let usersProcessed = 0;
        for (const userDoc of usersSnapshot.docs) {
            const userId = userDoc.id;
            usersProcessed++;
            try {
                // Query old usage logs for this user
                const usageLogsQuery = db
                    .collection('users')
                    .doc(userId)
                    .collection('usage_logs')
                    .where('date', '<', cutoffString);
                const usageLogsSnapshot = await usageLogsQuery.get();
                if (usageLogsSnapshot.docs.length > 0) {
                    // Delete old usage logs for this user
                    const batch = db.batch();
                    for (const doc of usageLogsSnapshot.docs) {
                        batch.delete(doc.ref);
                        totalDeleted++;
                    }
                    await batch.commit();
                    console.log(`✅ Cleaned up ${usageLogsSnapshot.docs.length} old usage logs for user: ${userId}`);
                }
            }
            catch (error) {
                console.error(`❌ Error cleaning up usage logs for user ${userId}:`, error);
            }
        }
        console.log(`🎉 Auto-cleanup completed: ${totalDeleted} usage logs deleted from ${usersProcessed} users`);
        return {
            success: true,
            message: 'Auto-cleanup completed',
            totalDeleted,
            usersProcessed,
            cutoffDate: cutoffString,
            executedAt: new Date().toISOString(),
        };
    }
    catch (error) {
        console.error('❌ Auto-cleanup failed:', error);
        throw error;
    }
});
/**
 * Get usage statistics for all users (admin function)
 */
exports.getAllUsersUsageStats = functions
    .runWith({ memory: '256MB', timeoutSeconds: 120 })
    .https.onCall(async (data, context) => {
    var _a, _b;
    // Verify authentication
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
    }
    // Check if user is admin
    const userDoc = await admin.firestore()
        .collection('users')
        .doc(context.auth.uid)
        .get();
    const userData = userDoc.data();
    if (!userData || userData.role !== 'admin') {
        throw new functions.https.HttpsError('permission-denied', 'Only admins can view usage statistics');
    }
    try {
        const db = admin.firestore();
        const today = new Date().toISOString().split('T')[0];
        // Get all users
        const usersSnapshot = await db.collection('users').get();
        let totalRequests = 0;
        let activeUsers = 0;
        const userStats = {};
        for (const userDoc of usersSnapshot.docs) {
            const userId = userDoc.id;
            // Check today's usage log for this user
            const todayUsageDoc = await db
                .collection('users')
                .doc(userId)
                .collection('usage_logs')
                .doc(today)
                .get();
            if (todayUsageDoc.exists) {
                const data = todayUsageDoc.data();
                const requestCount = data.requestCount || 0;
                totalRequests += requestCount;
                activeUsers++;
                userStats[userId] = {
                    requestCount,
                    remainingRequests: 80 - requestCount,
                    lastRequest: (_b = (_a = data.lastRequest) === null || _a === void 0 ? void 0 : _a.toDate()) === null || _b === void 0 ? void 0 : _b.toISOString(),
                };
            }
        }
        return {
            date: today,
            totalRequests,
            activeUsers,
            averageRequestsPerUser: activeUsers > 0 ? totalRequests / activeUsers : 0,
            userStats,
            generatedAt: new Date().toISOString(),
        };
    }
    catch (error) {
        console.error('❌ Failed to get usage statistics:', error);
        throw new functions.https.HttpsError('internal', `Failed to get usage statistics: ${error}`);
    }
});
//# sourceMappingURL=usage_logs_migration.js.map