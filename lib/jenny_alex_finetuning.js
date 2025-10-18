"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.jennyAlexFineTuning = void 0;
const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
/**
 * Jenny Alex Fine-Tuning Function
 * This function creates and manages fine-tuned models for Jenny Alex character
 * using Vertex AI's fine-tuning capabilities
 */
// Initialize Firestore
const db = admin.firestore();
exports.jennyAlexFineTuning = functions
    .runWith({
    memory: '2GB',
    timeoutSeconds: 540,
})
    .https.onCall(async (data, context) => {
    try {
        // Verify authentication (automatic with onCall)
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated to use fine-tuning features');
        }
        const { action } = data;
        if (!action) {
            throw new functions.https.HttpsError('invalid-argument', 'Action is required');
        }
        switch (action) {
            case 'create_dataset':
                return await createTrainingDataset(data, context);
            case 'start_training':
                return await startFineTuning(data, context);
            case 'check_status':
                return await checkTrainingStatus(data, context);
            case 'get_models':
                return await getFineTunedModels(data, context);
            case 'deploy_model':
                return await deployFineTunedModel(data, context);
            default:
                throw new functions.https.HttpsError('invalid-argument', `Invalid action: ${action}`);
        }
    }
    catch (error) {
        console.error('❌ Jenny Alex Fine-Tuning Error:', error);
        // Re-throw if already HttpsError
        if (error instanceof functions.https.HttpsError) {
            throw error;
        }
        // Otherwise wrap in HttpsError
        throw new functions.https.HttpsError('internal', error instanceof Error ? error.message : String(error));
    }
});
/**
 * Create training dataset for AI fine-tuning (Jenny Alex or Custom AI)
 */
async function createTrainingDataset(data, context) {
    try {
        const { datasetName, trainingData, characterId = 'jenny_alex' } = data;
        if (!datasetName || !trainingData || !Array.isArray(trainingData)) {
            throw new functions.https.HttpsError('invalid-argument', 'Dataset name and training data are required');
        }
        // Get access token for Vertex AI
        const accessToken = await admin.credential.applicationDefault().getAccessToken();
        const bearerToken = accessToken.access_token;
        const projectId = 'deeptutor-ai-2025';
        const location = 'us-central1';
        const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/datasets`;
        // Prepare training data in Vertex AI format
        const defaultInstruction = characterId === 'jenny_alex'
            ? 'Act as Jenny Alex, a female English teacher who uses "ดิฉัน" when referring to herself'
            : characterId === 'wealthy_huffington'
                ? 'Act as Professor Wealthy Huffington, a male business professor who uses "ผม" when referring to himself'
                : 'Act as a helpful AI Assistant';
        const formattedData = trainingData.map((item) => ({
            input_text: item.input,
            output_text: item.output,
            instruction: item.instruction || defaultInstruction,
        }));
        const characterName = characterId === 'jenny_alex'
            ? 'Jenny Alex female English teacher'
            : characterId === 'wealthy_huffington'
                ? 'Wealthy Huffington male business professor'
                : 'Custom AI';
        const requestBody = {
            display_name: datasetName,
            description: `Training dataset for ${characterName} fine-tuning`,
            metadata_schema_uri: 'gs://google-cloud-aiplatform/schema/dataset/metadata/text_1.0.0.yaml',
            metadata: {
                input_config: {
                    gcs_source: {
                        uris: [], // Will be populated with uploaded data
                    },
                },
            },
        };
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${bearerToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Dataset creation failed: ${errorText}`);
        }
        const result = await response.json();
        // Save dataset info to Firestore
        await db.collection('ai_training_datasets').add({
            characterId: characterId,
            name: datasetName,
            datasetId: result.name,
            trainingData: formattedData,
            status: 'created',
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            userId: context.auth.uid,
        });
        return {
            success: true,
            datasetId: result.name,
            message: 'Dataset created successfully',
        };
    }
    catch (error) {
        console.error('Error creating dataset:', error);
        throw new functions.https.HttpsError('internal', error instanceof Error ? error.message : String(error));
    }
}
/**
 * Start fine-tuning process (Jenny Alex or Custom AI)
 * Auto-creates dataset from Firestore training data
 */
async function startFineTuning(data, context) {
    try {
        const { baseModel, customName, characterId = 'jenny_alex' } = data;
        if (!baseModel) {
            throw new functions.https.HttpsError('invalid-argument', 'Base model is required');
        }
        // ✅ Auto-fetch training data from Firestore
        console.log(`📋 Fetching training data for ${characterId}...`);
        const trainingDocs = await db.collection('ai_training_datasets')
            .where('characterId', '==', characterId)
            .where('isApproved', '==', true)
            .get();
        if (trainingDocs.empty) {
            throw new functions.https.HttpsError('failed-precondition', `No approved training data found for ${characterId}`);
        }
        if (trainingDocs.size < 100) {
            throw new functions.https.HttpsError('failed-precondition', `Need at least 100 approved training data. Found: ${trainingDocs.size}`);
        }
        console.log(`✅ Found ${trainingDocs.size} training examples`);
        // Note: For now, we'll use a simple datasetId approach
        // In production, you would:
        // 1. Format training data to JSONL
        // 2. Upload to Cloud Storage
        // 3. Create proper Vertex AI dataset
        // 4. Use the real datasetId
        // For now, using characterId + timestamp as placeholder
        const datasetId = `${characterId}_dataset_${Date.now()}`;
        const accessToken = await admin.credential.applicationDefault().getAccessToken();
        const bearerToken = accessToken.access_token;
        const projectId = 'deeptutor-ai-2025';
        const location = 'us-central1';
        const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${baseModel}:fineTune`;
        const characterName = characterId === 'jenny_alex'
            ? 'Jenny Alex female English teacher'
            : characterId === 'wealthy_huffington'
                ? 'Wealthy Huffington male business professor'
                : 'Custom AI';
        const requestBody = {
            dataset_id: datasetId,
            display_name: customName || `${characterName} Fine-tuned Model ${Date.now()}`,
            description: `Fine-tuned model for ${characterName} character`,
            hyperparameters: {
                learning_rate: 0.001,
                batch_size: 4,
                num_epochs: 3,
            },
        };
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${bearerToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Fine-tuning failed: ${errorText}`);
        }
        const result = await response.json();
        // Save training job info to Firestore
        await db.collection('ai_training_jobs').add({
            characterId: characterId,
            jobId: result.name,
            datasetId: datasetId,
            baseModel: baseModel,
            customName: customName,
            status: 'running',
            startedAt: admin.firestore.FieldValue.serverTimestamp(),
            userId: context.auth.uid,
        });
        return {
            success: true,
            jobId: result.name,
            message: 'Fine-tuning started successfully',
        };
    }
    catch (error) {
        console.error('Error starting fine-tuning:', error);
        throw new functions.https.HttpsError('internal', error instanceof Error ? error.message : String(error));
    }
}
/**
 * Check training status
 */
async function checkTrainingStatus(data, context) {
    try {
        const { jobId } = data;
        if (!jobId) {
            throw new functions.https.HttpsError('invalid-argument', 'Job ID is required');
        }
        const accessToken = await admin.credential.applicationDefault().getAccessToken();
        const bearerToken = accessToken.access_token;
        const response = await fetch(jobId, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${bearerToken}`,
            },
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Status check failed: ${errorText}`);
        }
        const result = await response.json();
        // Update status in Firestore
        await db.collection('ai_training_jobs')
            .where('jobId', '==', jobId)
            .get()
            .then(async (snapshot) => {
            if (!snapshot.empty) {
                const doc = snapshot.docs[0];
                await doc.ref.update({
                    status: result.state,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                });
            }
        });
        return {
            success: true,
            status: result.state,
            progress: result.progress,
            message: 'Status retrieved successfully',
        };
    }
    catch (error) {
        console.error('Error checking status:', error);
        throw new functions.https.HttpsError('internal', error instanceof Error ? error.message : String(error));
    }
}
/**
 * Get available fine-tuned models (filter by character)
 */
async function getFineTunedModels(data, context) {
    try {
        const { characterId } = data;
        const accessToken = await admin.credential.applicationDefault().getAccessToken();
        const bearerToken = accessToken.access_token;
        const projectId = 'deeptutor-ai-2025';
        const location = 'us-central1';
        const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/models`;
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${bearerToken}`,
            },
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Failed to fetch models: ${errorText}`);
        }
        const result = await response.json();
        // Filter by character if specified
        let filteredModels = result.models || [];
        if (characterId) {
            const searchTerm = characterId === 'jenny_alex' ? 'Jenny Alex' : 'Custom AI';
            filteredModels = filteredModels.filter((model) => {
                var _a, _b;
                return ((_a = model.displayName) === null || _a === void 0 ? void 0 : _a.includes(searchTerm)) ||
                    ((_b = model.description) === null || _b === void 0 ? void 0 : _b.includes(searchTerm));
            });
        }
        return {
            success: true,
            models: filteredModels,
            characterId: characterId,
            message: 'Models retrieved successfully',
        };
    }
    catch (error) {
        console.error('Error fetching models:', error);
        throw new functions.https.HttpsError('internal', error instanceof Error ? error.message : String(error));
    }
}
/**
 * Deploy fine-tuned model (Jenny Alex or Custom AI)
 */
async function deployFineTunedModel(data, context) {
    try {
        const { modelId, endpointName, characterId = 'jenny_alex' } = data;
        if (!modelId) {
            throw new functions.https.HttpsError('invalid-argument', 'Model ID is required');
        }
        const accessToken = await admin.credential.applicationDefault().getAccessToken();
        const bearerToken = accessToken.access_token;
        const projectId = 'deeptutor-ai-2025';
        const location = 'us-central1';
        const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/endpoints`;
        const characterName = characterId === 'jenny_alex'
            ? 'Jenny Alex'
            : characterId === 'wealthy_huffington'
                ? 'Wealthy Huffington'
                : 'Custom AI';
        const requestBody = {
            display_name: endpointName || `${characterName} Endpoint ${Date.now()}`,
            description: `Deployed endpoint for ${characterName} fine-tuned model`,
            deployed_model: {
                model: modelId,
                display_name: `${characterName} Model`,
                automatic_resources: {
                    min_replica_count: 1,
                    max_replica_count: 3,
                },
            },
        };
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${bearerToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Model deployment failed: ${errorText}`);
        }
        const result = await response.json();
        // Save deployment info to Firestore
        await db.collection('ai_deployments').add({
            characterId: characterId,
            endpointId: result.name,
            modelId: modelId,
            endpointName: endpointName,
            status: 'deploying',
            deployedAt: admin.firestore.FieldValue.serverTimestamp(),
            userId: context.auth.uid,
        });
        return {
            success: true,
            endpointId: result.name,
            message: 'Model deployment started successfully',
        };
    }
    catch (error) {
        console.error('Error deploying model:', error);
        throw new functions.https.HttpsError('internal', error instanceof Error ? error.message : String(error));
    }
}
//# sourceMappingURL=jenny_alex_finetuning.js.map