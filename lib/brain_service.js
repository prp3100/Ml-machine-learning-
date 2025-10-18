"use strict";
/**
 * Brain.js Service for DeepTutor
 * Simple Neural Networks for predictions and classifications
 * - Question difficulty prediction
 * - Student score prediction
 * - Learning pattern detection
 * - Mood classification
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.clearNetworkCache = exports.getNetworkStats = exports.batchPredictDifficulty = exports.loadDifficultyModel = exports.saveDifficultyModel = exports.classifyMood = exports.analyzeLearningPattern = exports.predictScore = exports.predictDifficulty = void 0;
const brain = require("brain.js");
const admin = require("firebase-admin");
const db = admin.firestore();
// Global neural networks (cached after training)
let difficultyNet = null;
let scoreNet = null;
let moodNet = null;
/**
 * Extract features from question text
 */
function extractQuestionFeatures(question) {
    const words = question.split(/\s+/).filter(w => w.length > 0);
    const avgWordLength = words.reduce((sum, w) => sum + w.length, 0) / (words.length || 1);
    return {
        wordCount: Math.min(words.length / 50, 1),
        avgWordLength: Math.min(avgWordLength / 15, 1),
        hasNumbers: /\d/.test(question) ? 1 : 0,
        hasMath: /[+\-*/=∫∑√]/.test(question) ? 1 : 0,
        questionMarkCount: Math.min((question.match(/\?/g) || []).length / 3, 1),
    };
}
/**
 * Predict question difficulty
 * Returns difficulty score 0-1 and level classification
 */
function predictDifficulty(question) {
    // Ensure network is trained
    if (!difficultyNet) {
        difficultyNet = trainDifficultyNetwork();
    }
    // Extract features
    const features = extractQuestionFeatures(question);
    // Predict
    const output = difficultyNet.run(features);
    const difficulty = Array.isArray(output) ? output[0] : output;
    // Classify level
    let level;
    let grade;
    if (difficulty < 0.3) {
        level = 'easy';
        grade = 'ป.4-ป.6';
    }
    else if (difficulty < 0.6) {
        level = 'medium';
        grade = 'ม.1-ม.3';
    }
    else {
        level = 'hard';
        grade = 'ม.4-ม.6';
    }
    return {
        difficulty: Math.round(difficulty * 100) / 100,
        level,
        grade,
        confidence: 0.8, // Can be calculated from network training stats
    };
}
exports.predictDifficulty = predictDifficulty;
/**
 * Train difficulty prediction network
 * Uses sample training data
 */
function trainDifficultyNetwork() {
    const net = new brain.NeuralNetwork({
        hiddenLayers: [10, 5],
        activation: 'sigmoid',
    });
    // Training data: question features → difficulty (0-1)
    const trainingData = [
        // Easy questions
        { input: { wordCount: 0.1, avgWordLength: 0.2, hasNumbers: 0, hasMath: 0, questionMarkCount: 0.33 }, output: [0.1] },
        { input: { wordCount: 0.15, avgWordLength: 0.25, hasNumbers: 1, hasMath: 0, questionMarkCount: 0.33 }, output: [0.15] },
        { input: { wordCount: 0.2, avgWordLength: 0.3, hasNumbers: 0, hasMath: 0, questionMarkCount: 0.33 }, output: [0.2] },
        // Medium questions
        { input: { wordCount: 0.3, avgWordLength: 0.4, hasNumbers: 1, hasMath: 1, questionMarkCount: 0.33 }, output: [0.5] },
        { input: { wordCount: 0.35, avgWordLength: 0.45, hasNumbers: 1, hasMath: 1, questionMarkCount: 0.66 }, output: [0.55] },
        { input: { wordCount: 0.4, avgWordLength: 0.5, hasNumbers: 1, hasMath: 1, questionMarkCount: 0.33 }, output: [0.5] },
        // Hard questions
        { input: { wordCount: 0.6, avgWordLength: 0.7, hasNumbers: 1, hasMath: 1, questionMarkCount: 0.66 }, output: [0.8] },
        { input: { wordCount: 0.7, avgWordLength: 0.8, hasNumbers: 1, hasMath: 1, questionMarkCount: 1 }, output: [0.9] },
        { input: { wordCount: 0.8, avgWordLength: 0.9, hasNumbers: 1, hasMath: 1, questionMarkCount: 0.66 }, output: [0.85] },
    ];
    // Train
    net.train(trainingData, {
        iterations: 20000,
        errorThresh: 0.005,
    });
    console.log('✅ Difficulty prediction network trained');
    return net;
}
/**
 * Predict student exam score based on behavior
 */
function predictScore(behaviorData) {
    // Ensure network is trained
    if (!scoreNet) {
        scoreNet = trainScoreNetwork();
    }
    // Normalize inputs
    const normalized = {
        studyHours: Math.min(behaviorData.studyHours / 50, 1),
        quizAttempts: Math.min(behaviorData.quizAttempts / 20, 1),
        completionRate: behaviorData.completionRate,
        avgQuizScore: Math.min((behaviorData.avgQuizScore || 50) / 100, 1),
    };
    // Predict
    const output = scoreNet.run(normalized);
    const normalizedScore = Array.isArray(output) ? output[0] : output;
    const predictedScore = Math.round(normalizedScore * 100);
    // Generate recommendation
    const recommendation = generateScoreRecommendation(predictedScore, behaviorData);
    return {
        predictedScore,
        confidence: 0.85,
        recommendation,
    };
}
exports.predictScore = predictScore;
/**
 * Train score prediction network
 */
function trainScoreNetwork() {
    const net = new brain.NeuralNetwork({
        hiddenLayers: [16, 8],
        activation: 'sigmoid',
    });
    // Training data: behavior → score
    const trainingData = [
        // Low performers
        { input: { studyHours: 0.1, quizAttempts: 0.15, completionRate: 0.4, avgQuizScore: 0.5 }, output: [0.55] },
        { input: { studyHours: 0.15, quizAttempts: 0.2, completionRate: 0.5, avgQuizScore: 0.55 }, output: [0.6] },
        { input: { studyHours: 0.2, quizAttempts: 0.25, completionRate: 0.55, avgQuizScore: 0.6 }, output: [0.65] },
        // Medium performers
        { input: { studyHours: 0.3, quizAttempts: 0.35, completionRate: 0.7, avgQuizScore: 0.7 }, output: [0.75] },
        { input: { studyHours: 0.35, quizAttempts: 0.4, completionRate: 0.75, avgQuizScore: 0.75 }, output: [0.78] },
        { input: { studyHours: 0.4, quizAttempts: 0.45, completionRate: 0.8, avgQuizScore: 0.77 }, output: [0.8] },
        // High performers
        { input: { studyHours: 0.5, quizAttempts: 0.6, completionRate: 0.85, avgQuizScore: 0.85 }, output: [0.88] },
        { input: { studyHours: 0.6, quizAttempts: 0.7, completionRate: 0.9, avgQuizScore: 0.9 }, output: [0.92] },
        { input: { studyHours: 0.7, quizAttempts: 0.8, completionRate: 0.95, avgQuizScore: 0.95 }, output: [0.95] },
    ];
    net.train(trainingData, {
        iterations: 20000,
        errorThresh: 0.005,
    });
    console.log('✅ Score prediction network trained');
    return net;
}
/**
 * Generate study recommendations based on predicted score
 */
function generateScoreRecommendation(predictedScore, behaviorData) {
    if (predictedScore >= 85) {
        return {
            status: 'excellent',
            message: 'เตรียมตัวได้ดีมาก! คาดว่าจะได้คะแนนสูง',
            actions: ['รักษาฟอร์ม', 'Review ก่อนสอบ 1-2 วัน', 'พักผ่อนให้เพียงพอ'],
        };
    }
    if (predictedScore >= 75) {
        return {
            status: 'good',
            message: 'ทำได้ดี แต่ยังปรับปรุงได้อีก',
            actions: [
                'Focus ที่หัวข้อที่ยังไม่แน่ใจ',
                'ทำแบบทดสอบเพิ่มอีก 2-3 ชุด',
                'ทบทวนเนื้อหาที่สำคัญ',
            ],
        };
    }
    if (predictedScore >= 60) {
        return {
            status: 'moderate',
            message: `คะแนนคาดการณ์: ${predictedScore}% - ควรเพิ่มความพยายาม`,
            actions: [
                `เพิ่มเวลาเรียนอีก ${Math.ceil(5 - behaviorData.studyHours)} ชั่วโมง/สัปดาห์`,
                'ทำแบบฝึกหัดให้ครบทุกข้อ',
                'ขอความช่วยเหลือจากครูในส่วนที่ไม่เข้าใจ',
            ],
        };
    }
    return {
        status: 'urgent',
        message: '⚠️ ต้องเพิ่มความพยายามอย่างมาก!',
        actions: [
            `เพิ่มเวลาเรียนทันที อย่างน้อย ${Math.ceil(10 - behaviorData.studyHours)} ชั่วโมง/สัปดาห์`,
            'ทำแบบทดสอบทุกวัน',
            'เข้าคอร์สเสริมหรือติวเพิ่ม',
            'ขอความช่วยเหลือจากครูด่วน',
        ],
    };
}
/**
 * Analyze learning patterns from student activity
 */
async function analyzeLearningPattern(userId) {
    try {
        // Get student activities from Firestore
        const activitiesSnapshot = await db
            .collection('student_activities')
            .where('userId', '==', userId)
            .orderBy('timestamp', 'desc')
            .limit(100)
            .get();
        if (activitiesSnapshot.empty) {
            return {
                bestStudyTimes: [],
                recommendation: 'ยังไม่มีข้อมูลเพียงพอ เริ่มเรียนเพื่อให้ระบบวิเคราะห์',
                patterns: [],
            };
        }
        const activities = activitiesSnapshot.docs.map(doc => (Object.assign(Object.assign({}, doc.data()), { timestamp: doc.data().timestamp.toDate() })));
        // Analyze each activity
        const patterns = activities.map((activity) => {
            const hour = activity.timestamp.getHours();
            const day = activity.timestamp.getDay();
            const score = activity.score || 0;
            return {
                hour,
                day,
                score,
                effectiveness: score / 100,
                timestamp: activity.timestamp,
            };
        });
        // Group by hour and calculate average effectiveness
        const hourEffectiveness = {};
        patterns.forEach((p) => {
            if (!hourEffectiveness[p.hour]) {
                hourEffectiveness[p.hour] = { total: 0, count: 0 };
            }
            hourEffectiveness[p.hour].total += p.effectiveness;
            hourEffectiveness[p.hour].count += 1;
        });
        // Calculate averages and find best times
        const bestTimes = Object.entries(hourEffectiveness)
            .map(([hour, data]) => ({
            time: `${hour.padStart(2, '0')}:00`,
            hour: parseInt(hour),
            day: 'ทุกวัน',
            effectiveness: Math.round((data.total / data.count) * 100) / 100,
        }))
            .sort((a, b) => b.effectiveness - a.effectiveness)
            .slice(0, 3);
        const recommendation = bestTimes.length > 0
            ? `ควรเรียนช่วง ${bestTimes[0].time} น. จะได้ผลดีที่สุด (ประสิทธิภาพ ${(bestTimes[0].effectiveness * 100).toFixed(0)}%)`
            : 'เรียนต่อเนื่องเพื่อให้ระบบวิเคราะห์ pattern';
        return {
            bestStudyTimes: bestTimes,
            recommendation,
            patterns,
        };
    }
    catch (error) {
        console.error('❌ Error analyzing learning pattern:', error);
        throw error;
    }
}
exports.analyzeLearningPattern = analyzeLearningPattern;
/**
 * Classify mood from text using LSTM
 */
function classifyMood(text) {
    // Ensure network is trained
    if (!moodNet) {
        moodNet = trainMoodNetwork();
    }
    try {
        // Extract features
        const lower = text.toLowerCase();
        const features = {
            hasPositive: /ขอบคุณ|ดี|สนุก|เข้าใจ|ชอบ/.test(lower) ? 1 : 0,
            hasNegative: /ไม่|งง|ยาก|เหนื่อย|หงุดหงิด/.test(lower) ? 1 : 0,
            hasFrustration: /พยายาม.*ไม่ได้|ทำไม่ได้|เบื่อ/.test(lower) ? 1 : 0,
            hasQuestion: /ทำไม|อย่างไร|ได้ไหม/.test(lower) ? 1 : 0,
            length: Math.min(text.length / 100, 1),
        };
        // Run network
        const output = moodNet.run(features);
        // Find mood with highest probability
        let maxProb = 0;
        let predictedMood = 'neutral';
        if (typeof output === 'object') {
            Object.entries(output).forEach(([mood, prob]) => {
                if (typeof prob === 'number' && prob > maxProb) {
                    maxProb = prob;
                    predictedMood = mood;
                }
            });
        }
        return {
            mood: predictedMood,
            confidence: Math.round(maxProb * 100) / 100,
        };
    }
    catch (error) {
        console.warn('⚠️ Mood classification failed:', error);
        return {
            mood: 'neutral',
            confidence: 0,
        };
    }
}
exports.classifyMood = classifyMood;
/**
 * Train mood classification network
 * Uses simple features from text
 */
function trainMoodNetwork() {
    const net = new brain.NeuralNetwork({
        hiddenLayers: [8, 4],
    });
    // Extract simple features from Thai text
    const extractMoodFeatures = (text) => {
        const lower = text.toLowerCase();
        return {
            hasPositive: /ขอบคุณ|ดี|สนุก|เข้าใจ|ชอบ/.test(lower) ? 1 : 0,
            hasNegative: /ไม่|งง|ยาก|เหนื่อย|หงุดหงิด/.test(lower) ? 1 : 0,
            hasFrustration: /พยายาม.*ไม่ได้|ทำไม่ได้|เบื่อ/.test(lower) ? 1 : 0,
            hasQuestion: /ทำไม|อย่างไร|ได้ไหม/.test(lower) ? 1 : 0,
            length: Math.min(text.length / 100, 1),
        };
    };
    // Training data with features
    const trainingData = [
        { input: extractMoodFeatures('เข้าใจแล้ว ขอบคุณมากครับ'), output: { happy: 1 } },
        { input: extractMoodFeatures('สนุกมาก ชอบเนื้อหานี้'), output: { happy: 1 } },
        { input: extractMoodFeatures('ดีมาก เรียนได้ดี'), output: { happy: 1 } },
        { input: extractMoodFeatures('งง ไม่เข้าใจเลย'), output: { confused: 1 } },
        { input: extractMoodFeatures('ทำไมมันถึงเป็นอย่างนี้'), output: { confused: 1 } },
        { input: extractMoodFeatures('พยายามหลายครั้งแล้ว ยังไม่ได้'), output: { frustrated: 1 } },
        { input: extractMoodFeatures('เหนื่อยแล้ว ทำไม่ได้สักที'), output: { frustrated: 1 } },
        { input: extractMoodFeatures('ครับ เข้าใจ'), output: { neutral: 1 } },
        { input: extractMoodFeatures('โอเค'), output: { neutral: 1 } },
    ];
    net.train(trainingData, {
        iterations: 20000,
        errorThresh: 0.005,
    });
    console.log('✅ Mood classification network trained');
    return net;
}
/**
 * Save trained model to Firestore
 */
async function saveDifficultyModel() {
    if (!difficultyNet) {
        difficultyNet = trainDifficultyNetwork();
    }
    const modelJson = difficultyNet.toJSON();
    await db.collection('ml_models').doc('difficulty_predictor').set({
        model: JSON.stringify(modelJson),
        trainedAt: admin.firestore.FieldValue.serverTimestamp(),
        version: '1.0.0',
    });
    console.log('✅ Difficulty model saved to Firestore');
}
exports.saveDifficultyModel = saveDifficultyModel;
/**
 * Load difficulty model from Firestore
 */
async function loadDifficultyModel() {
    try {
        const doc = await db.collection('ml_models').doc('difficulty_predictor').get();
        if (!doc.exists) {
            console.log('⚠️ No saved model found, training new one');
            difficultyNet = trainDifficultyNetwork();
            return;
        }
        const data = doc.data();
        const modelJson = JSON.parse((data === null || data === void 0 ? void 0 : data.model) || '{}');
        difficultyNet = new brain.NeuralNetwork();
        difficultyNet.fromJSON(modelJson);
        console.log('✅ Difficulty model loaded from Firestore');
    }
    catch (error) {
        console.error('❌ Error loading model:', error);
        difficultyNet = trainDifficultyNetwork();
    }
}
exports.loadDifficultyModel = loadDifficultyModel;
/**
 * Batch predict difficulty for multiple questions
 */
function batchPredictDifficulty(questions) {
    return questions.map(q => predictDifficulty(q));
}
exports.batchPredictDifficulty = batchPredictDifficulty;
/**
 * Get network statistics
 */
function getNetworkStats() {
    return {
        difficultyNet: difficultyNet !== null,
        scoreNet: scoreNet !== null,
        moodNet: moodNet !== null,
    };
}
exports.getNetworkStats = getNetworkStats;
/**
 * Clear network cache to retrain
 */
function clearNetworkCache() {
    difficultyNet = null;
    scoreNet = null;
    moodNet = null;
    console.log('🧹 Brain.js network cache cleared');
}
exports.clearNetworkCache = clearNetworkCache;
//# sourceMappingURL=brain_service.js.map