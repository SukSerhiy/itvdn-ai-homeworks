/**
 * Малює таблицю з рамкою.
 * @param {{ key: string, title: string, align?: 'left' | 'right' }[]} columns
 * @param {Record<string, string>[]} rows
 */
export function formatTable(columns, rows) {
  const widths = columns.map(({ key, title }) =>
    Math.max(title.length, ...rows.map((row) => row[key].length)),
  );

  const border = (left, middle, right) =>
    left + widths.map((width) => '─'.repeat(width + 2)).join(middle) + right;

  const line = (cells) =>
    '│' +
    columns
      .map(({ align }, i) => {
        const cell = align === 'right' ? cells[i].padStart(widths[i]) : cells[i].padEnd(widths[i]);
        return ` ${cell} `;
      })
      .join('│') +
    '│';

  return [
    border('┌', '┬', '┐'),
    line(columns.map(({ title }) => title)),
    border('├', '┼', '┤'),
    ...rows.map((row) => line(columns.map(({ key }) => row[key]))),
    border('└', '┴', '┘'),
  ].join('\n');
}
