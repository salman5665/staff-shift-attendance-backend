import { describe, expect, it } from 'vitest';
import { escapeCsvCell, toCsv } from '../../src/utils/csv.js';

describe('CSV utility', () => {
  it('quotes cells containing commas, double quotes, or newlines per RFC 4180', () => {
    expect(escapeCsvCell('Jaipur, Rajasthan')).toBe('"Jaipur, Rajasthan"');
    expect(escapeCsvCell('Bridal "Zari" Box')).toBe('"Bridal ""Zari"" Box"');
    expect(escapeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
  });

  it('neutralizes spreadsheet formula injection characters', () => {
    expect(escapeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell('@malicious')).toBe("'@malicious");
  });

  it('serializes headers and rows cleanly', () => {
    const csv = toCsv(
      [
        { key: 'name', label: 'Staff Name' },
        { key: 'hours', label: 'Regular Hours' },
      ],
      [
        { name: 'Ananya Nair', hours: '8.00' },
        { name: 'Rohan, Verma', hours: '7.50' },
      ]
    );

    expect(csv).toBe('Staff Name,Regular Hours\r\nAnanya Nair,8.00\r\n"Rohan, Verma",7.50');
  });
});
