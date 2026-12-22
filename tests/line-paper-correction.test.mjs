// Synthetic delivery. The OCR read 8 and 33, while the paper says 6 and 31.
import test from 'node:test';
import assert from 'node:assert/strict';
import { app, delivery, plain, readPapers, receive, state, until } from './one-button-helpers.mjs';

function misreadPaper() {
  const p = delivery('244111111', { totalUnits: 33 });
  p.scan.documents[0].rows[3].quantity = 8;
  return p;
}

const click = (r, dataset) => r.run(`receiptLineCheckClick({ target: { closest: () => ({ dataset: ${JSON.stringify(dataset)} }) } })`);
const mark = (r, li, action) => click(r, { lineMark: '0:' + li + ':' + action });
function count(r, li, qty) {
  mark(r, li, 'qty');
  r.run(`receiptLineCheckInput({ target: { dataset: { lineGot: '0:${li}' }, value: '${qty}' } })`);
}
const correct = (r, qty, total, di = 0, li = 3) =>
  r.run(`receiptLineCorrectPaper(${di}, ${li}, ${JSON.stringify(qty)}, ${JSON.stringify(total)})`);
const counts = r => plain(r.run('receiptQuantityReview.docs.map(d => d.lines.map(l => receiptLineGot(l)))'));
const card = r => r.run('receiptLineRowHtml(0, 3, receiptQuantityReview.docs[0].lines[3])');
const start = r => r.run("currentView = 'receiving'; mainMode = 'receiving'; startReceiptLineCheck()");

async function open() {
  const r = app(misreadPaper());
  await receive(r, 1, 0, { count: false });
  start(r);
  return r;
}

test('paper correction is available only for a discrepancy, including a missing product', async () => {
  const r = await open();
  const action = /טעות בקריאת התעודה/;
  assert.doesNotMatch(card(r), action);
  mark(r, 3, 'ok');
  assert.doesNotMatch(card(r), action);
  click(r, { lineOpen: '0:3' });
  count(r, 3, 6);
  assert.match(card(r), action);
  count(r, 3, 9);
  assert.match(card(r), action);
  mark(r, 3, 'none');
  click(r, { lineOpen: '0:3' });
  assert.match(card(r), action);
  assert.equal(correct(r, '6', '31'), true);
  assert.equal(counts(r)[0][3], 0, 'correcting the paper must not manufacture a delivery');
});

test('invalid or unbalanced corrections leave the original scan, anchors and count intact', async () => {
  const r = await open();
  count(r, 3, 6);
  const snapshot = () => r.run('JSON.stringify([aiScanResponse, aiScanDocuments, receiptNotes, receiptQuantityReview, receiptList])');
  const before = snapshot();
  for (const [qty, total] of [['6', ''], ['', '31'], ['0', '25'], ['6.5', '31'], ['6x', '31'], ['6', '33'], ['6', '30']]) {
    assert.equal(correct(r, qty, total), false, JSON.stringify([qty, total]));
    assert.equal(snapshot(), before);
  }
  assert.equal(r.requests.length, 1);
});

test('a previously confirmed draft can correct the paper without losing progress, on reload or final save', async () => {
  const r = app(misreadPaper());
  await receive(r, 1, 0, { count: false });
  // A v199 draft could already have approved the OCR rows without typing the total.
  r.run(`{
    const doc = aiScanResponse.scan.documents[0];
    doc.__bermanOcrOriginalPaper = structuredClone(doc.__pricePaper);
    doc.__bermanOcrCorrections = [{ field: 'quantity', rowIndex: 3, before: 8, after: 8 }];
    doc.__bermanOcrVerification = { ...doc.__bermanOcrVerification, status: 'user_confirmed',
      triggerSummary: { 'disagreement:totalUnits': 1 } };
  }`);
  start(r);
  mark(r, 0, 'ok');
  mark(r, 1, 'none');
  count(r, 2, 3);
  count(r, 3, 6);
  const before = [[12, 0, 3, 6, null]];
  assert.deepEqual(counts(r), before);
  const resumed = app(misreadPaper(), { storage: new Map(r.storage) });
  start(resumed);
  assert.equal(correct(resumed, '6', '31'), true);
  assert.equal(resumed.requests.length, 0);
  assert.deepEqual(counts(resumed), before);
  assert.doesNotMatch(card(resumed), /טעות בקריאת התעודה/);
  const after = app(misreadPaper(), { storage: new Map(resumed.storage) });
  start(after);
  const pending = plain(after.run('localReceivingPaperExtras(todayStr()).extras'));
  const local = pending.find(e => e.collection === 'papers').data;
  const scan = pending.find(e => e.collection === 'paperScans').data;
  assert.deepEqual([local.anchors.units, local.rows[3].qty, scan.doc.totalUnits, scan.doc.rows[3].quantity], [31, 6, 31, 6]);
  assert.equal(scan.doc.__bermanOcrOriginalPaper.rows[3].quantity, 8);
  assert.deepEqual(counts(after), before);
  assert.equal(state(after).basisOk, true);
  assert.equal(state(after).notes[0].units, 31);
  assert.equal(state(after).docs[0].units, 31);
  assert.equal(after.run('bermanOcrPendingDocs().length'), 0);
  assert.equal(after.run('finishReceiptLineCheck()'), false, 'the unchecked fifth row must stay open');
  mark(after, 4, 'ok');
  assert.equal(after.run('finishReceiptLineCheck()'), true);
  assert.equal(after.run('currentView'), 'reconcile', 'the other two genuine shortages remain');
  after.run('aiApplyInvoiceResult()');
  await after.run('confirmReceipt()');
  await until(() => after.run('receipts.length === 1'));
  const saved = plain(after.run('receipts[0]'));
  assert.deepEqual(saved.quantityCheck.papers[0].lines.map(l => [l.paperQty, l.got]),
    [[12, 12], [6, 0], [4, 3], [6, 6], [3, 3]]);
  assert.deepEqual(saved.quantityCheck.differences.map(l => l.productId), ['code_1231', 'code_238']);
  const doc = saved.paperScan.response.scan.documents[0];
  assert.equal(doc.docNumber, '244111111');
  assert.deepEqual([doc.totalUnits, doc.printedUnits, doc.rows[3].quantity, doc.__pricePaper.rows[3].quantity], [31, 31, 6, 6]);
  assert.deepEqual([doc.__bermanOcrOriginalPaper.totalUnits, doc.__bermanOcrOriginalPaper.rows[3].quantity], [33, 8]);
  assert.equal(after.requests.length, 0);
});

test('a remaining shortage is measured against the corrected paper quantity', async () => {
  const r = await open();
  count(r, 3, 5);
  assert.equal(correct(r, '6', '31'), true);
  assert.equal(counts(r)[0][3], 5);
  const row = r.run("receiptQuantityReview.rows.find(l => l.productId === 'code_2381')");
  assert.deepEqual([row.paperQty, row.kind, row.difference], [6, 'shortage', '1']);
});

test('correcting a count does not rewrite a paper already stored independently', async () => {
  const r = await open();
  count(r, 3, 6);
  r.run('papers = [structuredClone(Object.values(paperLocalResults())[0].paper)]');
  const before = r.run('JSON.stringify([papers, paperLocalResults()])');
  assert.equal(correct(r, '6', '31'), true);
  assert.equal(r.run('JSON.stringify([papers, paperLocalResults()])'), before);
  assert.equal(r.run('localReceivingPaperExtras(todayStr()).extras.every(x => x.guardOnly)'), true);
});

test('a hidden deposit row does not shift the correction onto the wrong product', async () => {
  const p = misreadPaper();
  const doc = p.scan.documents[0];
  doc.rows.splice(2, 0, { ...doc.rows[0], description: 'פיקדון', quantity: 9 });
  doc.rows.forEach((row, i) => { row.lineNumber = 10 + i; });
  doc.printedLines = doc.rows.length;
  const r = app(p);
  await receive(r, 1, 0, { count: false });
  start(r);
  assert.equal(r.run('receiptQuantityReview.docs[0].lines[3].line'), 14);
  count(r, 3, 6);
  assert.equal(correct(r, '6', '31'), true);
  assert.deepEqual(plain(r.run('aiScanResponse.scan.documents[0].rows.map(l => l.quantity)')), [12, 6, 9, 4, 6, 3]);
  assert.equal(state(r).notes[0].lines, 6);
  for (const li of [0, 1, 2, 4]) mark(r, li, 'ok');
  assert.equal(r.run('finishReceiptLineCheck()'), true);
  assert.deepEqual(plain(r.run('receiptQuantityCheckAudit().differences')), []);
});

test('a repeated product uses only the selected document’s total and keeps the combined count', async () => {
  const r = app(delivery('244222222'));
  await receive(r, 1, 0, { count: false });
  r.serve(misreadPaper());
  await readPapers(r, 1, 1);
  start(r);
  count(r, 3, 11);
  assert.equal(correct(r, '6', '61', 1), false, 'the sum across both papers is not a valid paper total');
  assert.equal(correct(r, '6', '31', 1), true);
  assert.deepEqual(state(r).notes.map(n => n.units), [30, 31]);
  assert.deepEqual(plain(r.run('aiScanResponse.scan.documents.map(d => d.rows[3].quantity)')), [5, 6]);
  assert.equal(r.run('receiptLineGroupGot(receiptLineGroupOf(receiptQuantityReview, 0, 3))'), 11);
  assert.equal(r.run('receiptLineGroupShown(receiptLineGroupOf(receiptQuantityReview, 0, 3))'), 'ok');
  assert.equal(r.requests.length, 2);
});
