'use strict';
document.querySelectorAll('.copy').forEach(button => {
  button.addEventListener('click', async () => {
    const source=button.closest('.prompt').querySelector('pre');
    try { await navigator.clipboard.writeText(source.textContent); button.textContent='已复制'; }
    catch {
      const range=document.createRange();range.selectNodeContents(source);
      const selection=window.getSelection(); selection.removeAllRanges();selection.addRange(range);
      button.textContent='已选中，可按 Ctrl+C / ⌘C';
    }
  });
});
