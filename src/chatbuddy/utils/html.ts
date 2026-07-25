export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function escapeHtmlAttr(input: string): string {
  return escapeHtml(input).replace(/\n/g, '&#10;').replace(/\r/g, '&#13;');
}

export function getHtmlEscaperScript(): string {
  return `
      function escapeHtml(input) {
        return String(input == null ? '' : input)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      }

      function escapeHtmlAttr(input) {
        return escapeHtml(input)
          .replace(/\\n/g, '&#10;')
          .replace(/\\r/g, '&#13;');
      }
`;
}
