const meetingLabels = ['主日', '小排', '禱告'];
const signed = n => n > 0 ? '+' + n : String(n).replace('-', '−');

function attendanceLine(label, count, delta, percent) {
  const rate = percent === null ? '2025 無紀錄' : signed(percent) + '%';
  return label + ' ' + count + ' 次（' + signed(delta) + ' 次，' + rate + '）';
}

export function describeChange(differences, percent, meetingStats) {
  const net = differences.reduce((sum, n) => sum + n, 0);
  const total = meetingStats.reduce((sum, [current]) => sum + current, 0);
  return {
    net,
    summary: attendanceLine('合計', total, net, percent),
    meetings: meetingStats.map(([current, rate], i) => attendanceLine(meetingLabels[i], current, differences[i], rate))
  };
}
