const markerClass = 'pharmaflow-p';
let assignments = [];

function normalize(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[c])); }
function textOf(element) { return (element?.textContent || '').replace(/\s+/g, ' ').trim(); }
function productCell(row) { return row.querySelector('td:first-child, .producto, [class*="name"], [class*="product"]') || row.firstElementChild; }
function cellText(cell) { const clone = cell?.cloneNode(true); clone?.querySelectorAll(`.${markerClass}`).forEach((marker) => marker.remove()); return textOf(clone); }
function candidateRows() {
  const tableRows = [...document.querySelectorAll('tr')].filter((row) => row.querySelector('input') && row.querySelectorAll('td').length >= 2 && productCell(row));
  if (tableRows.length) return tableRows;
  return [...document.querySelectorAll('.row, .producto, [class*="product"]')].filter((row) => row.querySelector('input') && productCell(row));
}
function branchName(row) { const container = row.closest('section, .branch, [class*="sucursal"], table')?.parentElement || row.parentElement; return textOf(container?.querySelector('h1,h2,h3,[class*="title"]')) || ''; }
function rowInfo(row) { const medication = cellText(productCell(row)); const branch = branchName(row); const productKey = normalize(`${branch}|${medication}`); const quantityInput = row.querySelector('input[type="number"], input'); const available = Math.max(0, Number(quantityInput?.value || 0) || 0); return { medication, branch, productKey, available }; }
function assignedFor(productKey) { return assignments.filter((assignment) => assignment.productKey === productKey).reduce((sum, assignment) => sum + Number(assignment.quantity || 0), 0); }
function addMarkers() {
  candidateRows().forEach((row) => {
    if (row.querySelector(`.${markerClass}`)) { updateMarker(row); return; }
    const cell = productCell(row); if (!cell) return;
    const marker = document.createElement('button'); marker.type = 'button'; marker.className = markerClass; marker.textContent = 'P'; marker.title = 'Asignar unidades PAMI'; marker.addEventListener('click', (event) => { event.preventDefault(); event.stopPropagation(); openMenu(marker, row); }); cell.append(marker); row.querySelectorAll('input').forEach((input) => input.addEventListener('input', () => updateMarker(row))); updateMarker(row);
  });
}
function updateMarker(row) {
  const marker = row.querySelector(`.${markerClass}`); if (!marker) return;
  const info = rowInfo(row); const assigned = assignedFor(info.productKey); row.classList.remove('pharmaflow-assigned', 'pharmaflow-partial', 'pharmaflow-conflict');
  if (!assigned) { marker.textContent = 'P'; marker.classList.remove('is-partial', 'is-complete', 'is-conflict'); return; }
  if (info.available && assigned > info.available) { marker.textContent = `P ${assigned}/${info.available}`; marker.classList.add('is-conflict'); row.classList.add('pharmaflow-conflict'); return; }
  marker.textContent = `P ${assigned}/${info.available || '?'}`; marker.classList.toggle('is-partial', assigned < info.available); marker.classList.toggle('is-complete', assigned === info.available); marker.classList.remove('is-conflict'); row.classList.add(assigned === info.available ? 'pharmaflow-assigned' : 'pharmaflow-partial');
}
function openMenu(anchor, row) {
  document.querySelector('.pharmaflow-menu')?.remove(); const info = rowInfo(row); const menu = document.createElement('div'); menu.className = 'pharmaflow-menu';
  menu.innerHTML = `<h4>Asignar PAMI</h4><div class="pf-note">${escapeHtml(info.medication)}</div><input class="pf-search" placeholder="Buscar afiliado"><div class="pf-results"></div><div class="pf-row"><input class="pf-quantity" type="number" min="1" max="${info.available || 1}" value="1"><button class="pf-confirm">Confirmar</button></div><div class="pf-note">Disponibles: ${info.available || 'No leído'}</div><div class="pf-existing"></div>`;
  menu.anchor = anchor; document.body.append(menu); const rect = anchor.getBoundingClientRect(); menu.style.left = `${Math.min(rect.left, window.innerWidth - 265)}px`; menu.style.top = `${Math.min(rect.bottom + 5, window.innerHeight - 280)}px`;
  const search = menu.querySelector('.pf-search'); search.focus(); search.addEventListener('input', () => searchAffiliates(menu, search.value)); menu.querySelector('.pf-confirm').addEventListener('click', () => confirmAssignment(menu, info));
  const current = assignments.filter((assignment) => assignment.productKey === info.productKey); menu.querySelector('.pf-existing').textContent = current.length ? `Asignado: ${current.map((item) => `${item.affiliateName} (${item.quantity})`).join(', ')}` : 'Sin asignaciones todavía';
  document.addEventListener('click', function close(event) { if (!menu.contains(event.target) && event.target !== anchor) { menu.remove(); document.removeEventListener('click', close); } });
}
async function searchAffiliates(menu, query) { const stored = await chrome.storage.local.get({ pharmaflowAffiliates: [] }); const found = stored.pharmaflowAffiliates.filter((person) => normalize(`${person.surname} ${person.name}`).includes(normalize(query))).slice(0, 6); menu.querySelector('.pf-results').innerHTML = found.map((person) => `<button type="button" data-name="${escapeHtml(`${person.surname} ${person.name}`)}">${escapeHtml(person.surname)} ${escapeHtml(person.name)}</button>`).join(''); menu.querySelectorAll('.pf-results button').forEach((button) => button.addEventListener('click', () => { menu.querySelector('.pf-search').value = button.dataset.name; menu.querySelector('.pf-results').innerHTML = ''; })); }
function confirmAssignment(menu, info) { const affiliateName = menu.querySelector('.pf-search').value.trim(); const quantity = Number(menu.querySelector('.pf-quantity').value); const alreadyAssigned = assignedFor(info.productKey); if (!affiliateName || quantity < 1 || (info.available && alreadyAssigned + quantity > info.available)) { menu.querySelector('.pf-note').textContent = 'La cantidad supera las unidades disponibles o falta el afiliado.'; return; } const confirmButton = menu.querySelector('.pf-confirm'); confirmButton.disabled = true; const assignment = { id: crypto.randomUUID(), affiliateName, medication: info.medication, quantity, available: info.available, productKey: info.productKey, branch: info.branch, source: 'kellerhoff', createdAt: new Date().toISOString() }; assignments.push(assignment); chrome.runtime.sendMessage({ type: 'PHARMAFLOW_APPEND_ASSIGNMENT', assignment }); updateMarker(menu.anchor); menu.remove(); addMarkers(); }
async function loadAssignments() { const stored = await chrome.storage.local.get({ pharmaflowDocument: null }); assignments = stored.pharmaflowDocument?.assignments || []; addMarkers(); }
chrome.storage.onChanged.addListener((changes, area) => { if (area !== 'local' || !changes.pharmaflowDocument) return; assignments = changes.pharmaflowDocument.newValue?.assignments || []; addMarkers(); });
const observer = new MutationObserver(() => requestAnimationFrame(addMarkers)); observer.observe(document.body, { childList: true, subtree: true });
loadAssignments();
