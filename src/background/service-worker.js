const EDITOR_URL = chrome.runtime.getURL('src/editor/editor.html');
let editorTabId = null;
chrome.action.onClicked.addListener(async () => {
  const tabs = await chrome.tabs.query({ url: EDITOR_URL }); const existing = tabs[0];
  if (existing?.id) { editorTabId = existing.id; await chrome.tabs.update(existing.id, { active: true }); return; }
  editorTabId = (await chrome.tabs.create({ url: EDITOR_URL })).id ?? null;
});
chrome.tabs.onRemoved.addListener((tabId) => { if (tabId === editorTabId) editorTabId = null; });
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'PHARMAFLOW_APPEND_ASSIGNMENT') { appendAssignment(message.assignment).then(() => sendResponse({ ok: true })).catch((error) => sendResponse({ ok: false, error: String(error) })); return true; }
  if (message?.type === 'PHARMAFLOW_REMOVE_ASSIGNMENT') { removeAssignment(message.assignmentId).then(() => sendResponse({ ok: true })).catch((error) => sendResponse({ ok: false, error: String(error) })); return true; }
  return false;
});
async function appendAssignment(assignment) {
  const current = await chrome.storage.local.get({ pharmaflowDocument: null });
  const document = current.pharmaflowDocument || { version: 1, blocks: [], assignments: [] };
  if (!(document.assignments || []).some((item) => item.id === assignment.id)) document.assignments = [...(document.assignments || []), assignment];
  await chrome.storage.local.set({ pharmaflowDocument: document });
  const tabs = await chrome.tabs.query({ url: EDITOR_URL }); editorTabId = tabs[0]?.id ?? editorTabId;
  if (!editorTabId) editorTabId = (await chrome.tabs.create({ url: EDITOR_URL })).id ?? null;
  if (editorTabId) { await chrome.tabs.update(editorTabId, { active: true }); await chrome.tabs.sendMessage(editorTabId, { type: 'PHARMAFLOW_ASSIGNMENT_READY', assignment }).catch(() => undefined); }
}
async function removeAssignment(assignmentId) {
  const current = await chrome.storage.local.get({ pharmaflowDocument: null });
  const document = current.pharmaflowDocument || { version: 1, blocks: [], assignments: [] };
  document.assignments = (document.assignments || []).filter((item) => item.id !== assignmentId);
  await chrome.storage.local.set({ pharmaflowDocument: document });
  const tabs = await chrome.tabs.query({ url: EDITOR_URL });
  if (tabs[0]?.id) await chrome.tabs.sendMessage(tabs[0].id, { type: 'PHARMAFLOW_ASSIGNMENT_REMOVED', assignmentId }).catch(() => undefined);
}
