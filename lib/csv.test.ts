import { describe, expect, it } from 'vitest';
import { buildCsv, escapeCsvField } from './csv';

describe('escapeCsvField', () => {
  it('prefixes values starting with formula characters', () => {
    expect(escapeCsvField('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvField('+1+1')).toBe("'+1+1");
    expect(escapeCsvField('-1+1')).toBe("'-1+1");
    expect(escapeCsvField('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('leaves ordinary values untouched', () => {
    expect(escapeCsvField('GABC')).toBe('GABC');
    expect(escapeCsvField('')).toBe('');
  });

  it('quotes values containing commas, quotes or newlines', () => {
    expect(escapeCsvField('a,b')).toBe('"a,b"');
    expect(escapeCsvField('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvField('line1\nline2')).toBe('"line1\nline2"');
  });

  it('neutralises and quotes formula values with separators', () => {
    expect(escapeCsvField('=HYPERLINK("http://x","y")')).toBe(
      '"\'=HYPERLINK(""http://x"",""y"")"',
    );
  });
});

describe('buildCsv', () => {
  it('escapes every field and joins rows with CRLF', () => {
    const csv = buildCsv([
      ['Address', 'Status'],
      ['=cmd|calc', '@evil'],
    ]);
    expect(csv).toBe("Address,Status\r\n'=cmd|calc,'@evil");
  });
});
