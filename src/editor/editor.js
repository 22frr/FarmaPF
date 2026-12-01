import { normalizeText } from '../shared/normalization.js';
import { createDocument, createAffiliateBlock, createSeparatorBlock, createRecipeLine } from '../shared/document-model.js';

const editor = document.querySelector('#editor');
const saveState = document.querySelector('#save-state');
const storageKey = 'pharmaflowDocument';
let documentState = createDocument();
let affiliates = [];
let saveTimer;
let lastSelection = null;
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[c]));

async function load() {
  const stored = await chrome.storage.local.get({ [storageKey]: null, pharmaflowAffiliates: [] });
  documentState = stored[storageKey] || createDocument();
  affiliates = stored.pharmaflowAffiliates || [];
  (documentState.assignments || []).filter((assignment) => !documentState.blocks.some((block) => block.assignmentIds?.includes(assignment.id))).forEach(materializeAssignment);
  render(); updateCount();
}
function scheduleSave() { saveState.textContent = 'Guardando…'; clearTimeout(saveTimer); saveTimer = setTimeout(save, 450); }
async function save() { documentState.updatedAt = new Date().toISOString(); await chrome.storage.local.set({ [storageKey]: documentState }); saveState.textContent = 'Guardado local'; }
function lineText(line) { const quantity = Number(line.quantity) || 1; const medication = String(line.medication || '').replace(new RegExp(`^${quantity}\\s+`), '').trim(); return `${quantity} ${medication}`.trim(); }
function render() {
  editor.innerHTML = '';
  documentState.blocks.forEach((block) => {
    if (block.type === 'separator') { const hr = document.createElement('div'); hr.className = 'doc-separator'; hr.dataset.blockId = block.id; editor.append(hr); return; }
    if (block.type === 'freeText') { const node = document.createElement('div'); node.dataset.blockId = block.id; node.innerHTML = block.html || ''; editor.append(node); return; }
    const node = document.createElement('div'); node.className = 'recipe-block'; node.dataset.blockId = block.id; node.dataset.ayer = String(Boolean(block.ayer));
    node.innerHTML = `<div class="affiliate-name" contenteditable="true">${escapeHtml(block.name)}</div>`;
    (block.recipes || []).forEach((recipe, index) => { if (index > 0) node.insertAdjacentHTML('beforeend', '<div class="doc-separator"></div>'); recipe.lines.forEach((line) => node.insertAdjacentHTML('beforeend', `<div class="recipe-line" contenteditable="true" data-line-id="${line.id}">${escapeHtml(lineText(line))}</div>`)); });
    editor.append(node);
  });
}
function parseLine(text, id) { const match = String(text || '').trim().match(/^(\d+)\s+(.+)$/); return { id: id || crypto.randomUUID(), quantity: match ? Number(match[1]) : 1, medication: match ? match[2].trim() : String(text || '').trim() }; }
function updateFromEditor() {
  documentState.blocks = [...editor.children].map((node) => {
    const element = node;
    if (element.classList.contains('doc-separator')) return { id: element.dataset.blockId || crypto.randomUUID(), type: 'separator' };
    const block = documentState.blocks.find((item) => item.id === element.dataset.blockId);
    if (!block || block.type !== 'affiliate') return { id: element.dataset.blockId || crypto.randomUUID(), type: 'freeText', html: element.innerHTML };
    block.name = element.querySelector('.affiliate-name')?.textContent?.trim() || block.name;
    const recipes = [{ id: block.recipes?.[0]?.id || crypto.randomUUID(), lines: [] }];
    [...element.children].slice(1).forEach((child) => { if (child.classList.contains('doc-separator')) { if (recipes.at(-1).lines.length) recipes.push({ id: crypto.randomUUID(), lines: [] }); } else if (child.classList.contains('recipe-line')) recipes.at(-1).lines.push(parseLine(child.textContent, child.dataset.lineId)); });
    block.recipes = recipes.filter((recipe) => recipe.lines.length); return block;
  });
  scheduleSave(); updateCount();
}
function normalizeManualSeparators() { [...editor.children].forEach((child) => { if (child.classList.contains('recipe-block') || child.classList.contains('doc-separator')) return; if (/^-{5,}$/.test(child.textContent?.trim() || '')) { const hr = document.createElement('div'); hr.className = 'doc-separator'; hr.dataset.blockId = crypto.randomUUID(); child.replaceWith(hr); } }); }
function updateCount() { document.querySelector('#block-count').textContent = `${documentState.blocks.length} bloques`; }
function rememberSelection() { const selection = window.getSelection(); if (selection?.rangeCount) lastSelection = selection.getRangeAt(0).cloneRange(); }
function restoreSelection() { if (!lastSelection) return; const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(lastSelection); }
function exec(command, value = null) { editor.focus(); restoreSelection(); document.execCommand(command, false, value); updateFromEditor(); }
function appendAffiliateEntry(name, medication, quantity, ayer, assignmentId) {
  const key = normalizeText(name);
  let block = documentState.blocks.find((item) => item.type === 'affiliate' && normalizeText(item.name) === key && Boolean(item.ayer) === Boolean(ayer));
  if (!block) { block = createAffiliateBlock(name, ayer); block.recipes[0].lines = []; documentState.blocks.push(block); }
  if ((block.recipes.at(-1)?.lines.length || 0) >= 2) block.recipes.push({ id: crypto.randomUUID(), lines: [] });
  block.recipes.at(-1).lines.push(createRecipeLine(medication, quantity));
  if (assignmentId) block.assignmentIds = [...new Set([...(block.assignmentIds || []), assignmentId])];
}
function materializeAssignment(assignment) { appendAffiliateEntry(assignment.affiliateName || 'NOMBRE APELLIDO', assignment.medication, assignment.quantity, Boolean(assignment.ayer), assignment.id); }

document.querySelectorAll('[data-command]').forEach((button) => button.addEventListener('click', () => exec(button.dataset.command)));
document.querySelector('#font-name').addEventListener('change', (event) => exec('fontName', event.target.value));
document.querySelector('#font-size').addEventListener('change', (event) => exec('fontSize', event.target.value));
document.querySelector('#text-color').addEventListener('input', (event) => exec('foreColor', event.target.value));
document.querySelector('#highlight-color').addEventListener('input', (event) => exec('hiliteColor', event.target.value));
editor.addEventListener('input', () => { normalizeManualSeparators(); updateFromEditor(); }); editor.addEventListener('mouseup', rememberSelection); editor.addEventListener('keyup', rememberSelection);
document.querySelector('#insert-name').addEventListener('click', () => exec('insertText', 'NOMBRE APELLIDO'));
document.querySelector('#insert-medication').addEventListener('click', () => exec('insertText', '1 MEDICAMENTO'));
document.querySelector('#add-separator').addEventListener('click', () => { documentState.blocks.push(createSeparatorBlock()); render(); scheduleSave(); updateCount(); });
document.querySelector('#print-document').addEventListener('click', () => window.print());
document.querySelector('#clear-document').addEventListener('click', async () => { if (!confirm('¿Eliminar definitivamente el documento, sus asignaciones y el listado actual? El padrón importado se conservará.')) return; documentState = createDocument(); await chrome.storage.local.set({ [storageKey]: documentState, pharmaflowAssignments: [] }); render(); updateCount(); saveState.textContent = 'Documento limpio'; });

const rosterFile = document.querySelector('#roster-file'); document.querySelector('#import-roster').addEventListener('click', () => rosterFile.click());
rosterFile.addEventListener('change', async () => { const file = rosterFile.files?.[0]; if (!file) return; try { const rows = await readRoster(file); const unique = new Map(); rows.forEach((row) => { const surname = String(row.surname || '').trim(); const name = String(row.name || '').trim(); if (surname || name) unique.set(normalizeText(`${surname} ${name}`), { surname, name }); }); affiliates = [...unique.values()]; await chrome.storage.local.set({ pharmaflowAffiliates: affiliates }); document.querySelector('#roster-state').textContent = `Padrón actualizado: ${affiliates.length} nombres`; } catch { document.querySelector('#roster-state').textContent = 'No se pudo leer el Excel.'; } rosterFile.value = ''; });
async function readRoster(file) { const data = new Uint8Array(await file.arrayBuffer()); if (file.name.toLowerCase().endsWith('.csv')) return String.fromCharCode(...data).split(/\r?\n/).map((line) => { const [surname = '', name = ''] = line.split(/[;,]/); return { surname, name }; }); const workbook = window.XLSX.read(data, { type: 'array' }); const rows = window.XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { header: 1, defval: '' }); const headers = (rows[0] || []).map((cell) => normalizeText(cell)); const surnameIndex = headers.findIndex((header) => header.includes('apellido')); const nameIndex = headers.findIndex((header) => header === 'nombre' || header.includes('nombre y')); return rows.slice(1).map((row) => ({ surname: row[surnameIndex >= 0 ? surnameIndex : 0], name: row[nameIndex >= 0 ? nameIndex : 1] })); }

const affiliateDialog = document.querySelector('#affiliate-dialog'); const nameInput = document.querySelector('#affiliate-name');
document.querySelector('#add-affiliate').addEventListener('click', () => { nameInput.value = ''; document.querySelector('#affiliate-medication').value = ''; document.querySelector('#affiliate-quantity').value = '1'; document.querySelector('#affiliate-ayer').checked = false; document.querySelector('#affiliate-results').innerHTML = ''; affiliateDialog.showModal(); nameInput.focus(); });
nameInput.addEventListener('input', () => { const found = affiliates.filter((person) => normalizeText(`${person.surname} ${person.name}`).includes(normalizeText(nameInput.value))).slice(0, 8); document.querySelector('#affiliate-results').innerHTML = found.map((person) => `<button type="button" data-name="${escapeHtml(`${person.surname} ${person.name}`)}">${escapeHtml(person.surname)} ${escapeHtml(person.name)}</button>`).join(''); document.querySelectorAll('#affiliate-results button').forEach((button) => button.addEventListener('click', () => { nameInput.value = button.dataset.name; document.querySelector('#affiliate-results').innerHTML = ''; })); });
document.querySelector('#affiliate-form').addEventListener('submit', (event) => { event.preventDefault(); const name = nameInput.value.trim(); const medication = document.querySelector('#affiliate-medication').value.trim(); const quantity = Number(document.querySelector('#affiliate-quantity').value); if (!name || !medication || quantity < 1) return; appendAffiliateEntry(name, medication, quantity, document.querySelector('#affiliate-ayer').checked); render(); updateCount(); scheduleSave(); affiliateDialog.close(); });

document.querySelector('#generate-list').addEventListener('click', () => { const grouped = new Map(); let total = 0; let ayerTotal = 0; documentState.blocks.filter((block) => block.type === 'affiliate').forEach((block) => { const recipes = block.recipes?.length || 0; if (!recipes) return; const key = normalizeText(block.name); const row = grouped.get(key) || { name: block.name, total: 0, ayer: 0 }; row.total += recipes; if (block.ayer) { row.ayer += recipes; ayerTotal += recipes; } total += recipes; grouped.set(key, row); }); let text = [...grouped.values()].map((row) => `${row.name} - ${row.total}${row.ayer ? ` (${row.ayer} AYER)` : ''}`).join('\n'); text += `\n\nTotal de recetas: ${total}`; if (ayerTotal) text += `\nTotal sin las de AYER: ${total - ayerTotal}`; document.querySelector('#recipe-list').textContent = text; document.querySelector('#list-dialog').showModal(); });
document.querySelector('#close-list').addEventListener('click', () => document.querySelector('#list-dialog').close()); document.querySelector('#print-list').addEventListener('click', () => window.print());
chrome.runtime.onMessage.addListener((message) => { if (message?.type !== 'PHARMAFLOW_ASSIGNMENT_READY') return; if (!(documentState.assignments || []).some((assignment) => assignment.id === message.assignment.id)) documentState.assignments = [...(documentState.assignments || []), message.assignment]; materializeAssignment(message.assignment); render(); updateCount(); scheduleSave(); });
load();
