/**
 * 侧边栏 Webview 共享类型定义。
 *
 * 定义 Host → Webview（出站）与 Webview → Host（入站）的消息联合类型。
 *
 * 通信协议：
 * - Host → Webview 只有 {type:'state',payload} 和 {type:'clearSearch'}
 * - Webview → Host 有 ready / invokeCommand / toggleGroupCollapse / search
 *
 * 助手视图的 State 接口由 sidebarViewAssistants.ts 定义，
 * 本文件只承载消息联合类型。
 */

/** Host → Webview 出站消息：全量状态推送或显式清空搜索 */
export type SidebarOutbound<TState> =
  | { type: 'state'; payload: TState }
  | { type: 'clearSearch' };

/** Webview → Host 入站消息 */
export type SidebarInbound =
  | { type: 'ready' }
  | { type: 'invokeCommand'; command: string; args?: unknown[] }
  | { type: 'toggleGroupCollapse'; groupId: string; collapsed: boolean }
  | { type: 'search'; keyword: string }
  | { type: 'reorderAssistants'; orderedIds: string[]; groupChanges?: Record<string, string> }
  | { type: 'modalResult'; id: string; result: import('./modalTypes').ModalResult };
