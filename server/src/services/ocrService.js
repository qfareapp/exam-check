const Tesseract = require('tesseract.js');
const vision = require('@google-cloud/vision');
const pdfParse = require('pdf-parse');
const Jimp = require('jimp');
const OpenAI = require('openai');
const env = require('../config/env');

let visionClient = null;
let openaiClient = null;

const SUBJECT_TERMS = {
  science: [
    'photosynthesis',
    'chlorophyll',
    'respiration',
    'evaporation',
    'condensation',
    'precipitation',
    'ecosystem',
    'mitochondria',
    'cell',
    'nucleus',
    'atom',
    'molecule',
    'gravity',
    'friction',
    'electricity',
    'acid',
    'base',
  ],
  math: [
    'algebra',
    'geometry',
    'trigonometry',
    'equation',
    'fraction',
    'denominator',
    'numerator',
    'integer',
    'polynomial',
    'theorem',
    'perimeter',
    'area',
    'volume',
    'probability',
    'statistics',
  ],
  history: [
    'civilization',
    'independence',
    'revolution',
    'constitution',
    'dynasty',
    'empire',
    'colonial',
    'treaty',
    'democracy',
    'nationalism',
    'archaeology',
    'medieval',
    'ancient',
    'chronology',
  ],
};

function normalizeImageInput(image) {
  if (!image) return null;

  if (typeof image === 'string') {
    return image;
  }

  if (typeof image === 'object') {
    if (typeof image.dataUrl === 'string' && image.dataUrl.trim()) {
      return image.dataUrl;
    }

    if (typeof image.base64 === 'string' && image.base64.trim()) {
      const mime = image.mimeType || 'image/jpeg';
      return `data:${mime};base64,${image.base64}`;
    }

    if (typeof image.uri === 'string' && image.uri.trim()) {
      return image.uri;
    }
  }

  return null;
}

function toDataUrl(image) {
  if (!image) return null;
  if (typeof image === 'string') return image;

  if (typeof image === 'object') {
    if (typeof image.dataUrl === 'string' && image.dataUrl.trim()) {
      return image.dataUrl;
    }
    if (typeof image.base64 === 'string' && image.base64.trim()) {
      const mime = image.mimeType || 'image/jpeg';
      return `data:${mime};base64,${image.base64}`;
    }
    if (typeof image.uri === 'string' && image.uri.trim()) {
      return image.uri;
    }
  }

  return null;
}

function normalizeVisionImage(image) {
  if (!image) return null;

  if (typeof image === 'object') {
    if (typeof image.base64 === 'string' && image.base64.trim()) {
      return { content: image.base64 };
    }

    if (typeof image.dataUrl === 'string' && image.dataUrl.includes(',')) {
      return { content: image.dataUrl.split(',')[1] };
    }

    if (typeof image.uri === 'string' && /^https?:\/\//i.test(image.uri)) {
      return { source: { imageUri: image.uri } };
    }
  }

  if (typeof image === 'string' && /^https?:\/\//i.test(image)) {
    return { source: { imageUri: image } };
  }

  return null;
}

function cleanText(text) {
  return String(text || '')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function getOpenAIClient() {
  if (!env.openaiApiKey) return null;
  if (!openaiClient) openaiClient = new OpenAI({ apiKey: env.openaiApiKey });
  return openaiClient;
}

async function normalizeSpellingWithLlm(text) {
  const client = getOpenAIClient();
  if (!client || !env.ocrSpellNormalizeWithLlm || !text?.trim()) return text;

  const prompt = `
You will correct OCR spelling/character mistakes in the text below.
Do NOT add new facts. Do NOT summarize. Preserve original meaning and line order.
Return plain corrected text only.

Text:
${text}
`;

  try {
    const completion = await client.chat.completions.create({
      model: env.openaiModel,
      temperature: 0,
      messages: [
        { role: 'system', content: 'You are an OCR post-processing assistant.' },
        { role: 'user', content: prompt },
      ],
    });
    const normalized = completion.choices?.[0]?.message?.content || text;
    return cleanText(normalized);
  } catch (_err) {
    return text;
  }
}

function levenshtein(a, b) {
  const s = (a || '').toLowerCase();
  const t = (b || '').toLowerCase();
  const dp = Array.from({ length: s.length + 1 }, () => new Array(t.length + 1).fill(0));
  for (let i = 0; i <= s.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= t.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= s.length; i += 1) {
    for (let j = 1; j <= t.length; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[s.length][t.length];
}

function classifySubject(subject = '') {
  const s = String(subject || '').toLowerCase();
  if (s.includes('science')) return 'science';
  if (s.includes('math')) return 'math';
  if (s.includes('history')) return 'history';
  return null;
}

function normalizeConfusionToken(token) {
  let w = token;
  if (/^[A-Za-z]+$/.test(w) && w.includes('0')) w = w.replace(/0/g, 'o');
  if (/^[A-Za-z]+$/.test(w) && /\d/.test(w)) {
    w = w.replace(/1/g, 'l').replace(/5/g, 's');
  }
  if (/^\d+[OoIl]\d*$/.test(w)) {
    w = w.replace(/[O]/g, '0').replace(/[Il]/g, '1');
  }
  return w;
}

function correctWithDictionary(token, terms) {
  if (!terms?.length) return token;
  const lower = token.toLowerCase();
  if (terms.includes(lower)) return token;

  let best = null;
  let bestDist = Infinity;
  for (const term of terms) {
    const dist = levenshtein(lower, term);
    if (dist < bestDist) {
      bestDist = dist;
      best = term;
    }
  }

  if (!best) return token;
  const maxDist = Math.max(1, Math.floor(best.length * 0.25));
  if (bestDist <= maxDist) {
    return /^[A-Z]/.test(token) ? best[0].toUpperCase() + best.slice(1) : best;
  }
  return token;
}

function normalizeOcrConfusions(text, subject) {
  const domain = classifySubject(subject);
  const terms = domain ? SUBJECT_TERMS[domain] : [];

  const normalized = String(text || '')
    .replace(/\b([Qq])\s*([Oo0])\b/g, '$1 0')
    .replace(/\b([Qq])\s*([Il1])\b/g, '$1 1');

  return normalized
    .split(/(\s+|[.,;:!?()[\]{}"'])/)
    .map((piece) => {
      if (!piece || /^\s+$/.test(piece) || /^[.,;:!?()[\]{}"']$/.test(piece)) return piece;
      const fixed = normalizeConfusionToken(piece);
      const rnCandidate = fixed.includes('rn') ? fixed.replace(/rn/g, 'm') : fixed;
      const corrected = correctWithDictionary(rnCandidate, terms);
      return corrected;
    })
    .join('');
}

function imageObjectToBuffer(imageInput) {
  if (!imageInput || typeof imageInput !== 'object') return null;
  if (!imageInput.base64) return null;
  return Buffer.from(imageInput.base64, 'base64');
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function buildGrayArray(img) {
  const { width, height, data } = img.bitmap;
  const gray = new Uint8Array(width * height);
  let k = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      gray[k] = data[idx];
      k += 1;
    }
  }
  return gray;
}

function applyAdaptiveThreshold(img, windowSize = 25, c = 8) {
  const { width, height, data } = img.bitmap;
  const gray = buildGrayArray(img);

  // Integral image for fast local mean calculation.
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 1; y <= height; y += 1) {
    let rowSum = 0;
    for (let x = 1; x <= width; x += 1) {
      rowSum += gray[(y - 1) * width + (x - 1)];
      integral[y * (width + 1) + x] = integral[(y - 1) * (width + 1) + x] + rowSum;
    }
  }

  const half = Math.floor(windowSize / 2);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const x1 = clamp(x - half, 0, width - 1);
      const y1 = clamp(y - half, 0, height - 1);
      const x2 = clamp(x + half, 0, width - 1);
      const y2 = clamp(y + half, 0, height - 1);

      const A = integral[y1 * (width + 1) + x1];
      const B = integral[y1 * (width + 1) + (x2 + 1)];
      const C = integral[(y2 + 1) * (width + 1) + x1];
      const D = integral[(y2 + 1) * (width + 1) + (x2 + 1)];

      const area = (x2 - x1 + 1) * (y2 - y1 + 1);
      const mean = (D - B - C + A) / area;
      const pixel = gray[y * width + x];
      const binary = pixel > mean - c ? 255 : 0;

      const idx = (y * width + x) * 4;
      data[idx] = binary;
      data[idx + 1] = binary;
      data[idx + 2] = binary;
      data[idx + 3] = 255;
    }
  }
}

function scoreSkewAngle(binaryImg) {
  const { width, height, data } = binaryImg.bitmap;
  const rowInk = new Float64Array(height);
  for (let y = 0; y < height; y += 1) {
    let sum = 0;
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      // Black text pixels have value near 0 after threshold.
      sum += 255 - data[idx];
    }
    rowInk[y] = sum;
  }

  const mean = rowInk.reduce((a, b) => a + b, 0) / Math.max(rowInk.length, 1);
  const variance =
    rowInk.reduce((acc, v) => {
      const d = v - mean;
      return acc + d * d;
    }, 0) / Math.max(rowInk.length, 1);
  return variance;
}

function deskewImage(img) {
  let bestAngle = 0;
  let bestScore = -1;

  // Search small angles; sufficient for phone captures.
  for (let angle = -5; angle <= 5; angle += 1) {
    const test = img.clone().rotate(angle, false);
    const score = scoreSkewAngle(test);
    if (score > bestScore) {
      bestScore = score;
      bestAngle = angle;
    }
  }

  return img.clone().rotate(bestAngle, false);
}

function cropMargins(img) {
  const { width, height, data } = img.bitmap;
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const value = data[idx];
      if (value < 245) {
        found = true;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found) return img;

  const pad = 20;
  const x = clamp(minX - pad, 0, width - 1);
  const y = clamp(minY - pad, 0, height - 1);
  const w = clamp(maxX - minX + 1 + pad * 2, 1, width - x);
  const h = clamp(maxY - minY + 1 + pad * 2, 1, height - y);

  return img.clone().crop(x, y, w, h);
}

async function preprocessImageForOcr(imageInput) {
  const buffer = imageObjectToBuffer(imageInput);
  if (!buffer) return imageInput;

  let img = await Jimp.read(buffer);

  // Normalize size to reduce OCR noise and processing overhead.
  if (img.bitmap.width > 1800) {
    img = img.resize(1800, Jimp.AUTO);
  }

  // 1) grayscale + 2) contrast
  img = img.greyscale().contrast(0.5);

  // 3) adaptive threshold + 4) denoise + sharpen
  applyAdaptiveThreshold(img, 25, 8);
  img = img.blur(1).convolute([
    [0, -1, 0],
    [-1, 5, -1],
    [0, -1, 0],
  ]);

  // 5) deskew
  img = deskewImage(img);

  // 6) crop margins
  img = cropMargins(img);

  const out = await img.quality(95).getBufferAsync(Jimp.MIME_JPEG);
  return {
    ...imageInput,
    mimeType: 'image/jpeg',
    base64: out.toString('base64'),
  };
}

function isPdfInput(imageInput) {
  if (!imageInput) return false;

  if (typeof imageInput === 'object') {
    if (String(imageInput.mimeType || '').toLowerCase().includes('pdf')) return true;
    if (String(imageInput.name || '').toLowerCase().endsWith('.pdf')) return true;
    if (String(imageInput.uri || '').toLowerCase().endsWith('.pdf')) return true;
  }

  if (typeof imageInput === 'string') {
    return imageInput.toLowerCase().endsWith('.pdf');
  }

  return false;
}

function getVisionClient() {
  if (visionClient) return visionClient;
  visionClient = new vision.ImageAnnotatorClient();
  return visionClient;
}

async function extractWithGoogleVision(imageInput) {
  const input = normalizeVisionImage(imageInput);
  if (!input) return '';

  const client = getVisionClient();
  const [result] = await client.documentTextDetection({ image: input });
  const text = result?.fullTextAnnotation?.text || result?.textAnnotations?.[0]?.description || '';
  return cleanText(text);
}

async function extractWithTesseract(imageInput) {
  const input = normalizeImageInput(imageInput);
  if (!input) return '';

  const tesseractInput = toDataUrl(input);
  if (!tesseractInput) return '';

  const result = await Tesseract.recognize(tesseractInput, 'eng');
  return cleanText(result?.data?.text || '');
}

async function extractWithPdfParse(imageInput) {
  if (typeof imageInput !== 'object' || !imageInput.base64) {
    return '';
  }

  const pdfBuffer = Buffer.from(imageInput.base64, 'base64');
  const parsed = await pdfParse(pdfBuffer);
  return cleanText(parsed?.text || '');
}

async function extractTextFromImage(imageInput) {
  if (isPdfInput(imageInput)) {
    try {
      const pdfText = await extractWithPdfParse(imageInput);
      if (pdfText) return pdfText;
      return '';
    } catch (err) {
      console.error('PDF text extraction failed:', err.message);
      return '';
    }
  }

  const preprocessed = await preprocessImageForOcr(imageInput);

  if (env.ocrProvider === 'google_vision') {
    try {
      const text = await extractWithGoogleVision(preprocessed);
      if (text) return text;
    } catch (err) {
      console.error('Google Vision OCR failed, falling back to Tesseract:', err.message);
    }
  }

  return extractWithTesseract(preprocessed);
}

function buildQuestionSections(fullText, questions) {
  const lines = fullText.split('\n');
  const sections = new Map();
  questions.forEach((q) => sections.set(q.qNo, []));

  let currentQ = null;

  lines.forEach((line) => {
    const normalized = line.trim();
    if (!normalized) return;

    const found = questions.find((q) => {
      const qNo = String(q.qNo).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const patterns = [
        new RegExp(`^(?:q(?:uestion)?\\s*)?${qNo}\\s*[\\)\\].:-]\\s*`, 'i'),
        new RegExp(`^(?:q(?:uestion)?\\s*)?${qNo}\\s+`, 'i'),
      ];
      return patterns.some((re) => re.test(normalized));
    });

    if (found) {
      currentQ = found.qNo;
      return;
    }

    if (currentQ) {
      sections.get(currentQ).push(normalized);
    }
  });

  return questions.map((q) => {
    const text = sections.get(q.qNo).join(' ').trim();
    return {
      qNo: q.qNo,
      answerText: text || 'No answer detected by OCR.',
    };
  });
}

function parseMarks(text) {
  if (!text) return null;
  const line = String(text);
  const patterns = [
    /\((\d+)\s*(?:marks?|m)\)/i,
    /\[(\d+)\s*(?:marks?|m)\]/i,
    /(\d+)\s*(?:marks?|m)\b/i,
    /(?:\(|\[)\s*(\d+)\s*(?:\)|\])\s*$/,
  ];

  for (const pattern of patterns) {
    const match = line.match(pattern);
    if (match?.[1]) return Number(match[1]);
  }
  return null;
}

function stripMarksSuffix(text) {
  return String(text || '')
    .replace(/\((\d+)\s*(?:marks?|m)\)/gi, '')
    .replace(/\[(\d+)\s*(?:marks?|m)\]/gi, '')
    .replace(/(\d+)\s*(?:marks?|m)\b/gi, '')
    .replace(/\s+(?:\(|\[)\s*\d+\s*(?:\)|\])\s*$/, '')
    .trim();
}

function isSectionHeading(line) {
  return /^(section|part)\s+[a-z0-9]+/i.test(line) || /^section\s*[-:]/i.test(line);
}

function parseSectionHeading(line) {
  const cleanLine = cleanText(line);
  if (!isSectionHeading(cleanLine)) return null;

  const markSchemeMatch = cleanLine.match(/[\(\[]\s*(\d+)\s*[xX*×]\s*(\d+)\s*[\)\]]/);
  const sectionCodeMatch = cleanLine.match(/^(section|part)\s+([a-z0-9]+)/i);

  return {
    title: cleanLine,
    sectionCode: sectionCodeMatch?.[2] ? String(sectionCodeMatch[2]).toUpperCase() : '',
    perQuestionMarks: markSchemeMatch?.[1] ? Number(markSchemeMatch[1]) : null,
    questionCount: markSchemeMatch?.[2] ? Number(markSchemeMatch[2]) : null,
  };
}

function isInstructionHeading(line) {
  return /instructions?\s*(to|for)?\s*(candidates?|students?)?/i.test(line);
}

function parseQuestionStart(line) {
  const patterns = [
    /^question\s*[:.\-]?\s*(\d{1,3})(?:\s*[).:-]\s*(.*))?$/i,
    /^q\s*[:.\-]?\s*(\d{1,3})(?:\s*[).:-]\s*(.*))?$/i,
    /^(?:q(?:uestion)?\s*)?(\d{1,2})(?:\s*[.\-]?\s*[\(\[]?\s*([a-zivx]+)\s*[\)\]]?)?\s*[).:-]\s*(.+)$/i,
    /^(\d{1,2})\s+(.+)$/,
  ];

  for (const re of patterns) {
    const m = line.match(re);
    if (m) {
      if (m.length >= 4 && m[3] !== undefined) {
        const mainNo = String(m[1] || '').trim();
        const subNo = String(m[2] || '').trim().toLowerCase();
        const body = m[3] || '';
        return {
          mainNo,
          subNo: subNo || null,
          qNo: subNo ? `${mainNo}.${subNo}` : mainNo,
          body,
        };
      }

      const mainNo = String(m[1] || '').trim();
      const body = (m[2] || '').trim();
      return { mainNo, subNo: null, qNo: mainNo, body };
    }
  }
  return null;
}

function parseOptionStart(line) {
  const m = line.match(/^([a-d])[\)\].:-]\s*(.+)$/i);
  if (!m) return null;
  return { key: m[1].toLowerCase(), text: m[2] };
}

function parseNumericOptionStart(line) {
  // OCR often drops punctuation, so accept both "1) text" and "1 text" for options.
  // We keep this bounded to 1-10 so full question numbers like 15/22 are not misread as options.
  const m = line.match(/^((?:10)|[1-9])(?:\s*[\)\].:-]|\s+)\s*(.+)$/);
  if (!m) return null;
  return { key: m[1], text: m[2] };
}

function parseLetteredLine(line) {
  const m = line.match(/^([a-z]|[ivx]+)[\)\].:-]\s*(.+)$/i);
  if (!m) return null;
  return { key: m[1].toLowerCase(), text: m[2] };
}

function looksLikeMcqStem(text) {
  const t = String(text || '').toLowerCase();
  return (
    t.includes('choose the correct') ||
    t.includes('choose correct') ||
    t.includes('choose one') ||
    t.includes('select one') ||
    t.includes('correct option') ||
    t.includes('mcq') ||
    t.includes('multiple choice') ||
    t.includes('which of the following')
  );
}

function looksLikeOptionText(text) {
  const t = String(text || '').trim();
  if (!t) return false;
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length <= 6 && !/[?]/.test(t)) return true;
  return false;
}

function detectQuestionType({ text, options, subParts }) {
  if ((subParts || []).length > 0) return 'composite';
  if ((options || []).length >= 2) return 'mcq';
  if (/_{3,}|fill in the blanks?/i.test(String(text || ''))) return 'fill_blank';
  return 'descriptive';
}

function finalizeNode(node) {
  if (!node) return null;
  const out = { ...node };
  out.text = cleanText(out.text || '');
  out.options = (out.options || []).map((opt) => ({
    key: String(opt.key || '').toLowerCase(),
    text: cleanText(opt.text || ''),
  }));
  out.subParts = (out.subParts || []).map((sp) => finalizeNode(sp));
  out.type = detectQuestionType(out);
  return out;
}

function flattenQuestionTree(tree) {
  const flat = [];

  for (const q of tree || []) {
    const hasSubParts = Array.isArray(q.subParts) && q.subParts.length > 0;
    if (!hasSubParts) {
      flat.push({
        qNo: q.qNo,
        text: q.text,
        maxMarks: q.maxMarks || 1,
        rubricPoints: q.rubricPoints || [],
        section: q.section || 'Unsectioned',
        options: q.options || [],
        type: q.type || 'descriptive',
        parentQNo: null,
      });
      continue;
    }

    for (const sp of q.subParts) {
      flat.push({
        qNo: sp.qNo,
        text: sp.text,
        maxMarks: sp.maxMarks || q.maxMarks || 1,
        rubricPoints: sp.rubricPoints || [],
        section: sp.section || q.section || 'Unsectioned',
        options: sp.options || [],
        type: sp.type || 'descriptive',
        parentQNo: q.qNo,
      });
    }
  }

  return flat;
}

function parseExamMeta(headerLines) {
  const meta = {
    schoolName: '',
    examTitle: '',
    subject: '',
    className: '',
    time: '',
    fullMarks: '',
  };

  const lines = headerLines.map((x) => x.trim()).filter(Boolean);
  if (lines[0]) meta.schoolName = lines[0];
  if (lines[1]) meta.examTitle = lines[1];

  lines.forEach((line) => {
    const subject = line.match(/subject\s*:\s*(.+)$/i);
    if (subject?.[1]) meta.subject = subject[1].trim();

    const classMatch = line.match(/class\s*:\s*([a-z0-9\- ]+)/i);
    if (classMatch?.[1]) meta.className = classMatch[1].trim();

    const time = line.match(/time\s*:\s*(.+)$/i);
    if (time?.[1]) meta.time = time[1].trim();

    const full = line.match(/full\s*marks?\s*:\s*(.+)$/i);
    if (full?.[1]) meta.fullMarks = full[1].trim();
  });

  return meta;
}

function parseStructuredQuestionPaper(fullText) {
  const lines = cleanText(fullText)
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

  const headerLines = [];
  const instructions = [];
  const sectionOrder = [];
  const sectionSet = new Set();
  const sectionMeta = new Map();
  const questionTree = [];

  let state = 'header';
  let currentSection = 'Unsectioned';
  let currentSectionMarks = 1;
  let currentQuestion = null;
  let currentSubPart = null;
  let pendingLettered = [];
  let numericOptionMode = null;

  const flushPendingLettered = () => {
    if (!pendingLettered.length) return;
    const target = currentSubPart || currentQuestion;
    if (!target) {
      pendingLettered = [];
      return;
    }

    const asOptions = pendingLettered.length >= 3 || looksLikeMcqStem(target.text);
    if (asOptions) {
      target.options = [...(target.options || []), ...pendingLettered];
      numericOptionMode = null;
    } else {
      if (!currentQuestion) {
        pendingLettered = [];
        return;
      }
      const created = pendingLettered.map((item) => ({
        qNo: `${currentQuestion.qNo}.${item.key}`,
        parentQNo: currentQuestion.qNo,
        section: currentQuestion.section || currentSection,
        text: item.text,
        maxMarks: currentQuestion.maxMarks || 1,
        options: [],
        subParts: [],
        rubricPoints: [],
      }));
      currentQuestion.subParts = [...(currentQuestion.subParts || []), ...created];
    }
    pendingLettered = [];
  };

  const flushSubPart = () => {
    if (!currentSubPart || !currentQuestion) return;
    flushPendingLettered();
    currentQuestion.subParts = [...(currentQuestion.subParts || []), finalizeNode(currentSubPart)];
    currentSubPart = null;
  };

  const flushQuestion = () => {
    if (!currentQuestion) return;
    flushSubPart();
    flushPendingLettered();
    questionTree.push(finalizeNode(currentQuestion));
    currentQuestion = null;
  };

  for (const line of lines) {
    if (isInstructionHeading(line)) {
      flushQuestion();
      state = 'instructions';
      continue;
    }

    const parsedSection = parseSectionHeading(line);
    if (parsedSection) {
      flushQuestion();
      state = 'questions';
      currentSection = parsedSection.title;
      currentSectionMarks = parsedSection.perQuestionMarks || 1;
      numericOptionMode = null;
      if (!sectionSet.has(currentSection)) {
        sectionSet.add(currentSection);
        sectionOrder.push(currentSection);
      }
      sectionMeta.set(currentSection, parsedSection);
      continue;
    }

    const questionStart = parseQuestionStart(line);
    if (questionStart && state !== 'instructions') {
      // Handle numeric MCQ options like "1) ... 2) ... 3) ... 4) ..."
      const numericOption = parseNumericOptionStart(line);
      if (numericOption && currentQuestion) {
        const target = currentSubPart || currentQuestion;
        const stemText = target?.text || currentQuestion?.text || '';
        const optionNo = Number(numericOption.key);
        const canStartOptionMode =
          optionNo === 1 &&
          (looksLikeMcqStem(stemText) || /[:?]\s*$/.test(stemText) || (target?.options || []).length > 0);

        const canContinueOptionMode =
          numericOptionMode &&
          optionNo === numericOptionMode.next &&
          optionNo <= 10;

        if (canStartOptionMode || canContinueOptionMode) {
          flushPendingLettered();
          target.options = [...(target.options || []), { key: numericOption.key, text: numericOption.text }];
          numericOptionMode = { next: optionNo + 1 };
          continue;
        }
      }

      numericOptionMode = null;
      if (state === 'header') state = 'questions';
      const detectedMarks = parseMarks(line) || currentSectionMarks || 1;

      if (questionStart.subNo) {
        // If parser reads "3.a Primary Kin", treat it as an option for Q3 in MCQ-like contexts.
        const subIsOptionLetter = /^[a-d]$/i.test(questionStart.subNo);
        const bodyLooksOption = looksLikeOptionText(questionStart.body);
        if (
          subIsOptionLetter &&
          bodyLooksOption &&
          currentQuestion &&
          String(currentQuestion.qNo) === String(questionStart.mainNo) &&
          (looksLikeMcqStem(currentQuestion.text) || currentQuestion.options?.length > 0)
        ) {
          flushPendingLettered();
          currentQuestion.options = [
            ...(currentQuestion.options || []),
            { key: questionStart.subNo.toLowerCase(), text: stripMarksSuffix(questionStart.body) },
          ];
          continue;
        }

        if (!currentQuestion || currentQuestion.qNo !== questionStart.mainNo) {
          flushQuestion();
          currentQuestion = {
            qNo: questionStart.mainNo,
            section: currentSection,
            text: '',
            maxMarks: detectedMarks,
            options: [],
            subParts: [],
            rubricPoints: [],
          };
        } else {
          flushSubPart();
        }

        currentSubPart = {
          qNo: `${questionStart.mainNo}.${questionStart.subNo}`,
          parentQNo: questionStart.mainNo,
          section: currentSection,
          text: stripMarksSuffix(questionStart.body || ''),
          maxMarks: detectedMarks,
          options: [],
          subParts: [],
          rubricPoints: [],
        };
      } else {
        flushQuestion();
        currentQuestion = {
          qNo: questionStart.qNo,
          section: currentSection,
          text: stripMarksSuffix(questionStart.body || ''),
          maxMarks: detectedMarks,
          options: [],
          subParts: [],
          rubricPoints: [],
        };
      }
      continue;
    }

    if (state === 'header') {
      headerLines.push(line);
      continue;
    }

    if (state === 'instructions') {
      if (/^\d{1,2}[).:-]\s*/.test(line)) {
        instructions.push(line.replace(/^\d{1,2}[).:-]\s*/, '').trim());
      } else {
        instructions.push(line);
      }
      continue;
    }

    if (state === 'questions') {
      if (!currentQuestion) continue;
      const option = parseOptionStart(line);
      const lettered = parseLetteredLine(line);
      const numericOption = parseNumericOptionStart(line);

      if (numericOption && currentQuestion) {
        const target = currentSubPart || currentQuestion;
        const stemText = target?.text || currentQuestion?.text || '';
        const optionNo = Number(numericOption.key);
        const canStartOptionMode =
          optionNo === 1 &&
          (looksLikeMcqStem(stemText) || /[:?]\s*$/.test(stemText) || (target?.options || []).length > 0);
        const canContinueOptionMode =
          numericOptionMode &&
          optionNo === numericOptionMode.next &&
          optionNo <= 10;

        if (canStartOptionMode || canContinueOptionMode) {
          flushPendingLettered();
          target.options = [...(target.options || []), { key: numericOption.key, text: numericOption.text }];
          numericOptionMode = { next: optionNo + 1 };
          continue;
        }
      }

      if (option || lettered) {
        numericOptionMode = null;
        const item = option || lettered;
        pendingLettered.push({ key: item.key, text: item.text });
      } else {
        numericOptionMode = null;
        flushPendingLettered();
        if (currentSubPart) {
          currentSubPart.text = `${currentSubPart.text} ${stripMarksSuffix(line)}`.trim();
        } else {
          currentQuestion.text = `${currentQuestion.text} ${stripMarksSuffix(line)}`.trim();
        }
        const detectedMarks = parseMarks(line);
        if (detectedMarks) {
          if (currentSubPart) currentSubPart.maxMarks = detectedMarks;
          else currentQuestion.maxMarks = detectedMarks;
        }
      }
    }
  }

  flushQuestion();

  const examMeta = parseExamMeta(headerLines);
  const flatQuestions = flattenQuestionTree(questionTree);
  const sections = sectionOrder.map((title) => {
    const parsed = sectionMeta.get(title) || {};
    const extractedQuestionCount = flatQuestions.filter((q) => q.section === title).length;
    const perQuestionMarks = parsed.perQuestionMarks || null;
    const questionCount = parsed.questionCount || extractedQuestionCount;
    const totalMarks = perQuestionMarks && questionCount ? perQuestionMarks * questionCount : null;

    return {
      title,
      sectionCode: parsed.sectionCode || '',
      perQuestionMarks,
      questionCount,
      extractedQuestionCount,
      totalMarks,
    };
  });

  return {
    examMeta,
    instructions: instructions.filter(Boolean),
    sections,
    questionTree,
    questions: flatQuestions,
    headerLines,
  };
}

async function extractQuestionsFromQuestionPaper({ questionPaperImages, subject }) {
  const chunks = [];

  for (const image of questionPaperImages || []) {
    const text = await extractTextFromImage(image);
    if (text) chunks.push(normalizeOcrConfusions(text, subject));
  }

  const fullText = cleanText(chunks.join('\n'));
  if (!fullText) {
    return {
      examMeta: { schoolName: '', examTitle: '', subject: '', className: '', time: '', fullMarks: '' },
      instructions: [],
      sections: [],
      questions: [],
      headerLines: [],
    };
  }

  const normalizedText = await normalizeSpellingWithLlm(fullText);
  return parseStructuredQuestionPaper(normalizedText);
}

async function extractAnswerMappings({ answerSheetImages, questions, subject }) {
  const extractedChunks = [];

  for (const image of answerSheetImages || []) {
    const text = await extractTextFromImage(image);
    if (text) extractedChunks.push(normalizeOcrConfusions(text, subject));
  }

  const fullText = cleanText(extractedChunks.join('\n'));
  const normalizedText = await normalizeSpellingWithLlm(fullText);

  if (!normalizedText) {
    return questions.map((q) => ({
      qNo: q.qNo,
      answerText: 'No answer detected by OCR.',
    }));
  }

  return buildQuestionSections(normalizedText, questions);
}

module.exports = { extractAnswerMappings, extractQuestionsFromQuestionPaper };
