const meetingLabels = ['主日', '小排', '禱告'];
const signed = n => n < 0 ? '−' + Math.abs(n) : '+' + n;

export function describeChange(differences, percent) {
  const total = differences.reduce((sum, n) => sum + n, 0);
  const rate = percent === null ? '2025 無紀錄' : (percent === 0 ? '0' : signed(percent)) + '%';
  return {
    total,
    summary: (total === 0 ? '合計持平' : '合計 ' + signed(total) + ' 次') + '（' + rate + '）',
    meetings: differences.map((n, i) => meetingLabels[i] + (n === 0 ? '持平' : ' ' + signed(n)))
  };
}
