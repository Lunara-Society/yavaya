import { describe, expect, it } from 'vitest';
import { workflowCommand, workflowWords } from '@/i18n/workflows';
import { documentRtf, reportCsv, rtfEscape } from '@/lib/roxi-workflows';

describe('Roxi workbench', () => {
  it('routes exact bilingual requests, not unrelated conversations', () => {
    expect(workflowCommand('Crear documento profesional')).toBe('document');
    expect(workflowCommand('Download business report!')).toBe('business');
    expect(workflowCommand('Crear pieza gráfica')).toBe('media');
    expect(workflowCommand('Quiero aprender a crear documento profesional')).toBeNull();
    expect(workflowCommand('Me duele el pecho')).toBeNull();
  });
  it('makes an editable Unicode RTF and cannot inject control groups', () => {
    expect(rtfEscape('Español {x} \\b\n😀')).toBe('Espa\\u241?ol \\{x\\} \\\\b\\line \\u-10179?\\u-8704?');
    const doc = documentRtf({ kind: 'Carta', heading: 'Cotización', author: 'A', recipient: 'B', date: '2026-12-27', body: '{\\evil}' }, workflowWords('es'));
    expect(doc.startsWith('{\\rtf1')).toBe(true);
    expect(doc).toContain('Cotizaci\\u243?n');
    expect(doc).toContain('\\{\\\\evil\\}');
  });
  it('keeps currencies separate, negative numeric values, and quotes CSV text', () => {
    const row = { currency: 'USD', sales: 34.5, salesCount: 2, costedSales: 20, costOfCostedSales: 30, grossProfitOnCosted: -10, stockBought: 8, expenses: 40, cashDifference: -13.5, owedToMe: 3, iOwe: 4 };
    const csv = reportCsv(workflowWords('en').columns, [row, { ...row, currency: 'NIO' }]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('"USD",34.50,2,20.00,30.00,-10.00,8.00,40.00,-13.50,3.00,4.00');
    expect(csv).toContain('"NIO"');
    expect(reportCsv(['=malicious'], [])).toContain('"\'=malicious"');
    expect(reportCsv(['Header'], [])).toBe('\uFEFF"Header"\r\n');
  });
});
