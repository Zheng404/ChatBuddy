/**
 * General settings event listeners.
 */
export function getGeneralJs(): string {
  return `
      // General settings - 自定义下拉组件已内置事件处理
      // 初始化自定义下拉组件
      if (typeof initCustomSelects === 'function') {
        initCustomSelects();
      }
`;
}
