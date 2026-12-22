// A misread row and a misread total can agree with each other. The independent
// check is what the worker types from the paper, even after a third OCR read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime } from './receipt-scan-harness.mjs';

const totalKey = '-1:totalUnits';
const disputed = { noteIndex: 0, field: 'totalUnits', reason: 'disagreement' };
const suspect = { noteIndex: 0, rowIndex: 1, sourcePage: 1, lineNumber: 12, field: 'quantity', reason: 'disagreement' };
const summary = { 'disagreement:totalUnits': 1 };
const doc = 'aiScanResponse.scan.documents[0]';

async function scan(verification, misread = false) {
  const products = ['101', '1231', '649'].map((code, i) => ({
    id: 'test_' + code, code, barcode: '710000' + i, name: 'בדיקה ' + code, listPrice: 10, price: 10
  }));
  const quantities = [2, 6, 10];
  const items = products.map((p, i) => ({ productId: p.id, name: p.name, barcode: p.barcode, qty: quantities[i] }));
  const rows = products.map((p, i) => ({ itemCode: p.code, barcode: p.barcode, description: p.name,
    sourcePage: 1, lineNumber: 11 + i, quantity: items[i].qty, unitPriceExVat: 10, confidence: .95 }));
  // The count is always 18. In the bad read, the scanner returns 20 for both the sum and the total.
  if (misread) rows[1].quantity = 8;
  const paper = {
    ok: true, serviceVersion: 8, reads: [{ model: 'base' }, { model: 'base' }, { model: 'strong' }],
    verification: { version: 1, status: 'verified', primaryReads: 2, escalationAttempted: true, readCount: 3, issues: [], ...verification },
    scan: { warnings: [], documents: [{ noteIndex: 0, docType: 'invoice', headerText: 'תעודת משלוח',
      docNumber: '77001234', docDate: '09/09/2026', totalUnits: misread ? 20 : 18, printedLines: 3,
      pageCount: 1, netToChargeExVat: 180, confidence: .95, rows, warnings: [] }] }
  };
  const r = runtime({ data: { products, promos: [], items, paper } });
  await r.scan();
  assert.equal(r.requests.length, 1);
  return r;
}

// Populate only the inputs the worker can actually see. Do not create missing fields.
function inputs(r) {
  const html = r.run('bermanOcrReviewHtml()');
  return Array.from(html.matchAll(/<input[^>]*data-ocr-doc="(\d+)"[^>]*data-ocr-key="([^"]+)"[^>]*>/g),
    ([tag, ocrDoc, ocrKey]) => ({ dataset: { ocrDoc, ocrKey }, value: tag.match(/\bvalue="([^"]*)"/)?.[1] ?? '' }));
}
function confirm(r, edits, expand = false) {
  const controls = inputs(r);
  for (const [key, value] of Object.entries(edits)) {
    const input = controls.find(c => c.dataset.ocrKey === key);
    assert.ok(input, 'missing review input ' + key);
    input.value = String(value);
  }
  r.context.document.querySelectorAll = selector => selector === '[data-ocr-doc]' ? controls : [];
  return r.run(expand ? "bermanConfirmOcr(0, { dataset: { role: 'berman-ocr-expand' } })" : 'bermanConfirmOcr(0)');
}
function assertGated(r) {
  assert.equal(r.run('bermanOcrPendingDocs().length'), 1);
  assert.equal(r.run('receiptQuantityPaperRows()'), null);
  assert.deepEqual(inputs(r).filter(c => c.dataset.ocrKey === totalKey).map(c => c.value), ['']);
  r.run('finishReceipt()');
  assert.equal(r.run('pendingReceipt'), null);
}

test('a verified total disputed in triggerSummary must be typed once and stays confirmed after reload', async () => {
  const r = await scan({ triggerSummary: summary });
  assertGated(r);
  assert.equal(confirm(r, {}), false, 'a blank total cannot be accepted');
  assert.equal(confirm(r, { [totalKey]: 18 }), true);
  assert.ok(r.run('receiptQuantityPaperRows()'));
  assert.equal(r.run('bermanOcrPendingDocs().length'), 0);
  assert.equal(r.requests.length, 1);

  const next = runtime({ data: r.context.testData, storage: r.storage });
  next.run('restoreReceiptDraft()');
  assert.equal(next.run(doc + '.__bermanOcrVerification.status'), 'user_confirmed');
  assert.equal(next.run('bermanOcrPendingDocs().length'), 0);
  assert.equal(next.requests.length, 0);
});

test('trigger records alone gate a verified read and allow a mismatched row and total to be fixed locally', async () => {
  const r = await scan({ triggers: [disputed, suspect] }, true);
  assertGated(r);
  assert.equal(confirm(r, { [totalKey]: 18 }), false);
  assert.equal(r.run('bermanOcrPendingDocs().length'), 1);
  assert.equal(r.run('receiptQuantityPaperRows()'), null);
  assert.equal(inputs(r).find(c => c.dataset.ocrKey === totalKey)?.value, '18');
  assert.equal(confirm(r, { '1:quantity': 6 }), true);
  assert.equal(r.run('receiptNoteUnits'), 18);
  assert.equal(r.run(doc + '.__bermanOcrOriginalPaper.totalUnits'), 20);
  assert.equal(r.run(doc + '.__bermanOcrOriginalPaper.rows[1].quantity'), 8);
  assert.deepEqual(r.run('structuredClone(receiptList)'), r.context.testData.items);
  r.run('finishReceipt()');
  assert.equal(r.run('pendingReceipt?.status'), 'ok');
  await r.run('confirmReceipt()');
  const saved = r.writes.find(w => w.path?.at(-2) === 'receipts' && w.op === 'set')?.data;
  assert.ok(saved, 'the corrected receipt was saved');
  const paper = saved.paperScan.response.scan.documents[0];
  assert.equal(paper.printedUnits, 18);
  assert.deepEqual(paper.rows.map(row => [row.supplierItemCode, row.quantity]), [['101', 2], ['1231', 6], ['649', 10]]);
  assert.equal(r.requests.length, 1);
});

test('a needs_review row retains its code and quantity beside one empty disputed total', async () => {
  const issue = { ...suspect, field: 'row', reason: 'low_confidence' };
  const r = await scan({ status: 'needs_review', triggerSummary: summary, triggers: [disputed, issue], issues: [issue] }, true);
  assertGated(r);
  assert.ok(inputs(r).some(c => c.dataset.ocrKey === '1:itemCode' && c.value === '1231'));
  assert.equal(confirm(r, { [totalKey]: 18, '1:quantity': 6 }), true);
  assert.equal(r.run('bermanOcrPendingDocs().length'), 0);
  assert.equal(r.run('receiptQuantityPaperRows().find(row => row.productId === "test_1231").paperQty'), 6);
  assert.equal(r.requests.length, 1);
});

test('ordinary scans, prior confirmations and inconsistency without total disagreement do not add a review', async () => {
  for (const verification of [
    { status: 'agreed', escalationAttempted: false, readCount: 2 },
    { status: 'user_confirmed', triggerSummary: summary, triggers: [disputed] },
    { triggerSummary: { 'inconsistent:totalUnits': 1, 'disagreement:quantity': 1, 'disagreement:totalUnits': 0 },
      triggers: [{ ...disputed, reason: 'inconsistent' }, suspect] }
  ]) {
    const r = await scan(verification);
    assert.equal(r.run('bermanOcrPendingDocs().length'), 0);
    assert.equal(r.run('bermanOcrReviewHtml()'), '');
    assert.ok(r.run('receiptQuantityPaperRows()'));
  }
});

test('focus on unresolved rows first and let the worker find a different misread without losing the typed total', async () => {
  const issue = { ...suspect, rowIndex: 0, field: 'row', reason: 'low_confidence' };
  const r = await scan({ status: 'needs_review', triggers: [disputed, issue, suspect], issues: [issue] }, true);
  assert.equal(confirm(r, { [totalKey]: 18 }), false);
  assert.deepEqual(inputs(r).map(c => c.dataset.ocrKey), [totalKey, '0:itemCode', '0:quantity']);
  assert.match(r.run('bermanOcrReviewHtml()'), /הצג את כל השורות/);
  assert.equal(confirm(r, {}, true), false);
  assert.equal(inputs(r).find(c => c.dataset.ocrKey === totalKey).value, '18');
  assert.equal(confirm(r, { '1:quantity': 6 }), true);
  assert.equal(r.run('receiptNoteUnits'), 18);
  assert.equal(r.requests.length, 1);
});

test('confirming only the total retains the catalog selection from an older draft', async () => {
  const r = await scan({ triggerSummary: summary });
  r.run(`aiApplyCatalogPick(${doc}.rows[0], products[0]); saveReceiptDraft()`);
  const restored = runtime({ data: r.context.testData, storage: r.storage });
  restored.run('restoreReceiptDraft()');
  const before = restored.run(`JSON.stringify(${doc}.rows[0])`);
  assert.equal(restored.run('receiptGatePickedRows().length'), 1);
  assert.equal(confirm(restored, { [totalKey]: 18 }), true);
  assert.equal(restored.run(`JSON.stringify(${doc}.rows[0])`), before);
  assert.equal(restored.run('receiptGatePickedRows().length'), 1);
});
