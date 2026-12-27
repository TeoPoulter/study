const notice = document.getElementById('copy-status');
document.querySelectorAll('[data-copy]').forEach(button => {
  button.addEventListener('click', async () => {
    try {
      const file = await fetch(button.dataset.copy);
      if (!file.ok) throw new Error('File unavailable');
      const code = await file.text();
      if (code.trimStart().startsWith('<')) throw new Error('Unexpected file contents');
      await navigator.clipboard.writeText(code);
      notice.textContent = 'Copied. Paste into the matching file in Apps Script.';
    } catch {
      notice.textContent = 'Please use the download link beside the button and open the file as plain text.';
    }
  });
});
