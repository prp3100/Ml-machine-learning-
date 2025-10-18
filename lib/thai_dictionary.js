"use strict";
/**
 * Thai Dictionary and Training Data for NLP
 * Contains common Thai words, stop words, and sentiment training data
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.subjectKeywords = exports.thaiNumberWords = exports.commonTypos = exports.sentimentTrainingData = exports.thaiStopWords = exports.thaiWords = void 0;
/**
 * Common Thai words for spell checking (sample - expand as needed)
 */
exports.thaiWords = [
    // Education terms
    'เรียน', 'เรียนรู้', 'ครู', 'อาจารย์', 'นักเรียน', 'นักศึกษา',
    'บทเรียน', 'การบ้าน', 'สอบ', 'ทดสอบ', 'คะแนน', 'เกรด',
    // Science terms
    'วิทยาศาสตร์', 'ฟิสิกส์', 'เคมี', 'ชีววิทยา', 'คณิตศาสตร์',
    'โฟโตซินเทซิส', 'เซลล์', 'พลังงาน', 'แรง', 'ความเร็ว',
    'อุณหภูมิ', 'ปฏิกิริยา', 'สมการ', 'กราฟ', 'ทดลอง',
    // Common verbs
    'เข้าใจ', 'รู้', 'จำ', 'ทำ', 'เขียน', 'อ่าน', 'ฟัง', 'พูด',
    'คิด', 'วิเคราะห์', 'สังเกต', 'สรุป', 'อธิบาย', 'แก้', 'ช่วย',
    // Common adjectives
    'ยาก', 'ง่าย', 'สนุก', 'เบื่อ', 'ดี', 'เลว', 'ถูก', 'ผิด',
    'ชัดเจน', 'สับสน', 'ซับซ้อน', 'ละเอียด', 'รวดเร็ว', 'ช้า',
    // Sentiment words
    'ขอบคุณ', 'ดีใจ', 'สบายใจ', 'มั่นใจ', 'กังวล', 'เครียด',
    'สนใจ', 'ชอบ', 'ไม่ชอบ', 'งง', 'สับสน', 'หงุดหงิด',
    // Question words
    'อะไร', 'ทำไม', 'อย่างไร', 'ที่ไหน', 'เมื่อไหร่', 'ใคร',
    // Common phrases
    'ได้ไหม', 'เข้าใจแล้ว', 'ยังไม่เข้าใจ', 'ช่วยอธิบาย',
    'ตัวอย่าง', 'แบบฝึกหัด', 'คำถาม', 'คำตอบ', 'เฉลย',
];
/**
 * Thai stop words for keyword extraction
 * These words are filtered out when extracting keywords
 */
exports.thaiStopWords = [
    'ที่', 'ใน', 'และ', 'หรือ', 'แต่', 'ก็', 'จะ', 'ได้', 'เป็น',
    'มี', 'ไป', 'มา', 'ของ', 'กับ', 'โดย', 'ให้', 'จาก', 'นี้',
    'นั้น', 'ซึ่ง', 'อัน', 'เมื่อ', 'ถ้า', 'ว่า', 'คือ', 'ไว้',
    'ครับ', 'ค่ะ', 'ค่า', 'นะ', 'น่ะ', 'เถอะ', 'สิ', 'ละ',
];
/**
 * Sentiment training data for Thai student responses
 * Used to train Naive Bayes classifier
 */
exports.sentimentTrainingData = [
    // Positive sentiments
    { text: 'เข้าใจแล้วครับ ขอบคุณมากครับ', label: 'positive' },
    { text: 'ตอนนี้เข้าใจดีขึ้นแล้ว', label: 'positive' },
    { text: 'สนุกมาก เรียนได้ดี', label: 'positive' },
    { text: 'ชอบการอธิบายของครู', label: 'positive' },
    { text: 'ได้เรียนรู้อะไรใหม่ๆ', label: 'positive' },
    { text: 'วิธีนี้ทำให้เข้าใจง่ายขึ้น', label: 'positive' },
    { text: 'ขอบคุณสำหรับตัวอย่างที่ดี', label: 'positive' },
    { text: 'อธิบายชัดเจนมากครับ', label: 'positive' },
    { text: 'ตอนนี้มั่นใจแล้ว', label: 'positive' },
    { text: 'เยี่ยมมาก ช่วยได้เยอะ', label: 'positive' },
    // Negative sentiments  
    { text: 'ไม่เข้าใจเลยครับ', label: 'negative' },
    { text: 'ยากมาก ทำไม่ได้', label: 'negative' },
    { text: 'งงมาก ช่วยอธิบายอีกทีได้ไหม', label: 'negative' },
    { text: 'เบื่อแล้ว ไม่อยากเรียนต่อ', label: 'negative' },
    { text: 'ยังไม่เข้าใจเลย ซับซ้อนมาก', label: 'negative' },
    { text: 'หงุดหงิด ทำไมยากจัง', label: 'negative' },
    { text: 'พยายามแล้ว แต่ยังทำไม่ได้', label: 'negative' },
    { text: 'เครียดมาก สอบเร็วแล้ว', label: 'negative' },
    { text: 'อธิบายไว้เกินไป ตามไม่ทัน', label: 'negative' },
    { text: 'ไม่รู้จะทำยังไง ช่วยหน่อย', label: 'negative' },
    // Neutral sentiments
    { text: 'ครับ เข้าใจ', label: 'neutral' },
    { text: 'โอเค', label: 'neutral' },
    { text: 'รับทราบ', label: 'neutral' },
    { text: 'เดี๋ยวจะลองทำดู', label: 'neutral' },
    { text: 'อืม พอเข้าใจบ้าง', label: 'neutral' },
    { text: 'ได้ครับ', label: 'neutral' },
    { text: 'ขอเวลาทำครับ', label: 'neutral' },
    { text: 'พอเข้าใจคร่าวๆ', label: 'neutral' },
    // Engaged (curious, asking questions)
    { text: 'แล้วถ้าเป็นอย่างนี้ล่ะครับ', label: 'engaged' },
    { text: 'อยากรู้เพิ่มเติมเกี่ยวกับเรื่องนี้', label: 'engaged' },
    { text: 'มีตัวอย่างอื่นอีกไหม', label: 'engaged' },
    { text: 'น่าสนใจมาก อยากลองทำดู', label: 'engaged' },
    { text: 'ถ้าทำแบบนี้ได้ผลอย่างไร', label: 'engaged' },
    // Frustrated (trying but struggling)
    { text: 'พยายามหลายครั้งแล้ว แต่ยังไม่ได้', label: 'frustrated' },
    { text: 'ลองทำแล้วยังไม่ผ่าน', label: 'frustrated' },
    { text: 'ทำไปทำมาก็ไม่ถูก', label: 'frustrated' },
    { text: 'อ่านหลายรอบแล้ว ยังไม่เข้าใจ', label: 'frustrated' },
    { text: 'เหนื่อยแล้ว ทำยังไงถึงจะได้', label: 'frustrated' },
];
/**
 * Common Thai typos and their corrections
 */
exports.commonTypos = {
    'โฟโตซินเทสิส': 'โฟโตซินเทซิส',
    'ฟิสก': 'ฟิสิกส์',
    'เคม': 'เคมี',
    'ชีวะ': 'ชีววิทยา',
    'คนิตศาสตร์': 'คณิตศาสตร์',
    'วิทยาศาตร์': 'วิทยาศาสตร์',
};
/**
 * Thai number words for parsing
 */
exports.thaiNumberWords = {
    'ศูนย์': 0,
    'หนึ่ง': 1,
    'สอง': 2,
    'สาม': 3,
    'สี่': 4,
    'ห้า': 5,
    'หก': 6,
    'เจ็ด': 7,
    'แปด': 8,
    'เก้า': 9,
    'สิบ': 10,
};
/**
 * Subject-specific keywords for categorization
 */
exports.subjectKeywords = {
    physics: ['ฟิสิกส์', 'แรง', 'ความเร็ว', 'พลังงาน', 'แสง', 'เสียง', 'ไฟฟ้า', 'แม่เหล็ก'],
    chemistry: ['เคมี', 'ปฏิกิริยา', 'สารละลาย', 'กรด', 'เบส', 'อะตอม', 'โมเลกุล'],
    biology: ['ชีววิทยา', 'เซลล์', 'โฟโตซินเทซิส', 'ดีเอ็นเอ', 'พันธุกรรม', 'ระบบ'],
    math: ['คณิตศาสตร์', 'สมการ', 'กราฟ', 'เรขาคณิต', 'พีชคณิต', 'แคลคูลัส'],
    english: ['ภาษาอังกฤษ', 'grammar', 'vocabulary', 'tenses', 'reading', 'writing'],
};
//# sourceMappingURL=thai_dictionary.js.map