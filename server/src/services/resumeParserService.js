import fs from 'node:fs/promises';
import path from 'node:path';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { AppError } from '../utils/httpError.js';

export const MAX_RESUME_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MIN_READABLE_CHARS = 50;
export const MIN_READABLE_WORDS = 8;
export const MAX_EXTRACTED_CHARS = 22000;

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx']);
const PDF_MIMES = new Set(['application/pdf', 'application/x-pdf']);
const DOCX_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
  'application/x-zip-compressed',
]);
const GENERIC_MIMES = new Set(['application/octet-stream', '']);

function hasPdfSignature(buffer) {
  // %PDF-
  return (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  );
}

function hasZipSignature(buffer) {
  // PK\x03\x04, PK\x05\x06, or PK\x07\x08
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    ((buffer[2] === 0x03 && buffer[3] === 0x04) ||
      (buffer[2] === 0x05 && buffer[3] === 0x06) ||
      (buffer[2] === 0x07 && buffer[3] === 0x08))
  );
}

function normalizeExtractedText(raw) {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function countWords(text) {
  return text
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter((w) => w.length > 0).length;
}

export function sanitizeDisplayFilename(originalname) {
  const base = path.basename(String(originalname || 'resume')).replace(/[\r\n\t\0]/g, '');
  return base.slice(0, 180) || 'resume';
}

/**
 * Validates file extension, declared MIME type, size, and binary magic bytes.
 * Returns normalized fileType: 'pdf' | 'docx'.
 */
export function validateResumeFileMeta(file, buffer) {
  if (!file || !buffer) {
    throw new AppError(400, 'Please upload a PDF or DOCX resume file.');
  }

  if (buffer.length === 0) {
    throw new AppError(400, 'The uploaded file is empty. Please choose a valid PDF or DOCX resume.');
  }

  if (buffer.length > MAX_RESUME_FILE_SIZE_BYTES) {
    throw new AppError(413, 'File is too large. Maximum allowed resume size is 5 MB.');
  }

  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = String(file.mimetype || '').toLowerCase().trim();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new AppError(
      400,
      'Unsupported file type. Please upload a PDF (.pdf) or Word (.docx) document.'
    );
  }

  if (ext === '.pdf') {
    if (!PDF_MIMES.has(mime) && !GENERIC_MIMES.has(mime)) {
      throw new AppError(400, 'Invalid PDF MIME type. Please upload a valid PDF document.');
    }
    if (!hasPdfSignature(buffer)) {
      throw new AppError(
        400,
        'The uploaded file does not appear to be a valid PDF document. Please check the file and try again.'
      );
    }
    return 'pdf';
  }

  if (ext === '.docx') {
    if (!DOCX_MIMES.has(mime) && !GENERIC_MIMES.has(mime)) {
      throw new AppError(400, 'Invalid DOCX MIME type. Please upload a valid .docx Word document.');
    }
    if (!hasZipSignature(buffer)) {
      throw new AppError(
        400,
        'The uploaded file does not appear to be a valid DOCX document. Legacy .doc files are not supported — please save as .docx or PDF.'
      );
    }
    return 'docx';
  }

  throw new AppError(400, 'Unsupported file format. Only PDF and DOCX files are accepted.');
}

async function extractPdfText(buffer) {
  let parser = null;
  try {
    parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    return {
      rawText: result?.text || '',
      pageCount: Number(result?.total || result?.pages?.length || 1),
    };
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    const name = String(err?.name || '').toLowerCase();
    if (name.includes('password') || msg.includes('password') || msg.includes('encrypted')) {
      throw new AppError(
        422,
        'This PDF is password-protected. Please upload an unlocked, readable PDF or DOCX file.'
      );
    }
    throw new AppError(
      400,
      'Could not read this PDF file. It may be corrupted or use an unsupported format.'
    );
  } finally {
    if (parser && typeof parser.destroy === 'function') {
      try {
        await parser.destroy();
      } catch {
        // Ignore cleanup errors from pdf-parse
      }
    }
  }
}

async function extractDocxText(buffer) {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return {
      rawText: result?.value || '',
      pageCount: null,
    };
  } catch {
    throw new AppError(
      400,
      'Could not read this DOCX file. Make sure it is a valid Word (.docx) document and not corrupted or password-protected.'
    );
  }
}

/**
 * Reads a temporarily uploaded resume file from disk, validates its binary content,
 * extracts readable text, and returns metadata without logging file contents.
 */
export async function extractResumeTextFromFile(file) {
  if (!file?.path) {
    throw new AppError(400, 'Upload failed — no file received.');
  }

  const buffer = await fs.readFile(file.path);
  const fileType = validateResumeFileMeta(file, buffer);

  const { rawText, pageCount } =
    fileType === 'pdf' ? await extractPdfText(buffer) : await extractDocxText(buffer);

  const cleaned = normalizeExtractedText(rawText);
  const wordCount = countWords(cleaned);

  if (cleaned.length < MIN_READABLE_CHARS || wordCount < MIN_READABLE_WORDS) {
    if (fileType === 'pdf') {
      throw new AppError(
        422,
        'This PDF appears to be scanned or image-based, so readable text could not be extracted. Please upload a text-selectable PDF or DOCX file, or build your resume in Resume Creator.'
      );
    }
    throw new AppError(
      422,
      'Insufficient readable text found in this DOCX file. Please upload a resume containing selectable text (not images only).'
    );
  }

  const truncated = cleaned.length > MAX_EXTRACTED_CHARS;
  const text = truncated ? cleaned.slice(0, MAX_EXTRACTED_CHARS) : cleaned;

  return {
    text,
    fileType,
    displayName: sanitizeDisplayFilename(file.originalname),
    sizeBytes: buffer.length,
    wordCount,
    charCount: cleaned.length,
    pageCount,
    truncated,
  };
}

/**
 * Safely deletes a temporary uploaded file if it exists.
 */
export async function cleanupTempFile(filePath) {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch {
    // Already removed or inaccessible — ignore safely
  }
}

/**
 * Formats a saved SQLite resume object into clean plain text so the exact same
 * Gemini analysis pipeline can evaluate saved Resume Creator entries.
 */
export function serializeSavedResumeToText(resume) {
  const lines = [];
  const p = resume.personal || {};
  const header = [p.fullName, p.title, p.email, p.phone, p.location, p.linkedin, p.github]
    .filter(Boolean)
    .join(' | ');
  if (header) lines.push(header);

  if (resume.summary) {
    lines.push('\nPROFESSIONAL SUMMARY');
    lines.push(resume.summary);
  }
  if (resume.education?.length) {
    lines.push('\nEDUCATION');
    for (const e of resume.education) {
      lines.push(
        [e.degree, e.institution, e.year, e.score].filter(Boolean).join(' — ')
      );
    }
  }
  if (resume.technicalSkills?.length || resume.softSkills?.length) {
    lines.push('\nSKILLS');
    if (resume.technicalSkills?.length) lines.push(`Technical: ${resume.technicalSkills.join(', ')}`);
    if (resume.softSkills?.length) lines.push(`Soft Skills: ${resume.softSkills.join(', ')}`);
  }
  if (resume.experience?.length) {
    lines.push('\nWORK EXPERIENCE');
    for (const e of resume.experience) {
      lines.push([e.role, e.company, e.duration].filter(Boolean).join(' — '));
      if (e.description) lines.push(e.description);
    }
  }
  if (resume.internships?.length) {
    lines.push('\nINTERNSHIPS');
    for (const e of resume.internships) {
      lines.push([e.role, e.company, e.duration].filter(Boolean).join(' — '));
      if (e.description) lines.push(e.description);
    }
  }
  if (resume.projects?.length) {
    lines.push('\nPROJECTS');
    for (const proj of resume.projects) {
      lines.push([proj.name, proj.tech, proj.link].filter(Boolean).join(' | '));
      if (proj.description) lines.push(proj.description);
    }
  }
  if (resume.certifications?.length) {
    lines.push('\nCERTIFICATIONS');
    for (const c of resume.certifications) {
      lines.push([c.name, c.issuer, c.year].filter(Boolean).join(' — '));
    }
  }
  if (resume.achievements?.length) {
    lines.push('\nACHIEVEMENTS');
    for (const a of resume.achievements) lines.push(`- ${a}`);
  }
  if (resume.additionalInfo) {
    lines.push('\nADDITIONAL INFORMATION');
    lines.push(resume.additionalInfo);
  }

  const text = normalizeExtractedText(lines.join('\n'));
  const wordCount = countWords(text);
  if (text.length < MIN_READABLE_CHARS || wordCount < MIN_READABLE_WORDS) {
    throw new AppError(
      422,
      'This saved resume does not contain enough content to analyze yet. Add your summary, skills, education, or projects first.'
    );
  }

  return {
    text: text.slice(0, MAX_EXTRACTED_CHARS),
    wordCount,
    charCount: text.length,
    truncated: text.length > MAX_EXTRACTED_CHARS,
  };
}
