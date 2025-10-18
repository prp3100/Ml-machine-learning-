"use strict";
/**
 * TensorFlow.js Service for DeepTutor
 * Provides advanced ML capabilities:
 * - Question similarity detection (Universal Sentence Encoder)
 * - Content moderation (Toxicity classification)
 * - Advanced sentiment analysis with embeddings
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getModelStatus = exports.clearModelCache = exports.clusterTexts = exports.compareTexts = exports.getBatchEmbeddings = exports.getTextEmbedding = exports.checkToxicity = exports.findSimilarQuestions = void 0;
const tf = require("@tensorflow/tfjs");
const use = require("@tensorflow-models/universal-sentence-encoder");
const toxicity = require("@tensorflow-models/toxicity");
// Cache for loaded models
let useModel = null;
let toxicityModel = null;
/**
 * Load Universal Sentence Encoder model
 * Cached after first load
 */
async function loadUSEModel() {
    if (!useModel) {
        console.log('📦 Loading Universal Sentence Encoder...');
        useModel = await use.load();
        console.log('✅ Universal Sentence Encoder loaded');
    }
    return useModel;
}
/**
 * Load Toxicity model
 * Cached after first load
 */
async function loadToxicityModel() {
    if (!toxicityModel) {
        console.log('📦 Loading Toxicity Classifier...');
        // Threshold 0.7 = 70% confidence
        // Load all toxicity labels
        toxicityModel = await toxicity.load(0.7, []);
        console.log('✅ Toxicity Classifier loaded');
    }
    return toxicityModel;
}
/**
 * Find similar questions using Universal Sentence Encoder
 * Uses cosine similarity to compare question embeddings
 */
async function findSimilarQuestions(userQuestion, knowledgeBase, topK = 3) {
    var _a;
    try {
        const model = await loadUSEModel();
        // Create embeddings
        const questionEmbedding = await model.embed([userQuestion]);
        const kbQuestions = knowledgeBase.map(item => item.question);
        const kbEmbeddings = await model.embed(kbQuestions);
        // Get embedding arrays
        const questionVector = await questionEmbedding.array();
        const kbVectors = await kbEmbeddings.array();
        // Calculate cosine similarities
        const similarities = [];
        for (let i = 0; i < knowledgeBase.length; i++) {
            const similarity = cosineSimilarity(questionVector[0], kbVectors[i]);
            similarities.push(similarity);
        }
        // Get top K matches
        const matches = similarities
            .map((sim, idx) => ({
            question: knowledgeBase[idx].question,
            answer: knowledgeBase[idx].answer,
            id: knowledgeBase[idx].id,
            similarity: Math.round(sim * 100) / 100,
        }))
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, topK);
        // Dispose tensors to free memory
        questionEmbedding.dispose();
        kbEmbeddings.dispose();
        return {
            query: userQuestion,
            matches,
            shouldShowExisting: ((_a = matches[0]) === null || _a === void 0 ? void 0 : _a.similarity) > 0.85,
        };
    }
    catch (error) {
        console.error('❌ Error finding similar questions:', error);
        throw error;
    }
}
exports.findSimilarQuestions = findSimilarQuestions;
/**
 * Calculate cosine similarity between two vectors
 */
function cosineSimilarity(a, b) {
    if (a.length !== b.length) {
        throw new Error('Vectors must have same length');
    }
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
/**
 * Check text for toxic content
 * Returns safety assessment and toxicity types
 */
async function checkToxicity(text) {
    try {
        const model = await loadToxicityModel();
        // Classify text
        const predictions = await model.classify([text]);
        // Process results
        const toxicLabels = [];
        const detailedPredictions = [];
        predictions.forEach((pred) => {
            const match = pred.results[0].match;
            const probability = Math.max(...pred.results[0].probabilities);
            detailedPredictions.push({
                label: pred.label,
                match,
                probability: Math.round(probability * 100) / 100,
            });
            if (match) {
                toxicLabels.push(pred.label);
            }
        });
        // Determine if should block
        const criticalToxicity = ['threat', 'identity_attack', 'severe_toxicity'];
        const shouldBlock = toxicLabels.some(label => criticalToxicity.includes(label));
        return {
            isSafe: toxicLabels.length === 0,
            toxicityTypes: toxicLabels,
            shouldBlock,
            predictions: detailedPredictions,
        };
    }
    catch (error) {
        console.error('❌ Error checking toxicity:', error);
        throw error;
    }
}
exports.checkToxicity = checkToxicity;
/**
 * Get text embedding using Universal Sentence Encoder
 * Returns 512-dimensional vector
 */
async function getTextEmbedding(text) {
    try {
        const model = await loadUSEModel();
        const embedding = await model.embed([text]);
        const embeddingArray = await embedding.array();
        const vector = embeddingArray[0];
        // Dispose tensor
        embedding.dispose();
        return {
            embedding: vector,
            dimension: vector.length,
        };
    }
    catch (error) {
        console.error('❌ Error getting embedding:', error);
        throw error;
    }
}
exports.getTextEmbedding = getTextEmbedding;
/**
 * Batch process multiple texts for embeddings
 * More efficient than processing one by one
 */
async function getBatchEmbeddings(texts) {
    var _a;
    try {
        const model = await loadUSEModel();
        const embeddings = await model.embed(texts);
        const embeddingsArray = await embeddings.array();
        // Dispose tensor
        embeddings.dispose();
        return {
            embeddings: embeddingsArray,
            dimension: ((_a = embeddingsArray[0]) === null || _a === void 0 ? void 0 : _a.length) || 0,
        };
    }
    catch (error) {
        console.error('❌ Error getting batch embeddings:', error);
        throw error;
    }
}
exports.getBatchEmbeddings = getBatchEmbeddings;
/**
 * Compare two texts for semantic similarity
 * Returns similarity score 0-1
 */
async function compareTexts(text1, text2) {
    try {
        const model = await loadUSEModel();
        const embeddings = await model.embed([text1, text2]);
        const embeddingsArray = await embeddings.array();
        const similarity = cosineSimilarity(embeddingsArray[0], embeddingsArray[1]);
        // Dispose tensor
        embeddings.dispose();
        return {
            similarity: Math.round(similarity * 100) / 100,
            isHighlySimilar: similarity > 0.8,
        };
    }
    catch (error) {
        console.error('❌ Error comparing texts:', error);
        throw error;
    }
}
exports.compareTexts = compareTexts;
/**
 * Cluster texts by similarity
 * Groups similar texts together
 */
async function clusterTexts(texts, threshold = 0.7) {
    try {
        if (texts.length === 0) {
            return [];
        }
        const model = await loadUSEModel();
        const embeddings = await model.embed(texts);
        const embeddingsArray = await embeddings.array();
        const clusters = [];
        const used = new Set();
        for (let i = 0; i < texts.length; i++) {
            if (used.has(i))
                continue;
            const cluster = {
                representative: texts[i],
                members: [texts[i]],
                avgSimilarity: 1.0,
            };
            const similarities = [];
            for (let j = i + 1; j < texts.length; j++) {
                if (used.has(j))
                    continue;
                const similarity = cosineSimilarity(embeddingsArray[i], embeddingsArray[j]);
                if (similarity >= threshold) {
                    cluster.members.push(texts[j]);
                    similarities.push(similarity);
                    used.add(j);
                }
            }
            used.add(i);
            if (similarities.length > 0) {
                cluster.avgSimilarity =
                    Math.round((similarities.reduce((a, b) => a + b, 0) / similarities.length) * 100) / 100;
            }
            clusters.push(cluster);
        }
        // Dispose tensors
        embeddings.dispose();
        return clusters.sort((a, b) => b.members.length - a.members.length);
    }
    catch (error) {
        console.error('❌ Error clustering texts:', error);
        throw error;
    }
}
exports.clusterTexts = clusterTexts;
/**
 * Clear model cache to free memory
 */
function clearModelCache() {
    if (useModel) {
        console.log('🧹 Clearing USE model cache');
        useModel = null;
    }
    if (toxicityModel) {
        console.log('🧹 Clearing Toxicity model cache');
        toxicityModel = null;
    }
    // Clear TensorFlow backend
    tf.dispose();
}
exports.clearModelCache = clearModelCache;
/**
 * Get model loading status
 */
function getModelStatus() {
    return {
        use: useModel !== null,
        toxicity: toxicityModel !== null,
    };
}
exports.getModelStatus = getModelStatus;
//# sourceMappingURL=tensorflow_service.js.map