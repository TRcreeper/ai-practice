'use strict';

const entry = document.getElementById('class-works');
if (location.protocol === 'file:') entry.href = 'https://trcreeper.github.io/ai-practice/works/';
const invite = new URLSearchParams(location.hash.slice(1)).get('join')?.trim().toUpperCase();
if (invite && /^[0-9A-F]{4}(?:-[0-9A-F]{4}){2}$/.test(invite)) {
  entry.hash = new URLSearchParams({ join: invite }).toString();
  try {
    sessionStorage.setItem('ai-practice:works:class', invite);
    history.replaceState(null, '', location.pathname + location.search);
  } catch { /* The link still carries the invite if browser storage is unavailable. */ }
}
