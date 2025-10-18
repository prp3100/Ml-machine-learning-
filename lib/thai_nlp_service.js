"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadSentimentClassifier = exports.getSentimentClassifier = exports.categorizeBySubject = exports.fuzzySearch = exports.calculateSimilarity = exports.checkSpelling = exports.analyzeSentiment = exports.extractKeywords = exports.tokenizeThaiText = void 0;
const natural = require("natural");
const thai_dictionary_1 = require("./thai_dictionary");
/**
 * Thai NLP Service for DeepTutor
 * Provides text analysis, sentiment detection, and search capabilities
 */
// Initialize Natural components
const tokenizer = new natural.WordTokenizer();
const TfIdf = natural.TfIdf;
const BayesClassifier = natural.BayesClassifier;
// Global sentiment classifier (will be trained on first use)
let sentimentClassifier = null;
/**
 * Tokenize Thai text
 * Splits text into words and provides frequency analysis
 */
function tokenizeThaiText(text) {
    // Tokenize
    const tokens = tokenizer.tokenize(text) || [];
    // Count frequency
    const frequency = {};
    tokens.forEach((token) => {
        frequency[token] = (frequency[token] || 0) + 1;
    });
    // Get top words (sorted by frequency)
    const topWords = Object.entries(frequency)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 20)
        .map(([word, count]) => ({ word, count }));
    return {
        tokens,
        tokenCount: tokens.length,
        uniqueWords: Object.keys(frequency).length,
        topWords,
    };
}
exports.tokenizeThaiText = tokenizeThaiText;
/**
 * Extract keywords from Thai text using TF-IDF
 * Filters out stop words and returns most important terms
 */
function extractKeywords(text, limit = 10) {
    const tfidf = new TfIdf();
    // Add document
    tfidf.addDocument(text);
    // Get all terms with scores
    const allTerms = tfidf.listTerms(0);
    // Filter out stop words and short words
    const keywords = allTerms
        .filter((item) => {
        const term = item.term.toLowerCase();
        return (!thai_dictionary_1.thaiStopWords.includes(term) &&
            term.length > 1 &&
            item.tfidf > 0);
    })
        .slice(0, limit)
        .map((item) => ({
        term: item.term,
        score: Math.round(item.tfidf * 100) / 100,
    }));
    return keywords;
}
exports.extractKeywords = extractKeywords;
/**
 * Analyze sentiment of Thai text messages
 * Detects emotional state and provides recommendations
 */
function analyzeSentiment(messages) {
    // Ensure classifier is trained
    if (!sentimentClassifier) {
        sentimentClassifier = trainSentimentClassifier();
    }
    // Analyze each message
    const results = messages.map((message) => {
        const sentiment = sentimentClassifier.classify(message);
        const scores = sentimentClassifier.getClassifications(message);
        return {
            message,
            sentiment,
            confidence: Math.round(Math.max(...scores.map(s => s.value)) * 100) / 100,
            scores: scores.map(s => ({
                label: s.label,
                value: Math.round(s.value * 100) / 100,
            })),
        };
    });
    // Determine overall mood
    const sentimentCounts = {
        positive: results.filter(r => r.sentiment === 'positive').length,
        negative: results.filter(r => r.sentiment === 'negative').length,
        neutral: results.filter(r => r.sentiment === 'neutral').length,
        frustrated: results.filter(r => r.sentiment === 'frustrated').length,
        engaged: results.filter(r => r.sentiment === 'engaged').length,
    };
    const overall = getOverallMood(sentimentCounts, results.length);
    return {
        sentiments: results,
        overall,
    };
}
exports.analyzeSentiment = analyzeSentiment;
/**
 * Train sentiment classifier with Thai training data
 */
function trainSentimentClassifier() {
    const classifier = new BayesClassifier();
    // Add training data
    thai_dictionary_1.sentimentTrainingData.forEach((item) => {
        classifier.addDocument(item.text, item.label);
    });
    // Train the classifier
    classifier.train();
    console.log('✅ Thai sentiment classifier trained successfully');
    return classifier;
}
/**
 * Determine overall mood from sentiment counts
 */
function getOverallMood(counts, total) {
    const negativeRatio = counts.negative / total;
    const frustratedRatio = counts.frustrated / total;
    const positiveRatio = counts.positive / total;
    const engagedRatio = counts.engaged / total;
    // Check for frustration first (most important)
    if (frustratedRatio > 0.4 || (counts.frustrated >= 2 && total <= 5)) {
        return {
            mood: 'frustrated',
            recommendation: 'นักเรียนกำลังหงุดหงิด ควรให้กำลังใจและอธิบายใหม่แบบง่ายขึ้น',
            action: 'trigger_encouragement',
        };
    }
    // Check for negative sentiment
    if (negativeRatio > 0.4) {
        return {
            mood: 'negative',
            recommendation: 'นักเรียนกำลังรู้สึกไม่ดี ควรช่วยเหลือและให้กำลังใจ',
            action: 'offer_help',
        };
    }
    // Check for high engagement
    if (engagedRatio > 0.5 || positiveRatio > 0.6) {
        return {
            mood: 'engaged',
            recommendation: 'นักเรียนกำลังสนใจและเรียนรู้ได้ดี เพิ่มความท้าทายได้',
            action: 'increase_difficulty',
        };
    }
    // Check for positive
    if (positiveRatio > 0.4) {
        return {
            mood: 'positive',
            recommendation: 'นักเรียนกำลังเรียนรู้ได้ดี รักษาจังหวะเดิม',
            action: 'maintain',
        };
    }
    // Default to neutral
    return {
        mood: 'neutral',
        recommendation: 'นักเรียนอยู่ในสภาวะปกติ ดำเนินการเรียนการสอนต่อไป',
        action: 'maintain',
    };
}
/**
 * Check spelling and suggest corrections
 * Uses Levenshtein and Jaro-Winkler distance
 */
function checkSpelling(word, dictionary = thai_dictionary_1.thaiWords) {
    // Check if word is in dictionary
    const isCorrect = dictionary.includes(word);
    if (isCorrect) {
        return {
            isCorrect: true,
            suggestions: [],
            confidence: 1.0,
        };
    }
    // Check common typos first
    if (thai_dictionary_1.commonTypos[word]) {
        return {
            isCorrect: false,
            suggestions: [{ word: thai_dictionary_1.commonTypos[word], score: 0.99, distance: 1 }],
            confidence: 0.99,
        };
    }
    // Find similar words
    const suggestions = findClosestWords(word, dictionary, 5);
    return {
        isCorrect: false,
        suggestions,
        confidence: suggestions.length > 0 ? suggestions[0].score : 0,
    };
}
exports.checkSpelling = checkSpelling;
/**
 * Find closest words using distance algorithms
 */
function findClosestWords(input, dictionary, limit) {
    const scores = dictionary.map((dictWord) => {
        // Levenshtein distance
        const levenshtein = natural.LevenshteinDistance(input, dictWord);
        // Jaro-Winkler distance
        const jaroWinkler = natural.JaroWinklerDistance(input, dictWord, {});
        // Combined score (weighted)
        const normalizedLev = 1 - levenshtein / Math.max(input.length, dictWord.length);
        const combinedScore = normalizedLev * 0.4 + jaroWinkler * 0.6;
        return {
            word: dictWord,
            score: Math.round(combinedScore * 100) / 100,
            distance: levenshtein,
        };
    });
    // Sort by score and return top matches
    return scores
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .filter((s) => s.score > 0.5); // Only return reasonable matches
}
/**
 * Calculate text similarity between two strings
 * Returns multiple similarity metrics
 */
function calculateSimilarity(text1, text2) {
    // Levenshtein distance
    const distance = natural.LevenshteinDistance(text1, text2);
    // Similarity score (0-1)
    const maxLength = Math.max(text1.length, text2.length);
    const similarityScore = maxLength > 0 ? 1 - distance / maxLength : 0;
    // Jaro-Winkler distance
    const jaroWinklerScore = natural.JaroWinklerDistance(text1, text2, {});
    return {
        levenshteinDistance: distance,
        similarityScore: Math.round(similarityScore * 100) / 100,
        jaroWinklerScore: Math.round(jaroWinklerScore * 100) / 100,
        isHighlySimilar: similarityScore > 0.8 || jaroWinklerScore > 0.85,
    };
}
exports.calculateSimilarity = calculateSimilarity;
/**
 * Fuzzy search through items
 * Finds matches even with typos
 */
function fuzzySearch(query, items, searchField, limit = 10) {
    const queryLower = query.toLowerCase();
    // Calculate relevance score for each item
    const results = items.map((item) => {
        const fieldValue = String(item[searchField] || '').toLowerCase();
        // Exact match
        if (fieldValue === queryLower) {
            return {
                item,
                relevanceScore: 1.0,
                matchedField: searchField,
            };
        }
        // Contains match
        if (fieldValue.includes(queryLower)) {
            return {
                item,
                relevanceScore: 0.9,
                matchedField: searchField,
            };
        }
        // Starts with match
        if (fieldValue.startsWith(queryLower)) {
            return {
                item,
                relevanceScore: 0.85,
                matchedField: searchField,
            };
        }
        // Fuzzy match using Jaro-Winkler
        const jaroWinkler = natural.JaroWinklerDistance(queryLower, fieldValue, {});
        return {
            item,
            relevanceScore: Math.round(jaroWinkler * 100) / 100,
            matchedField: searchField,
        };
    });
    // Filter, sort, and limit results
    return results
        .filter((r) => r.relevanceScore > 0.3) // Threshold
        .sort((a, b) => b.relevanceScore - a.relevanceScore)
        .slice(0, limit);
}
exports.fuzzySearch = fuzzySearch;
/**
 * Categorize text into subject
 * Uses keyword matching
 */
function categorizeBySubject(text) {
    const textLower = text.toLowerCase();
    const scores = {};
    // Count keyword matches for each subject
    Object.entries(thai_dictionary_1.subjectKeywords).forEach(([subject, keywords]) => {
        const matches = keywords.filter((keyword) => textLower.includes(keyword.toLowerCase()));
        if (matches.length > 0) {
            scores[subject] = {
                count: matches.length,
                keywords: matches,
            };
        }
    });
    // Find subject with most matches
    const sortedScores = Object.entries(scores).sort(([, a], [, b]) => b.count - a.count);
    if (sortedScores.length === 0) {
        return {
            subject: 'general',
            confidence: 0,
            matchedKeywords: [],
        };
    }
    const [topSubject, topScore] = sortedScores[0];
    const totalKeywords = thai_dictionary_1.subjectKeywords[topSubject].length;
    const confidence = topScore.count / totalKeywords;
    return {
        subject: topSubject,
        confidence: Math.round(confidence * 100) / 100,
        matchedKeywords: topScore.keywords,
    };
}
exports.categorizeBySubject = categorizeBySubject;
/**
 * Export classifier for external training/saving
 */
function getSentimentClassifier() {
    if (!sentimentClassifier) {
        sentimentClassifier = trainSentimentClassifier();
    }
    return sentimentClassifier;
}
exports.getSentimentClassifier = getSentimentClassifier;
/**
 * Load classifier from JSON
 */
function loadSentimentClassifier(classifierJson) {
    sentimentClassifier = BayesClassifier.restore(JSON.parse(classifierJson));
    console.log('✅ Sentiment classifier loaded from saved state');
}
exports.loadSentimentClassifier = loadSentimentClassifier;
//# sourceMappingURL=thai_nlp_service.js.map