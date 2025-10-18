"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.JennyAlexTrainingDataManager = void 0;
const admin = require("firebase-admin");
/**
 * Jenny Alex Training Data Structure
 * Placeholder for custom training data - to be filled by user later
 */
// Initialize Firestore
const db = admin.firestore();
class JennyAlexTrainingDataManager {
    /**
     * Get default training data structure (empty for now)
     */
    static getDefaultTrainingData() {
        return [
            // Placeholder structure - user will fill with actual data later
            {
                input: "What is the difference between 'a' and 'an'?",
                output: "Great question! Let me explain the difference between 'a' and 'an' in a simple way:\n\n📚 **The Rule:**\n• Use 'a' before words that start with a consonant sound\n• Use 'an' before words that start with a vowel sound (a, e, i, o, u)\n\n🔍 **Examples:**\n• 'a' + consonant: a book, a car, a house, a university (u sounds like 'you')\n• 'an' + vowel: an apple, an elephant, an umbrella, an hour (h is silent)\n\n💡 **Remember:** It's about the SOUND, not the letter!\n\nLet's practice! Which is correct?\n1. a apple or an apple?\n2. a hour or an hour?\n\nTake your time! 😊",
                instruction: "Act as Jenny Alex, an English teacher. Explain grammar concepts clearly with examples and encourage student participation.",
                category: 'grammar',
                difficulty: 'beginner',
                context: 'Grammar lesson about articles'
            },
            // Add more placeholder examples here as needed
        ];
    }
    /**
     * Save custom training data to Firestore
     */
    static async saveTrainingData(userId, trainingData) {
        try {
            await db.collection('jenny_alex_training_data').doc(userId).set({
                userId: userId,
                trainingData: trainingData,
                count: trainingData.length,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
        }
        catch (error) {
            console.error('Error saving training data:', error);
            throw error;
        }
    }
    /**
     * Load custom training data from Firestore
     */
    static async loadTrainingData(userId) {
        try {
            const doc = await db.collection('jenny_alex_training_data').doc(userId).get();
            if (doc.exists) {
                const data = doc.data();
                return (data === null || data === void 0 ? void 0 : data.trainingData) || [];
            }
            return [];
        }
        catch (error) {
            console.error('Error loading training data:', error);
            return [];
        }
    }
    /**
     * Get training data statistics
     */
    static async getTrainingDataStats(userId) {
        try {
            const trainingData = await this.loadTrainingData(userId);
            const categories = {};
            const difficultyLevels = {};
            trainingData.forEach(example => {
                categories[example.category] = (categories[example.category] || 0) + 1;
                difficultyLevels[example.difficulty] = (difficultyLevels[example.difficulty] || 0) + 1;
            });
            return {
                totalExamples: trainingData.length,
                categories,
                difficultyLevels,
            };
        }
        catch (error) {
            console.error('Error getting training data stats:', error);
            return {
                totalExamples: 0,
                categories: {},
                difficultyLevels: {},
            };
        }
    }
    /**
     * Validate training data format
     */
    static validateTrainingData(trainingData) {
        const errors = [];
        if (!Array.isArray(trainingData)) {
            errors.push('Training data must be an array');
            return { valid: false, errors };
        }
        trainingData.forEach((example, index) => {
            if (!example.input || typeof example.input !== 'string') {
                errors.push(`Example ${index + 1}: Missing or invalid input`);
            }
            if (!example.output || typeof example.output !== 'string') {
                errors.push(`Example ${index + 1}: Missing or invalid output`);
            }
            if (!example.instruction || typeof example.instruction !== 'string') {
                errors.push(`Example ${index + 1}: Missing or invalid instruction`);
            }
            if (!example.category || !['grammar', 'vocabulary', 'conversation', 'pronunciation', 'writing', 'reading'].includes(example.category)) {
                errors.push(`Example ${index + 1}: Invalid category`);
            }
            if (!example.difficulty || !['beginner', 'intermediate', 'advanced'].includes(example.difficulty)) {
                errors.push(`Example ${index + 1}: Invalid difficulty level`);
            }
        });
        return {
            valid: errors.length === 0,
            errors,
        };
    }
    /**
     * Export training data in various formats
     */
    static exportTrainingData(trainingData, format) {
        switch (format) {
            case 'json':
                return JSON.stringify(trainingData, null, 2);
            case 'csv':
                const headers = ['input', 'output', 'instruction', 'category', 'difficulty', 'context'];
                const csvRows = [headers.join(',')];
                trainingData.forEach(example => {
                    const row = [
                        `"${example.input.replace(/"/g, '""')}"`,
                        `"${example.output.replace(/"/g, '""')}"`,
                        `"${example.instruction.replace(/"/g, '""')}"`,
                        example.category,
                        example.difficulty,
                        example.context ? `"${example.context.replace(/"/g, '""')}"` : ''
                    ];
                    csvRows.push(row.join(','));
                });
                return csvRows.join('\n');
            case 'txt':
                return trainingData.map((example, index) => `Example ${index + 1}:\nInput: ${example.input}\nOutput: ${example.output}\nInstruction: ${example.instruction}\nCategory: ${example.category}\nDifficulty: ${example.difficulty}\n${example.context ? `Context: ${example.context}` : ''}\n---\n`).join('\n');
            default:
                throw new Error('Unsupported export format');
        }
    }
    /**
     * Generate training data template
     */
    static generateTrainingDataTemplate() {
        return {
            input: "Student's question or input here",
            output: "Jenny Alex's response here",
            instruction: "Act as Jenny Alex, an English teacher. [Specific instruction for this example]",
            category: 'grammar',
            difficulty: 'beginner',
            context: "Optional context or lesson information"
        };
    }
}
exports.JennyAlexTrainingDataManager = JennyAlexTrainingDataManager;
//# sourceMappingURL=jenny_alex_training_data.js.map