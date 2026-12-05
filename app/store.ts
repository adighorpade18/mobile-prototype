// Simple in-memory value shared between screens.
// (Reports are saved on the phone in lib/history.ts.)
let name = '';

// Student's name — sent to the backend so names are spelled correctly.
export function saveName(n: string) { name = n; }
export function loadName(): string { return name; }
