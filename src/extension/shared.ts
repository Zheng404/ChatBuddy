/**
 * 扩展命令层共享类型模块。
 *
 * 定义 `ExtensionContext` 接口（命令注册函数共享的依赖上下文）。
 * 会话导出辅助函数已拆分至 `sessionExport.ts`。
 */
import { ChatController } from '../chatbuddy/chatController';
import { AssistantEditorPanelController } from '../chatbuddy/assistantEditorPanel';
import { SettingsCenterPanelController } from '../chatbuddy/settingsCenterPanel';
import { ChatStateRepository } from '../chatbuddy/stateRepository';
import type { ActivationSidebarViewProviders } from './activationTypes';
import type { VscodeServices } from '../chatbuddy/vscodeServices';

export type ExtensionContext = {
  repository: ChatStateRepository;
  chatController: ChatController;
  settingsCenterPanelController: SettingsCenterPanelController;
  assistantEditorPanelController: AssistantEditorPanelController;
  sidebarViewProviders: ActivationSidebarViewProviders;
  vscodeServices: VscodeServices;
  refreshAll: () => void;
  getRuntimeLocale: () => string;
  getRuntimeStrings: () => Record<string, string>;
};
