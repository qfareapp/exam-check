const OpenAI = require('openai');
const env = require('../config/env');

const SCORE_WEIGHTS = {
  factsLogic: 0.6,
  grammar: 0.2,
  writingStyle: 0.1,
  spelling: 0.08,
  handwriting: 0.02,
};

let openaiClient = null;

function getOpenAIClient() {
  if (!env.openaiApiKey) return null;
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: env.openaiApiKey });
  }
  return openaiClient;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function countKeywordMatches(answerText, rubricPoints) {
  const answer = (answerText || '').toLowerCase();
  if (!rubricPoints?.length) return 0;

  return rubricPoints.reduce((count, point) => {
    const key = String(point || '').toLowerCase().trim();
    if (!key) return count;
    return answer.includes(key) ? count + 1 : count;
  }, 0);
}

function detectLanguageIssues(answerText) {
  const text = answerText || '';
  const words = text.split(/\s+/).filter(Boolean);
  const spellingErrors = [];
  const grammarIssues = [];

  words.forEach((w) => {
    if (w.length > 14) spellingErrors.push(`Possible spelling issue: ${w}`);
  });

  if (/[a-z][.?!]\s+[a-z]/.test(text)) {
    grammarIssues.push('Sentence may not start with capital letter after punctuation.');
  }

  return { spellingErrors, grammarIssues };
}

function estimateHandwritingScore(answerText) {
  const text = answerText || '';
  if (!text.trim() || /No answer detected by OCR/i.test(text)) return 1.5;

  const strangeCharMatches = text.match(/[^a-zA-Z0-9\s.,;:?!'"()\-]/g) || [];
  const ratio = strangeCharMatches.length / Math.max(text.length, 1);

  // Lower OCR noise ratio usually implies better handwriting legibility.
  const score = 10 - ratio * 60;
  return clamp(Number(score.toFixed(1)), 2, 10);
}

function weightedScoreToMarks(scores, maxMarks) {
  const normalized =
    (scores.factsLogic / 10) * SCORE_WEIGHTS.factsLogic +
    (scores.grammar / 10) * SCORE_WEIGHTS.grammar +
    (scores.writingStyle / 10) * SCORE_WEIGHTS.writingStyle +
    (scores.spelling / 10) * SCORE_WEIGHTS.spelling +
    (scores.handwriting / 10) * SCORE_WEIGHTS.handwriting;

  return clamp(Number((normalized * maxMarks).toFixed(1)), 0, maxMarks);
}

function parseJsonObject(text) {
  try {
    return JSON.parse(text);
  } catch (_err) {
    return null;
  }
}

function summarizeAnswerToBullets(answerText) {
  const raw = String(answerText || '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!raw || /No answer detected by OCR/i.test(raw)) {
    return ['No answer detected by OCR.'];
  }

  const sentences = raw
    .split(/(?<=[.?!])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const candidates = sentences.length
    ? sentences
    : raw
        .split(/[,;]\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

  const bullets = [];
  const seen = new Set();
  for (const line of candidates) {
    const normalized = line.toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    bullets.push(line);
    if (bullets.length >= 4) break;
  }

  if (!bullets.length) {
    return [raw.slice(0, 180)];
  }

  return bullets;
}

async function llmGradeSingleQuestion({ question, answerText }) {
  const client = getOpenAIClient();
  if (!client) return null;

  const systemPrompt =
    'You grade student answers. Return strict JSON only. Evaluate with this priority: facts+logic (highest), grammar, writing style, spelling, handwriting (very small).';

  const userPrompt = `
Question:
${question.text}

Max Marks: ${question.maxMarks}
Rubric points: ${(question.rubricPoints || []).join(', ') || 'N/A'}

Student Answer (OCR text):
${answerText}

Return JSON with keys:
{
  "factsLogicScore": number (0-10),
  "grammarScore": number (0-10),
  "writingStyleScore": number (0-10),
  "spellingScore": number (0-10),
  "handwritingScore": number (0-10),
  "remarks": string,
  "spellingErrors": string[],
  "grammarIssues": string[],
  "writingStyle": string,
  "confidence": number (0-1)
}
`;

  const completion = await client.chat.completions.create({
    model: env.openaiModel,
    response_format: { type: 'json_object' },
    temperature: 0.1,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const content = completion.choices?.[0]?.message?.content || '';
  return parseJsonObject(content);
}

function buildFromRuleBased({ q, answerText }) {
  const hitCount = countKeywordMatches(answerText, q.rubricPoints);
  const denominator = Math.max(q.rubricPoints?.length || 1, 1);
  const factsLogicScore = clamp(Number(((hitCount / denominator) * 10).toFixed(1)), 0, 10);
  const { spellingErrors, grammarIssues } = detectLanguageIssues(answerText);
  const grammarScore = clamp(10 - grammarIssues.length * 2, 2, 10);
  const spellingScore = clamp(10 - spellingErrors.length * 1.5, 2, 10);
  const writingStyleScore = answerText.length > 80 ? 7.5 : answerText.length > 30 ? 6 : 4;
  const handwritingScore = estimateHandwritingScore(answerText);
  const confidence = answerText.length > 30 ? 0.8 : 0.58;

  return {
    factsLogicScore,
    grammarScore,
    writingStyleScore,
    spellingScore,
    handwritingScore,
    remarks: factsLogicScore >= 7 ? 'Good factual coverage.' : 'Missing key factual points.',
    spellingErrors,
    grammarIssues,
    writingStyle:
      writingStyleScore >= 7 ? 'Well structured answer.' : 'Improve structure and clarity.',
    confidence,
  };
}

async function gradeSubmission({ questions, answerMappings }) {
  const byQ = new Map(answerMappings.map((a) => [a.qNo, a.answerText]));
  const useLlm = env.gradingProvider === 'llm' && !!env.openaiApiKey;

  const questionWise = [];

  for (const q of questions) {
    const answerText = byQ.get(q.qNo) || '';
    let graded = null;

    if (useLlm) {
      try {
        graded = await llmGradeSingleQuestion({ question: q, answerText });
      } catch (err) {
        console.error('LLM grading failed, using rule-based fallback:', err.message);
      }
    }

    const fallback = buildFromRuleBased({ q, answerText });
    const scores = {
      factsLogic: clamp(Number(graded?.factsLogicScore ?? fallback.factsLogicScore), 0, 10),
      grammar: clamp(Number(graded?.grammarScore ?? fallback.grammarScore), 0, 10),
      writingStyle: clamp(Number(graded?.writingStyleScore ?? fallback.writingStyleScore), 0, 10),
      spelling: clamp(Number(graded?.spellingScore ?? fallback.spellingScore), 0, 10),
      handwriting: clamp(Number(graded?.handwritingScore ?? fallback.handwritingScore), 0, 10),
    };

    const awardedMarks = weightedScoreToMarks(scores, q.maxMarks);
    const confidence = clamp(Number(graded?.confidence ?? fallback.confidence), 0, 1);

    questionWise.push({
      qNo: q.qNo,
      questionText: q.text || '',
      maxMarks: q.maxMarks,
      awardedMarks,
      answerSummaryBullets: summarizeAnswerToBullets(answerText),
      remarks: graded?.remarks || fallback.remarks,
      spellingErrors: Array.isArray(graded?.spellingErrors) ? graded.spellingErrors : fallback.spellingErrors,
      grammarIssues: Array.isArray(graded?.grammarIssues) ? graded.grammarIssues : fallback.grammarIssues,
      writingStyle: graded?.writingStyle || fallback.writingStyle,
      confidence,
      needsReview: confidence < 0.65,
    });
  }

  const aiSummary = useLlm
    ? 'LLM analysis complete with weighted scoring (facts+logic highest priority). Review low-confidence answers.'
    : 'Rule-based analysis complete. Configure LLM to improve grading quality.';

  return { questionWise, aiSummary };
}

module.exports = { gradeSubmission };
