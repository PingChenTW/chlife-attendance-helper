const scopeSelect = document.getElementById('group');
const currentOption = scopeSelect.querySelector('option[selected]');

// Browsers can restore the last value of a select when navigating back.
window.addEventListener('pageshow', () => {
  scopeSelect.value = currentOption.value;
});
scopeSelect.addEventListener('change', () => {
  window.location.assign(scopeSelect.value);
});

const metricSelect = document.getElementById('comparison-metric');
if (metricSelect) {
  const panels = document.querySelectorAll('#all-groups .metric-panel');
  const showMetric = () => {
    for (const panel of panels) panel.hidden = panel.id !== metricSelect.value;
  };
  showMetric();
  metricSelect.parentElement.hidden = false;
  metricSelect.addEventListener('change', showMetric);
  window.addEventListener('pageshow', showMetric);
}
