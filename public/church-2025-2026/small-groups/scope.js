const scopeSelect = document.getElementById('group');
const currentOption = scopeSelect.querySelector('option[selected]');

// Browsers can restore the last value of a select when navigating back.
window.addEventListener('pageshow', () => {
  scopeSelect.value = currentOption.value;
});
scopeSelect.addEventListener('change', () => {
  window.location.assign(scopeSelect.value);
});
