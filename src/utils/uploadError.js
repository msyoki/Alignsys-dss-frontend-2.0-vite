// Turns a failed dashboard upload into what the upload panel's error card shows: a short
// title (by cause and action), the file(s) with their size, and one line on what to do.
// Uses the API response where the browser can read it (status code, the backend's
// `error` / `detail` / `message` text). A 413 "Request Entity Too Large" sent by the web
// server in front of the API often has no CORS headers; the browser then hides it and the
// request looks like a network error, so that case also mentions size.

/** "31.4 MB", "820 KB": a size for people. */
export const formatSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const fileOf = (f) => f?.file || f;
const totalSize = (files = []) => files.reduce((sum, f) => sum + (fileOf(f)?.size || 0), 0);

// Readable text from the backend's JSON (string bodies are usually HTML error pages: ignored).
const serverText = (data) => {
  if (!data || typeof data !== 'object') return '';
  const text = data.error || data.detail || data.message;
  return typeof text === 'string' && text.length < 300 ? text : '';
};

const VERBS = { selfSign: 'sign', mailtoSigners: 'send', saveToMyFolder: 'save' };

/**
 * @param error   the axios error, or null when the server answered but didn't confirm the upload
 * @param files   the files that were being uploaded ([{ file }] or File)
 * @param action  selfSign | mailtoSigners | saveToMyFolder
 * @param name    the merged document's name (several files), if given
 * @returns { cause, title, reason, fileLabel, size }
 *   cause: tooLarge | network | signedOut | rejected | server | timeout | offline | unconfirmed
 */
export function describeUploadError(error, files = [], action, name) {
  const many = files.length > 1;
  const fileLabel = many ? `${(name || '').trim() || 'Merged document'} · ${files.length} files` : (fileOf(files[0])?.name || 'Your file');
  const size = formatSize(totalSize(files));
  const verb = VERBS[action] || 'upload';
  const out = (cause, title, reason) => ({ cause, title, reason, fileLabel, size });

  if (!error) return out('unconfirmed', 'Upload not confirmed', "The server didn't confirm it. Try again.");
  const status = error.response?.status;
  if (status === 413) {
    return out('tooLarge', `Too large to ${verb}`, many
      ? 'Remove a file, or upload smaller copies.'
      : 'Upload a smaller copy, or split it into parts.');
  }
  if (status === 401 || status === 403) return out('signedOut', 'Your session has ended', 'Sign in again; your files are still here.');
  if (status >= 400 && status < 500) {
    const text = serverText(error.response?.data);
    return out('rejected', many ? 'Files not accepted' : 'File not accepted', text || 'It may be damaged or password-protected.');
  }
  if (status >= 500) return out('server', 'Something went wrong', 'A problem on our side. Try again in a moment.');
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return out('timeout', 'Upload timed out', 'It took too long. Check your connection and try again.');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return out('offline', "You're offline", 'Check your internet connection and try again.');
  // No response the browser can read: a dropped connection, or a "too large" refusal
  // without CORS headers.
  return out('network', "Upload didn't go through", many
    ? 'The connection dropped, or they\'re too large for the server.'
    : 'The connection dropped, or it\'s too large for the server.');
}
