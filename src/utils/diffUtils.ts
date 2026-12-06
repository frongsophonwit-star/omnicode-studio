export interface DiffLine {
  type: 'unchanged' | 'removed' | 'added';
  text: string;
  oldLineNo?: number;
  newLineNo?: number;
}

export function computeLineDiff(beforeText: string, afterText: string): DiffLine[] {
  const a = beforeText.split('\n');
  const b = afterText.split('\n');
  const m = a.length;
  const n = b.length;

  // Guard against extremely huge selections
  if (m * n > 250000) {
    return [
      ...a.map((text, idx) => ({ type: 'removed' as const, text, oldLineNo: idx + 1 })),
      ...b.map((text, idx) => ({ type: 'added' as const, text, newLineNo: idx + 1 })),
    ];
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let oldLine = 1;
  let newLine = 1;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'unchanged', text: a[i], oldLineNo: oldLine++, newLineNo: newLine++ });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'removed', text: a[i], oldLineNo: oldLine++ });
      i++;
    } else {
      result.push({ type: 'added', text: b[j], newLineNo: newLine++ });
      j++;
    }
  }

  while (i < m) {
    result.push({ type: 'removed', text: a[i++], oldLineNo: oldLine++ });
  }
  while (j < n) {
    result.push({ type: 'added', text: b[j++], newLineNo: newLine++ });
  }

  return result;
}
