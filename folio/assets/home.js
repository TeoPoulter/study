const resources = [...document.querySelectorAll('.resource-card'), document.querySelector('.desk-strip')];
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
  if (!/^[1-9]$/.test(event.key)) return;
  const resource = resources[Number(event.key) - 1];
  if (!resource) return;
  event.preventDefault();
  resource.click();
});
