export function createDocument() { return { version: 1, blocks: [], assignments: [], updatedAt: new Date().toISOString() }; }
export function createAffiliateBlock(name, ayer = false) { return { id: crypto.randomUUID(), type: 'affiliate', name, ayer, recipes: [{ id: crypto.randomUUID(), lines: [], separatorAfter: false }] }; }
export function createFreeTextBlock(html = '') { return { id: crypto.randomUUID(), type: 'freeText', html }; }
export function createSeparatorBlock() { return { id: crypto.randomUUID(), type: 'separator' }; }
export function createRecipeLine(medication, quantity = 1, assignmentId = null) { return { id: crypto.randomUUID(), medication, quantity: Number(quantity) || 1, ...(assignmentId ? { assignmentId } : {}) }; }
