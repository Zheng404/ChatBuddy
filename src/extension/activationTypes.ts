/**
 * 扩展激活阶段共享的内部类型定义。
 */
import type { AssistantEditorPanelController } from '../chatbuddy/assistantEditorPanel';
import type { SettingsCenterPanelController } from '../chatbuddy/settingsCenterPanel';
import type { AssistantsSidebarViewProvider } from '../chatbuddy/sidebarViewAssistants';

export type DataActionResult = {
  notice: string;
  tone: 'success' | 'error';
};

/** 侧边栏 Webview View 视图集合（仅助手视图，支持运行时 main/recycle 模式切换） */
export type ActivationSidebarViewProviders = {
  assistantsViewProvider: AssistantsSidebarViewProvider;
};

export type PanelControllers = {
  settingsCenterPanelController: SettingsCenterPanelController;
  assistantEditorPanelController: AssistantEditorPanelController;
};
