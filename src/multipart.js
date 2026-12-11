import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']);
const ALLOWED_VIDEO_EXT = new Set(['.mp4', '.webm', '.mov', '.m4v']);
const ALLOWED_HTML_EXT = new Set(['.html', '.htm']);

export function readRequestBody(req, maxBytes = 64 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request payload exceeds maximum allowed size (64MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sanitizeFilename(originalName, fallbackExt) {
  const ext = path.extname(originalName || '').toLowerCase();
  const safeExt = ext && /^[.a-z0-9]+$/.test(ext) ? ext : fallbackExt;
  const stem = path
    .basename(originalName || 'upload', ext)
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'asset';
  return `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${stem}${safeExt}`;
}

function parseDispositionParams(headerValue) {
  const result = {};
  for (const part of headerValue.split(';')) {
    const match = part.trim().match(/^([a-zA-Z0-9_-]+)="?([^"]*)"?$/);
    if (match) {
      result[match[1].toLowerCase()] = match[2];
    }
  }
  return result;
}

export async function parseMultipartForm(req, uploadDirs) {
  const contentType = req.headers['content-type'] || '';
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!boundaryMatch) {
    throw new Error('Invalid multipart boundary.');
  }
  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const raw = await readRequestBody(req);

  const fields = {};
  const files = {};

  const boundaryBuf = Buffer.from(`--${boundary}`);
  const headerSep = Buffer.from('\r\n\r\n');

  let pos = raw.indexOf(boundaryBuf);
  while (pos !== -1) {
    const partStart = pos + boundaryBuf.length;
    // Check closing "--"
    if (raw[partStart] === 45 && raw[partStart + 1] === 45) break;

    const contentStart = raw[partStart] === 13 && raw[partStart + 1] === 10 ? partStart + 2 : partStart;
    const nextBoundary = raw.indexOf(boundaryBuf, contentStart);
    if (nextBoundary === -1) break;

    // Strip trailing \r\n before next boundary
    let partEnd = nextBoundary;
    if (raw[partEnd - 2] === 13 && raw[partEnd - 1] === 10) {
      partEnd -= 2;
    }

    const partBuf = raw.subarray(contentStart, partEnd);
    const sepIdx = partBuf.indexOf(headerSep);
    if (sepIdx !== -1) {
      const headersStr = partBuf.subarray(0, sepIdx).toString('utf8');
      const bodyBuf = partBuf.subarray(sepIdx + 4);

      const dispLine = headersStr
        .split('\r\n')
        .find((line) => line.toLowerCase().startsWith('content-disposition:'));

      if (dispLine) {
        const params = parseDispositionParams(dispLine.slice('content-disposition:'.length));
        const fieldName = params.name;
        const filename = params.filename;

        if (fieldName) {
          if (filename !== undefined) {
            if (filename.trim() && bodyBuf.length > 0) {
              const typeLine = headersStr
                .split('\r\n')
                .find((line) => line.toLowerCase().startsWith('content-type:')) || '';
              const mimeType = typeLine.slice('content-type:'.length).trim().toLowerCase();
              const ext = path.extname(filename).toLowerCase();

              const isVideo =
                ALLOWED_VIDEO_EXT.has(ext) || mimeType.startsWith('video/');
              const isImage =
                ALLOWED_IMAGE_EXT.has(ext) || mimeType.startsWith('image/');
              const isHtml =
                Boolean(uploadDirs?.allowHtml) &&
                (ALLOWED_HTML_EXT.has(ext) || mimeType.includes('text/html'));

              if (isImage || isVideo || isHtml) {
                const storedName = sanitizeFilename(filename, isHtml ? '.html' : isVideo ? '.mp4' : '.png');
                const resolvedMime =
                  mimeType ||
                  (isHtml ? 'text/html; charset=utf-8' : isVideo ? 'video/mp4' : ext === '.png' ? 'image/png' : 'image/jpeg');

                if (uploadDirs?.memoryOnly) {
                  if (!files[fieldName]) files[fieldName] = [];
                  files[fieldName].push({
                    originalName: filename,
                    storedName,
                    isVideo,
                    isHtml,
                    mimeType: resolvedMime,
                    size: bodyBuf.length,
                    buffer: bodyBuf
                  });
                } else {
                  const targetDir = isHtml
                    ? uploadDirs.maps || uploadDirs.default
                    : isVideo
                      ? uploadDirs.videos || uploadDirs.default
                      : uploadDirs.images || uploadDirs.default;
                  fs.mkdirSync(targetDir, { recursive: true });
                  const fullPath = path.join(targetDir, storedName);
                  fs.writeFileSync(fullPath, bodyBuf);

                  const publicPrefix = isHtml
                    ? uploadDirs.mapsUrlPrefix || uploadDirs.defaultUrlPrefix
                    : isVideo
                      ? uploadDirs.videosUrlPrefix || uploadDirs.defaultUrlPrefix
                      : uploadDirs.imagesUrlPrefix || uploadDirs.defaultUrlPrefix;

                  if (!files[fieldName]) files[fieldName] = [];
                  files[fieldName].push({
                    originalName: filename,
                    storedName,
                    isVideo,
                    isHtml,
                    mimeType: resolvedMime,
                    size: bodyBuf.length,
                    url: `${publicPrefix}/${storedName}`
                  });
                }
              }
            }
          } else {
            const value = bodyBuf.toString('utf8');
            if (fields[fieldName] !== undefined) {
              if (!Array.isArray(fields[fieldName])) {
                fields[fieldName] = [fields[fieldName]];
              }
              fields[fieldName].push(value);
            } else {
              fields[fieldName] = value;
            }
          }
        }
      }
    }

    pos = nextBoundary;
  }

  return { fields, files };
}
