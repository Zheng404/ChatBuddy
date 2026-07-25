/**
 * VS Code 服务接口。
 *
 * 定义业务核心层所需的 VS Code 服务，
 * 通过依赖注入实现解耦。
 */

import type {
  Uri,
  ViewColumn,
  WebviewPanel,
  WebviewPanelOptions,
  WebviewViewProvider,
  Disposable,
  Event,
  CancellationToken,
  InputBoxOptions,
  QuickPickOptions,
  QuickPickItem,
  OpenDialogOptions,
  SaveDialogOptions,
  MessageOptions,
  MessageItem,
  OutputChannel,
  StatusBarAlignment,
  StatusBarItem,
  TextEditor,
  TextEditorEdit,
  WorkspaceFolder,
  Extension,
  Diagnostic,
  DiagnosticChangeEvent,
  DocumentSelector,
  CompletionItemProvider,
  HoverProvider,
  DefinitionProvider,
  DebugSession,
  DebugConfiguration,
  DebugSessionCustomEvent,
  Breakpoint,
  Task,
  TaskFilter,
  TaskExecution,
  TaskStartEvent,
  TaskEndEvent,
  TaskProcessStartEvent,
  TaskProcessEndEvent,
  TestController,
  SourceControl,
  ConfigurationScope,
  Clipboard,
  WorkspaceConfiguration,
  EventEmitter,
  FileStat,
  FileType,
  ConfigurationChangeEvent,
  WorkspaceFoldersChangeEvent,
} from './abstractions/vscode';
import type { ModalService } from './modalTypes';

// ─── 窗口服务接口 ────────────────────────────────────────────────────

/** 窗口服务接口 */
export interface WindowService {
  /** 显示信息消息 */
  showInformationMessage(message: string, ...items: string[]): Thenable<string | undefined>;
  showInformationMessage<T extends MessageItem>(message: string, ...items: T[]): Thenable<T | undefined>;

  /** 显示警告消息 */
  showWarningMessage(message: string, ...items: string[]): Thenable<string | undefined>;
  showWarningMessage<T extends MessageItem>(message: string, options: MessageOptions, ...items: T[]): Thenable<T | undefined>;

  /** 显示错误消息 */
  showErrorMessage(message: string, ...items: string[]): Thenable<string | undefined>;
  showErrorMessage<T extends MessageItem>(message: string, ...items: T[]): Thenable<T | undefined>;

  /** 显示输入框 */
  showInputBox(options?: InputBoxOptions, token?: CancellationToken): Thenable<string | undefined>;

  /** 显示快速选择 */
  showQuickPick<T extends QuickPickItem>(items: T[] | Thenable<T[]>, options?: QuickPickOptions, token?: CancellationToken): Thenable<T | undefined>;
  showQuickPick(items: readonly string[], options?: QuickPickOptions, token?: CancellationToken): Thenable<string | undefined>;

  /** 显示打开文件对话框 */
  showOpenDialog(options?: OpenDialogOptions): Thenable<Uri[] | undefined>;

  /** 显示保存文件对话框 */
  showSaveDialog(options?: SaveDialogOptions): Thenable<Uri | undefined>;

  /** 创建 WebView 面板 */
  createWebviewPanel(
    viewType: string,
    title: string,
    showOptions: ViewColumn | { viewColumn: ViewColumn; preserveFocus?: boolean },
    options?: WebviewPanelOptions
  ): WebviewPanel;

  /** 注册 WebViewViewProvider */
  registerWebviewViewProvider(
    viewId: string,
    provider: WebviewViewProvider,
    options?: { webviewOptions?: { retainContextWhenHidden?: boolean } }
  ): Disposable;

  /** 创建输出通道 */
  createOutputChannel(name: string): OutputChannel;

  /** 创建状态栏项 */
  createStatusBarItem(alignment?: StatusBarAlignment, priority?: number): StatusBarItem;

  /** 设置上下文 */
  setContext(key: string, value: unknown): Thenable<void>;

  /** 活动文本编辑器 */
  readonly activeTextEditor: TextEditor | undefined;

  /** 可见文本编辑器 */
  readonly visibleTextEditors: readonly TextEditor[];

  /** 编辑器变化事件 */
  readonly onDidChangeActiveTextEditor: Event<TextEditor | undefined>;
}

// ─── 工作区服务接口 ──────────────────────────────────────────────────

/** 工作区服务接口 */
export interface WorkspaceService {
  /** 获取配置 */
  getConfiguration(section?: string, scope?: ConfigurationScope): WorkspaceConfiguration;

  /** 文件系统 */
  readonly fs: {
    readFile(uri: Uri): Thenable<Uint8Array>;
    writeFile(uri: Uri, content: Uint8Array): Thenable<void>;
    delete(uri: Uri, options?: { recursive?: boolean; useTrash?: boolean }): Thenable<void>;
    rename(source: Uri, target: Uri, options?: { overwrite?: boolean }): Thenable<void>;
    stat(uri: Uri): Thenable<FileStat>;
    readDirectory(uri: Uri): Thenable<[string, FileType][]>;
    createDirectory(uri: Uri): Thenable<void>;
  };

  /** 工作区文件夹 */
  readonly workspaceFolders: readonly WorkspaceFolder[] | undefined;

  /** 工作区文件变化事件 */
  readonly onDidChangeConfiguration: Event<ConfigurationChangeEvent>;

  /** 工作区文件夹变化事件 */
  readonly onDidChangeWorkspaceFolders: Event<WorkspaceFoldersChangeEvent>;
}

// ─── 命令服务接口 ────────────────────────────────────────────────────

/** 命令服务接口 */
export interface CommandService {
  /** 执行命令 */
  executeCommand<T>(command: string, ...args: unknown[]): Thenable<T | undefined>;

  /** 注册命令 */
  registerCommand(command: string, callback: (...args: unknown[]) => unknown, thisArg?: unknown): Disposable;

  /** 注册文本编辑器命令 */
  registerTextEditorCommand(
    command: string,
    callback: (textEditor: TextEditor, edit: TextEditorEdit, ...args: unknown[]) => void,
    thisArg?: unknown
  ): Disposable;
}

// ─── 环境服务接口 ────────────────────────────────────────────────────

/** 环境服务接口 */
export interface EnvironmentService {
  /** 系统语言 */
  readonly language: string;

  /** 应用名称 */
  readonly appName: string;

  /** 应用根目录 */
  readonly appRoot: string;

  /** 是否桌面应用 */
  readonly isDesktop: boolean;

  /** 是否 Web 环境 */
  readonly isWeb: boolean;

  /** 剪贴板 */
  readonly clipboard: Clipboard;

  /** 机器 ID */
  readonly machineId: string;

  /** 会话 ID */
  readonly sessionId: string;
}

// ─── 扩展服务接口 ────────────────────────────────────────────────────

/** 扩展服务接口 */
export interface ExtensionService {
  /** 扩展 ID */
  readonly id: string;

  /** 扩展版本 */
  readonly version: string;

  /** 扩展 URI */
  readonly extensionUri: Uri;

  /** 扩展路径 */
  readonly extensionPath: string;

  /** 是否激活 */
  readonly isActive: boolean;

  /** 获取所有扩展 */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 与 vscode.d.ts 官方签名 Extension<any> 保持一致
  readonly all: readonly Extension<any>[];
}

// ─── 诊断服务接口 ────────────────────────────────────────────────────

/** 诊断服务接口 */
export interface DiagnosticService {
  /** 获取诊断 */
  getDiagnostics(resource?: Uri): readonly Diagnostic[];
  getDiagnostics(resource: Uri): readonly Diagnostic[];

  /** 诊断变化事件 */
  readonly onDidChangeDiagnostics: Event<DiagnosticChangeEvent>;
}

// ─── 语言服务接口 ────────────────────────────────────────────────────

/** 语言服务接口 */
export interface LanguageService {
  /** 注册补全提供者 */
  registerCompletionItemProvider(selector: DocumentSelector, provider: CompletionItemProvider, ...triggerCharacters: string[]): Disposable;

  /** 注册悬停提供者 */
  registerHoverProvider(selector: DocumentSelector, provider: HoverProvider): Disposable;

  /** 注册定义提供者 */
  registerDefinitionProvider(selector: DocumentSelector, provider: DefinitionProvider): Disposable;
}

// ─── 调试服务接口 ────────────────────────────────────────────────────

/** 调试服务接口 */
export interface DebugService {
  /** 活动调试会话 */
  readonly activeDebugSession: DebugSession | undefined;

  /** 所有调试会话 */
  readonly sessions: readonly DebugSession[];

  /** 开始调试 */
  startDebugging(folder: WorkspaceFolder | undefined, nameOrConfiguration: string | DebugConfiguration, parentSession?: DebugSession): Thenable<boolean>;

  /** 停止调试 */
  stopDebugging(session?: DebugSession): Thenable<void>;

  /** 添加断点 */
  addBreakpoints(breakpoints: readonly Breakpoint[]): void;

  /** 移除断点 */
  removeBreakpoints(breakpoints: readonly Breakpoint[]): void;

  /** 调试会话开始事件 */
  readonly onDidStartDebugSession: Event<DebugSession>;

  /** 调试会话结束事件 */
  readonly onDidTerminateDebugSession: Event<DebugSession>;

  /** 接收自定义调试器事件 */
  readonly onDidReceiveDebugSessionCustomEvent: Event<DebugSessionCustomEvent>;

  /** 活动调试会话变化事件 */
  readonly onDidChangeActiveDebugSession: Event<DebugSession | undefined>;
}

// ─── 任务服务接口 ────────────────────────────────────────────────────

/** 任务服务接口 */
export interface TaskService {
  /** 执行任务 */
  executeTask(task: Task): Thenable<TaskExecution>;

  /** 获取任务 */
  fetchTasks(filter?: TaskFilter): Thenable<Task[]>;

  /** 任务开始事件 */
  readonly onDidStartTask: Event<TaskStartEvent>;

  /** 任务结束事件 */
  readonly onDidEndTask: Event<TaskEndEvent>;

  /** 任务进程事件 */
  readonly onDidStartTaskProcess: Event<TaskProcessStartEvent>;

  /** 任务进程结束事件 */
  readonly onDidEndTaskProcess: Event<TaskProcessEndEvent>;
}

// ─── 测试服务接口 ────────────────────────────────────────────────────

/** 测试服务接口 */
export interface TestService {
  /** 创建测试控制器 */
  createTestController(id: string, label: string): TestController;
}

// ─── 源代码控制服务接口 ──────────────────────────────────────────────

/** 源代码控制服务接口 */
export interface SourceControlService {
  /** 创建源代码控制 */
  createSourceControl(id: string, label: string, rootUri?: Uri): SourceControl;
}

// ─── VS Code 服务聚合接口 ────────────────────────────────────────────

/**
 * VS Code 服务聚合接口。
 *
 * 聚合所有 VS Code 服务接口，提供统一的访问入口。
 * 业务层通过此接口访问 VS Code 功能，实现解耦。
 */
export interface VscodeServices {
  readonly window: WindowService;
  readonly workspace: WorkspaceService;
  readonly commands: CommandService;
  readonly env: EnvironmentService;
  readonly extensions: ExtensionService;
  readonly languages: LanguageService;
  readonly debug: DebugService;
  readonly tasks: TaskService;
  readonly tests: TestService;
  readonly diagnostics: DiagnosticService;
  readonly scm: SourceControlService;
  readonly modal: ModalService;

  /** 创建 URI */
  file(path: string): Uri;
  joinPath(base: Uri, ...pathSegments: string[]): Uri;
  parse(value: string): Uri;

  /** 创建事件发射器 */
  createEventEmitter<T>(): EventEmitter<T>;

  /** 注册 WebView 的 Modal postMessage 函数 */
  registerModalPostMessage(id: string, postMessage: (message: unknown) => void): void;

  /** 注销 WebView 的 Modal postMessage 函数 */
  unregisterModalPostMessage(id: string): void;

  /** 处理来自 WebView 的 Modal 结果消息 */
  handleModalResult(message: { type: 'modalResult'; id: string; result: import('./modalTypes').ModalResult }): void;
}
