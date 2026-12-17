/**
 * Escapes a single CSV field according to RFC 4180 and mitigates CSV formula injection.
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }

  let str = String(value);

  // Guard against spreadsheet formula injection when exported CSV is opened in Excel/Sheets.
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

/**
 * Serializes headers and row objects/arrays into an RFC-4180 CSV string.
 */
export function toCsv(headers, rows) {
  const headerLine = headers.map((h) => escapeCsvCell(h.label ?? h)).join(',');
  const lines = rows.map((row) =>
    headers
      .map((h, index) => {
        const key = typeof h === 'string' ? h : h.key;
        const val = Array.isArray(row) ? row[index] : row[key];
        return escapeCsvCell(val);
      })
      .join(',')
  );

  return [headerLine, ...lines].join('\r\n');
}
