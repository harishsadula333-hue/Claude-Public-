// Turn uploaded files, pasted text and web pages into clean text for the
// knowledge base. Images and scanned PDFs are read with Claude vision.
import path from 'node:path';
import mammoth from 'mammoth';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { convert as htmlToText } from 'html-to-text';
import { extractText as pdfExtractText, getDocumentProxy } from 'unpdf';
import { transcribeImage, transcribePdf } from './llm.js';

let sharp = null;
try {
  sharp = (await import('sharp')).default;
} catch {
  /* optional: images are sent as-is when sharp is not installed */
}

const TEXT_EXT = new Set(['.txt', '.md', '.markdown', '.json', '.xml', '.yaml', '.yml', '.log', '.rtf', '.ini']);
const IMAGE_EXT = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };

export const SUPPORTED_EXTENSIONS = [
  '.pdf', '.docx', '.xlsx', '.csv', '.tsv', '.pptx', '.html', '.htm',
  ...TEXT_EXT, ...Object.keys(IMAGE_EXT),
];

const HTML_OPTIONS = {
  wordwrap: false,
  selectors: [
    { selector: 'a', options: { ignoreHref: true } },
    { selector: 'img', format: 'skip' },
    { selector: 'table', format: 'dataTable', options: { maxColumnWidth: 80, uppercaseHeaderCells: false } },
    ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((h) => ({ selector: h, options: { uppercase: false } })),
    { selector: 'nav', format: 'skip' },
    { selector: 'script', format: 'skip' },
    { selector: 'style', format: 'skip' },
    { selector: 'noscript', format: 'skip' },
    { selector: 'svg', format: 'skip' },
  ],
};

export function cleanText(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

/** @returns {Promise<{text: string, note?: string}>} */
export async function extractFile({ buffer, filename }) {
  const ext = path.extname(filename).toLowerCase();

  if (TEXT_EXT.has(ext)) return { text: buffer.toString('utf8') };
  if (ext === '.html' || ext === '.htm') return { text: htmlToText(buffer.toString('utf8'), HTML_OPTIONS) };
  if (ext === '.csv') return { text: delimitedToText(buffer.toString('utf8'), ',') };
  if (ext === '.tsv') return { text: delimitedToText(buffer.toString('utf8'), '\t') };
  if (ext === '.docx') return extractDocx(buffer);
  if (ext === '.xlsx') return extractXlsx(buffer);
  if (ext === '.pptx') return extractPptx(buffer);
  if (ext === '.pdf') return extractPdf(buffer);
  if (IMAGE_EXT[ext]) return extractImage(buffer, IMAGE_EXT[ext]);
  if (ext === '.doc' || ext === '.xls' || ext === '.ppt') {
    throw new Error(`Old ${ext} format is not supported. Please save it as ${ext}x and upload again.`);
  }
  throw new Error(`Unsupported file type "${ext || 'unknown'}".`);
}

async function extractDocx(buffer) {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  return { text: htmlToText(html, HTML_OPTIONS) };
}

async function extractXlsx(buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const parts = [];
  wb.eachSheet((sheet) => {
    const rows = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const cells = [];
      for (let c = 1; c <= row.cellCount; c++) cells.push(cellText(row.getCell(c)));
      rows.push(cells);
    });
    if (rows.length) parts.push(`## Sheet: ${sheet.name}\n${rowsToText(rows)}`);
  });
  return { text: parts.join('\n\n') };
}

function cellText(cell) {
  try {
    const t = cell.text;
    return t === undefined || t === null ? '' : String(t).trim();
  } catch {
    return '';
  }
}

function parseDelimited(text, delim) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) { row.push(field.trim()); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field.trim()); field = '';
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field.trim());
  if (row.some((f) => f !== '')) rows.push(row);
  return rows;
}

function delimitedToText(text, delim) {
  return rowsToText(parseDelimited(text.replace(/^﻿/, ''), delim));
}

// Tables become one "Header: value" line per row: easy for both the model and
// keyword retrieval, and each row stays self-describing when chunked.
function rowsToText(rows) {
  if (!rows.length) return '';
  const header = rows[0];
  const looksLikeHeader = header.every((h) => h && isNaN(Number(h))) && rows.length > 1;
  if (!looksLikeHeader) return rows.map((r) => r.filter(Boolean).join(' | ')).join('\n');
  const lines = [`Columns: ${header.join(' | ')}`];
  for (const r of rows.slice(1)) {
    const pairs = r.map((v, i) => (v ? `${header[i] || `Column ${i + 1}`}: ${v}` : '')).filter(Boolean);
    if (pairs.length) lines.push(`- ${pairs.join('; ')}`);
  }
  return lines.join('\n');
}

async function extractPptx(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const slides = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10));
  const out = [];
  for (const [i, name] of slides.entries()) {
    const xml = await zip.files[name].async('string');
    const paras = xml.split(/<\/a:p>/).map((p) =>
      [...p.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join(''),
    ).filter((t) => t.trim());
    if (paras.length) out.push(`## Slide ${i + 1}\n${paras.join('\n')}`);
  }
  return { text: out.join('\n\n') };
}

function decodeXml(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

async function extractPdf(buffer) {
  let pages = [];
  let totalPages = 0;
  try {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const res = await pdfExtractText(pdf, { mergePages: false });
    totalPages = res.totalPages;
    pages = res.text;
  } catch {
    /* fall through to vision */
  }
  const text = pages.map((t, i) => (t.trim() ? `## Page ${i + 1}\n${t.trim()}` : '')).filter(Boolean).join('\n\n');
  const charsPerPage = totalPages ? text.length / totalPages : 0;
  // Scanned or image-only PDF: let Claude read the pages visually.
  if (charsPerPage < 25 && buffer.length < 30 * 1024 * 1024) {
    const vision = await transcribePdf(buffer);
    return { text: vision, note: 'Read with AI vision (scanned or image-based PDF).' };
  }
  return { text };
}

async function extractImage(buffer, mediaType) {
  let data = buffer;
  let type = mediaType;
  if (sharp) {
    const img = sharp(buffer, { animated: false });
    const meta = await img.metadata();
    const longest = Math.max(meta.width || 0, meta.height || 0);
    if (longest > 2400 || buffer.length > 4.5 * 1024 * 1024 || mediaType === 'image/gif') {
      data = await img.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
      type = 'image/jpeg';
    }
  }
  if (data.length > 5 * 1024 * 1024) throw new Error('Image is too large (max 5 MB). Please upload a smaller image.');
  const text = await transcribeImage(data, type);
  return { text, note: 'Read with AI vision.' };
}

/** Fetch a public web page and extract its readable text. */
export async function extractUrl(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('Please enter a valid URL, e.g. https://example.com/about');
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error('Only http and https links are supported.');
  assertPublicHost(url.hostname);
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AskBaseBot/1.0)', Accept: 'text/html,text/plain;q=0.9,*/*;q=0.5' },
  });
  if (!res.ok) throw new Error(`The page returned HTTP ${res.status}.`);
  const type = res.headers.get('content-type') || '';
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 10 * 1024 * 1024) throw new Error('The page is too large.');
  if (type.includes('pdf')) return { ...(await extractPdf(buf)), title: url.hostname + url.pathname };
  const body = buf.toString('utf8');
  const title = (body.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || url.hostname + url.pathname).trim();
  const text = type.includes('html') || /<html|<body/i.test(body) ? htmlToText(body, HTML_OPTIONS) : body;
  return { text, title };
}

// Basic SSRF guard: refuse obvious private / local hosts.
function assertPublicHost(host) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  const privateHost =
    h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.internal') || h.endsWith('.local') ||
    /^(127\.|10\.|0\.|169\.254\.|192\.168\.)/.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    (h.includes(':') && (h === '::1' || /^(fc|fd|fe80)/.test(h)));
  if (privateHost) throw new Error('Private or local addresses cannot be imported.');
}
