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

const visitToggle = document.getElementById('visit-toggle');
if (visitToggle) {
  const status = document.getElementById('visit-status');
  const views = document.querySelectorAll('#visit-results [data-visit]');
  let outgoing = true;
  function showVisits() {
    const current = outgoing ? '出訪' : '受訪';
    for (const view of views) view.hidden = view.dataset.visit !== current;
    status.textContent = '目前顯示：' + current;
    visitToggle.textContent = outgoing ? '切換為受訪' : '切換為出訪';
  }
  visitToggle.addEventListener('click', () => {
    outgoing = !outgoing;
    showVisits();
  });
  showVisits();
  visitToggle.parentElement.hidden = false;
}
