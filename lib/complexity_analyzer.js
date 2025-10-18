"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeComplexity = void 0;
/**
 * Analyze message complexity and return appropriate token limit
 * Based on existing model_selector.dart logic
 */
function analyzeComplexity(message) {
    let score = 0;
    // 1. Message Length Analysis
    if (message.length > 1000)
        score += 5;
    else if (message.length > 500)
        score += 3;
    else if (message.length > 200)
        score += 2;
    else if (message.length > 50)
        score += 1;
    // 2. Complex Keywords (Thai + English)
    const complexKeywords = [
        // English
        'analyze', 'analysis', 'complex', 'detailed', 'comprehensive',
        'explain', 'explanation', 'why', 'how', 'what if', 'describe',
        'calculate', 'computation', 'algorithm', 'formula', 'mathematical',
        'compare', 'contrast', 'difference', 'similarity', 'relationship',
        'research', 'study', 'investigate', 'examine', 'evaluate',
        'machine learning', 'neural network', 'deep learning',
        'ai', 'artificial intelligence',
        'programming', 'code', 'function', 'variable', 'software', 'development',
        // Thai
        'วิเคราะห์', 'อธิบาย', 'คำนวณ', 'เปรียบเทียบ', 'วิจัย', 'ศึกษา',
        'ซับซ้อน', 'ละเอียด', 'ครบถ้วน', 'ลึกซึ้ง', 'เข้าใจ', 'ทำความเข้าใจ',
        'การทำงาน', 'วิธีการ', 'กระบวนการ', 'ขั้นตอน', 'รายละเอียด',
        'อัลกอริทึม', 'โปรแกรม', 'โค้ด', 'ฟังก์ชัน', 'ตัวแปร',
        'การเรียนรู้ของเครื่อง', 'เครือข่ายประสาท', 'ปัญญาประดิษฐ์',
    ];
    let keywordMatches = 0;
    const messageLower = message.toLowerCase();
    for (const keyword of complexKeywords) {
        if (messageLower.includes(keyword.toLowerCase())) {
            keywordMatches++;
            score += 3;
        }
    }
    // Bonus for multiple complex keywords
    if (keywordMatches >= 3)
        score += 5;
    else if (keywordMatches >= 2)
        score += 3;
    // 3. Technical Patterns
    const technicalPatterns = [
        /\b\d+\s*[+\-*/=]\s*\d+\b/,
        /\b[A-Z]{2,}\b/,
        /\b\w+\.\w+\b/,
        /\b(code|programming|algorithm|function|variable|software|development|machine|learning|neural|network)\b/i,
        /\b(สูตร|คำนวณ|โปรแกรม|อัลกอริทึม|การเรียนรู้|เครือข่าย|ปัญญา)\b/,
        /\b(def|class|import|from|function|return|if|else|for|while)\b/i,
        /[{}()\[\];]/, // Code symbols
    ];
    let technicalMatches = 0;
    for (const pattern of technicalPatterns) {
        if (pattern.test(message)) {
            technicalMatches++;
            score += 2;
        }
    }
    if (technicalMatches >= 3)
        score += 4;
    // 4. Question Complexity
    const questionMarks = (message.match(/\?/g) || []).length;
    if (questionMarks > 3)
        score += 4;
    else if (questionMarks > 1)
        score += 2;
    // 5. Word Count
    const wordCount = message.split(/\s+/).length;
    if (wordCount > 100)
        score += 4;
    else if (wordCount > 50)
        score += 2;
    // 6. Determine Level and Token Limit
    let level;
    let maxTokens;
    let targetChars;
    if (score >= 15) {
        level = 'high';
        maxTokens = 1500; // ~6000 characters
        targetChars = '4000-6000';
    }
    else if (score >= 8) {
        level = 'medium';
        maxTokens = 750; // ~3000 characters
        targetChars = '2000-3000';
    }
    else {
        level = 'low';
        maxTokens = 375; // ~1500 characters (TARGET!)
        targetChars = '1200-1500';
    }
    console.log(`📊 Complexity Analysis: "${message.substring(0, 50)}..." → ${level} (score: ${score})`);
    console.log(`🎯 Target: ${targetChars} chars, maxTokens: ${maxTokens}`);
    return { score, level, maxTokens, targetChars };
}
exports.analyzeComplexity = analyzeComplexity;
//# sourceMappingURL=complexity_analyzer.js.map