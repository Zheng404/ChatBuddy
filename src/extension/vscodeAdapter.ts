/**
 * VS Code API 适配器实现。
 *
 * 将 VS Code API 包装为抽象接口，实现业务层与 VS Code 的解耦。
 * 此文件位于适配层，是唯一直接导入 vscode 的地方。
 *
 * 使用简化的适配器模式，通过类型断言处理 vscode 类型与抽象类型的差异。
 */
/* eslint-disable @typescript-eslint/no-explicit-any --
 * 防腐层边界文件：大量 `as unknown as` 断言用于对齐 vscode 原生类型与内部抽象类型，
 * 这是适配器模式的职责所在。业务层（chatbuddy/）禁止使用 any，统一在此收口。 */
import * as vscode from 'vscode';

import type {
  VscodeAdapter,
  WindowService,
  WorkspaceService,
  CommandService,
  EnvironmentService,
  ExtensionService,
  Uri,
  EventEmitter,
  Webview,
  WebviewView,
  WebviewPanel,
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
  WorkspaceConfiguration,
  OutputChannel,
  StatusBarAlignment,
  StatusBarItem,
  TextEditor,
  TextDocument,
  Range,
  Selection,
  TextEditorOptions,
  TextEditorDecorationType,
  SnippetString,
  TextEditorEdit,
  TextEditorRevealType,
  WorkspaceFolder,
  Extension,
  Diagnostic,
  DocumentSelector,
  CompletionItemProvider,
  HoverProvider,
  DefinitionProvider,
  DebugSession,
  DebugConfiguration,
  Breakpoint,
  Task,
  TaskFilter,
  TaskExecution,
  TestController,
  SourceControl,
  ConfigurationScope,
  Clipboard,
} from '../chatbuddy/abstractions/vscode';
import type { ModalService } from '../chatbuddy/modalTypes';
import { ModalServiceImpl, type ModalResultMessage } from '../chatbuddy/modalService';

// ─── URI 工具函数 ────────────────────────────────────────────────────

function wrapUri(uri: vscode.Uri): Uri {
  return uri as unknown as Uri;
}

function unwrapUri(uri: Uri): vscode.Uri {
  return uri as unknown as vscode.Uri;
}

// ─── Disposable 工具函数 ─────────────────────────────────────────────

function wrapDisposable(disposable: vscode.Disposable): Disposable {
  return disposable as unknown as Disposable;
}

// ─── Event 工具函数 ──────────────────────────────────────────────────

function wrapEvent(event: vscode.Event<any>): Event<any> {
  return event as Event<any>;
}

// ─── Webview 适配器 ──────────────────────────────────────────────────

class WebviewAdapter implements Webview {
  constructor(private readonly impl: vscode.Webview) {}

  get options() { return this.impl.options as any; }
  get html() { return this.impl.html; }
  set html(value: string) { this.impl.html = value; }
  get onDidReceiveMessage() { return wrapEvent(this.impl.onDidReceiveMessage); }

  postMessage(message: unknown): Thenable<boolean> {
    return this.impl.postMessage(message);
  }

  asWebviewUri(localResource: Uri): Uri {
    return wrapUri(this.impl.asWebviewUri(unwrapUri(localResource)));
  }
}

// ─── WebviewView 适配器 ──────────────────────────────────────────────

class WebviewViewAdapter implements WebviewView {
  private readonly _webview: WebviewAdapter;

  constructor(private readonly impl: vscode.WebviewView) {
    this._webview = new WebviewAdapter(impl.webview);
  }

  get webview() { return this._webview; }
  get visible() { return this.impl.visible; }
  get onDidDispose() { return wrapEvent(this.impl.onDidDispose); }
  get onDidChangeVisibility() { return wrapEvent(this.impl.onDidChangeVisibility); }
}

// ─── WebviewPanel 适配器 ─────────────────────────────────────────────

class WebviewPanelAdapter implements WebviewPanel {
  private readonly _webview: WebviewAdapter;

  constructor(private readonly impl: vscode.WebviewPanel) {
    this._webview = new WebviewAdapter(impl.webview);
  }

  get webview() { return this._webview; }
  get viewType() { return this.impl.viewType; }
  get title() { return this.impl.title; }
  get visible() { return this.impl.visible; }
  get active() { return this.impl.active; }
  get viewColumn() { return this.impl.viewColumn as number | undefined; }
  get onDidDispose() { return wrapEvent(this.impl.onDidDispose); }
  get onDidChangeViewState() { return wrapEvent(this.impl.onDidChangeViewState) as any; }

  get iconPath() {
    const icon = this.impl.iconPath;
    if (!icon) return undefined;
    if ('light' in icon) {
      return { light: wrapUri(icon.light), dark: wrapUri(icon.dark) };
    }
    return wrapUri(icon as vscode.Uri);
  }

  set iconPath(value: any) {
    if (!value) {
      this.impl.iconPath = undefined as any;
    } else if ('light' in value) {
      this.impl.iconPath = { light: unwrapUri(value.light), dark: unwrapUri(value.dark) } as any;
    } else {
      this.impl.iconPath = unwrapUri(value) as any;
    }
  }

  reveal(viewColumn?: number, preserveFocus?: boolean): void {
    this.impl.reveal(viewColumn as any, preserveFocus);
  }

  dispose(): void {
    this.impl.dispose();
  }
}

// ─── OutputChannel 适配器 ────────────────────────────────────────────

class OutputChannelAdapter implements OutputChannel {
  constructor(private readonly impl: vscode.OutputChannel) {}

  get name() { return this.impl.name; }
  append(value: string) { this.impl.append(value); }
  appendLine(value: string) { this.impl.appendLine(value); }
  clear() { this.impl.clear(); }

  show(preserveFocus?: boolean): void;
  show(column?: any, preserveFocus?: boolean): void;
  show(columnOrPreserveFocus?: any, preserveFocus?: boolean): void {
    if (typeof columnOrPreserveFocus === 'boolean') {
      this.impl.show(columnOrPreserveFocus);
    } else {
      this.impl.show(columnOrPreserveFocus, preserveFocus);
    }
  }

  hide() { this.impl.hide(); }
  dispose() { this.impl.dispose(); }
}

// ─── StatusBarItem 适配器 ────────────────────────────────────────────

class StatusBarItemAdapter implements StatusBarItem {
  constructor(private readonly impl: vscode.StatusBarItem) {}

  get alignment() { return this.impl.alignment as unknown as StatusBarAlignment; }
  get priority() { return this.impl.priority; }

  get text() { return this.impl.text; }
  set text(value: string) { this.impl.text = value; }

  get tooltip() { return this.impl.tooltip as string | undefined; }
  set tooltip(value: string | undefined) { this.impl.tooltip = value; }

  get color() { return this.impl.color as string | undefined; }
  set color(value: string | undefined) { this.impl.color = value; }

  get backgroundColor() { return this.impl.backgroundColor as any; }
  set backgroundColor(value: any) { this.impl.backgroundColor = value; }

  get command() { return this.impl.command as string | undefined; }
  set command(value: string | undefined) { this.impl.command = value; }

  show() { this.impl.show(); }
  hide() { this.impl.hide(); }
  dispose() { this.impl.dispose(); }
}

// ─── TextEditor 适配器 ──────────────────────────────────────────────

class TextEditorAdapter implements TextEditor {
  constructor(private readonly impl: vscode.TextEditor) {}

  get document() { return this.impl.document as unknown as TextDocument; }
  get selection() { return this.impl.selection as unknown as Selection; }
  get selections() { return this.impl.selections as unknown as readonly Selection[]; }
  get options() { return this.impl.options as unknown as TextEditorOptions; }
  get visibleRanges() { return this.impl.visibleRanges as unknown as readonly Range[]; }

  edit(callback: (editBuilder: TextEditorEdit) => void): Thenable<boolean> {
    return this.impl.edit((editBuilder) => callback(editBuilder as unknown as TextEditorEdit));
  }

  insertSnippet(snippet: SnippetString, location?: any): Thenable<boolean> {
    return this.impl.insertSnippet(snippet as any, location);
  }

  setDecorations(decorationType: TextEditorDecorationType, rangesOrOptions: any): void {
    this.impl.setDecorations(decorationType as any, rangesOrOptions);
  }

  revealRange(range: Range, revealType?: TextEditorRevealType): void {
    this.impl.revealRange(range as any, revealType as any);
  }
}

// ─── WorkspaceConfiguration 适配器 ──────────────────────────────────

class WorkspaceConfigurationAdapter implements WorkspaceConfiguration {
  constructor(private readonly impl: vscode.WorkspaceConfiguration) {}

  get<T>(section: string): T | undefined;
  get<T>(section: string, defaultValue: T): T;
  get<T>(section: string, defaultValue?: T): T | undefined {
    return this.impl.get<T>(section, defaultValue as T);
  }

  has(section: string): boolean {
    return this.impl.has(section);
  }

  inspect(_section: string): any {
    return this.impl.inspect(_section);
  }

  update(section: string, value: unknown, configurationTarget?: any): Thenable<void> {
    return this.impl.update(section, value, configurationTarget);
  }
}

// ─── FileSystem 适配器 ──────────────────────────────────────────────

class FileSystemAdapter {
  constructor(private readonly impl: vscode.FileSystem) {}

  readFile(uri: Uri): Thenable<Uint8Array> {
    return this.impl.readFile(unwrapUri(uri));
  }

  writeFile(uri: Uri, content: Uint8Array): Thenable<void> {
    return this.impl.writeFile(unwrapUri(uri), content);
  }

  delete(uri: Uri, options?: { recursive?: boolean; useTrash?: boolean }): Thenable<void> {
    return this.impl.delete(unwrapUri(uri), options);
  }

  rename(source: Uri, target: Uri, options?: { overwrite?: boolean }): Thenable<void> {
    return this.impl.rename(unwrapUri(source), unwrapUri(target), options);
  }

  stat(uri: Uri): Thenable<any> {
    return this.impl.stat(unwrapUri(uri));
  }

  readDirectory(uri: Uri): Thenable<[string, any][]> {
    return this.impl.readDirectory(unwrapUri(uri)) as any;
  }

  createDirectory(uri: Uri): Thenable<void> {
    return this.impl.createDirectory(unwrapUri(uri));
  }
}

// ─── WindowService 适配器 ────────────────────────────────────────────

class WindowServiceAdapter implements WindowService {
  showInformationMessage(message: string, ...items: string[]): Thenable<string | undefined>;
  showInformationMessage<T extends MessageItem>(message: string, ...items: T[]): Thenable<T | undefined>;
  showInformationMessage(message: string, ...items: any[]): Thenable<any> {
    return vscode.window.showInformationMessage(message, ...items);
  }

  showWarningMessage(message: string, ...items: string[]): Thenable<string | undefined>;
  showWarningMessage<T extends MessageItem>(message: string, options: MessageOptions, ...items: T[]): Thenable<T | undefined>;
  showWarningMessage(message: string, ...items: any[]): Thenable<any> {
    return vscode.window.showWarningMessage(message, ...items);
  }

  showErrorMessage(message: string, ...items: string[]): Thenable<string | undefined>;
  showErrorMessage<T extends MessageItem>(message: string, ...items: T[]): Thenable<T | undefined>;
  showErrorMessage(message: string, ...items: any[]): Thenable<any> {
    return vscode.window.showErrorMessage(message, ...items);
  }

  showInputBox(options?: InputBoxOptions, token?: CancellationToken): Thenable<string | undefined> {
    return vscode.window.showInputBox(options as any, token as any);
  }

  showQuickPick<T extends QuickPickItem>(items: T[] | Thenable<T[]>, options?: QuickPickOptions, token?: CancellationToken): Thenable<T | undefined>;
  showQuickPick(items: readonly string[], options?: QuickPickOptions, token?: CancellationToken): Thenable<string | undefined>;
  showQuickPick(items: any, options?: any, token?: any): Thenable<any> {
    return vscode.window.showQuickPick(items, options, token);
  }

  showOpenDialog(options?: OpenDialogOptions): Thenable<Uri[] | undefined> {
    return vscode.window.showOpenDialog(options as any).then(uris => uris?.map(wrapUri));
  }

  showSaveDialog(options?: SaveDialogOptions): Thenable<Uri | undefined> {
    return vscode.window.showSaveDialog(options as any).then(uri => uri ? wrapUri(uri) : undefined);
  }

  createWebviewPanel(viewType: string, title: string, showOptions: any, options?: any): WebviewPanel {
    const panel = vscode.window.createWebviewPanel(viewType, title, showOptions, options);
    return new WebviewPanelAdapter(panel);
  }

  registerWebviewViewProvider(viewId: string, provider: WebviewViewProvider, options?: any): Disposable {
    const disposable = vscode.window.registerWebviewViewProvider(viewId, {
      resolveWebviewView: (view: any, context: any, token: any) => {
        const adapter = new WebviewViewAdapter(view);
        return provider.resolveWebviewView(adapter, context, token);
      }
    } as any, options);
    return wrapDisposable(disposable);
  }

  createOutputChannel(name: string): OutputChannel {
    const channel = vscode.window.createOutputChannel(name);
    return new OutputChannelAdapter(channel);
  }

  createStatusBarItem(alignment?: StatusBarAlignment, priority?: number): StatusBarItem {
    const item = vscode.window.createStatusBarItem(alignment as any, priority);
    return new StatusBarItemAdapter(item);
  }

  setContext(key: string, value: unknown): Thenable<void> {
    return vscode.commands.executeCommand('setContext', key, value);
  }

  get activeTextEditor(): TextEditor | undefined {
    return vscode.window.activeTextEditor ? new TextEditorAdapter(vscode.window.activeTextEditor) : undefined;
  }

  get visibleTextEditors(): readonly TextEditor[] {
    return vscode.window.visibleTextEditors.map(e => new TextEditorAdapter(e));
  }

  get onDidChangeActiveTextEditor() {
    return wrapEvent(vscode.window.onDidChangeActiveTextEditor) as any;
  }
}

// ─── WorkspaceService 适配器 ─────────────────────────────────────────

class WorkspaceServiceAdapter implements WorkspaceService {
  getConfiguration(section?: string, scope?: ConfigurationScope): WorkspaceConfiguration {
    const config = vscode.workspace.getConfiguration(section, scope as any);
    return new WorkspaceConfigurationAdapter(config);
  }

  get fs() {
    return new FileSystemAdapter(vscode.workspace.fs) as any;
  }

  get workspaceFolders(): readonly WorkspaceFolder[] | undefined {
    return vscode.workspace.workspaceFolders as any;
  }

  get onDidChangeConfiguration() {
    return wrapEvent(vscode.workspace.onDidChangeConfiguration) as any;
  }

  get onDidChangeWorkspaceFolders() {
    return wrapEvent(vscode.workspace.onDidChangeWorkspaceFolders) as any;
  }
}

// ─── CommandService 适配器 ───────────────────────────────────────────

class CommandServiceAdapter implements CommandService {
  executeCommand<T>(command: string, ...args: unknown[]): Thenable<T | undefined> {
    return vscode.commands.executeCommand<T>(command, ...args);
  }

  registerCommand(command: string, callback: (...args: unknown[]) => unknown, thisArg?: unknown): Disposable {
    const disposable = vscode.commands.registerCommand(command, callback as any, thisArg);
    return wrapDisposable(disposable);
  }

  registerTextEditorCommand(command: string, callback: (textEditor: TextEditor, edit: TextEditorEdit, ...args: unknown[]) => void, thisArg?: unknown): Disposable {
    const disposable = vscode.commands.registerTextEditorCommand(command, (editor, edit, ...args) => {
      callback(new TextEditorAdapter(editor), edit as unknown as TextEditorEdit, ...args);
    }, thisArg);
    return wrapDisposable(disposable);
  }
}

// ─── EnvironmentService 适配器 ──────────────────────────────────────

class EnvironmentServiceAdapter implements EnvironmentService {
  get language() { return vscode.env.language; }
  get appName() { return vscode.env.appName; }
  get appRoot() { return vscode.env.appRoot; }
  get isDesktop() { return vscode.env.uiKind === vscode.UIKind.Desktop; }
  get isWeb() { return vscode.env.uiKind === vscode.UIKind.Web; }

  get clipboard(): Clipboard {
    return {
      readText: () => vscode.env.clipboard.readText(),
      writeText: (value: string) => vscode.env.clipboard.writeText(value),
    };
  }

  get machineId() { return vscode.env.machineId; }
  get sessionId() { return vscode.env.sessionId; }
}

// ─── ExtensionService 适配器 ─────────────────────────────────────────

class ExtensionServiceAdapter implements ExtensionService {
  private _context?: vscode.ExtensionContext;

  setContext(context: vscode.ExtensionContext): void {
    this._context = context;
  }

  get id() { return this._context?.extension.id ?? ''; }
  get version() { return this._context?.extension.packageJSON?.version ?? ''; }
  get extensionUri() { return wrapUri(this._context?.extension.extensionUri ?? vscode.Uri.parse('')); }
  get extensionPath() { return this._context?.extension.extensionPath ?? ''; }
  get isActive() { return this._context?.extension.isActive ?? false; }

  get extensionContext() {
    return this._context as any;
  }

  get all(): readonly Extension<any>[] {
    return vscode.extensions.all as any;
  }
}

// ─── LanguageService 适配器 ──────────────────────────────────────────

class LanguageServiceAdapter {
  registerCompletionItemProvider(selector: DocumentSelector, provider: CompletionItemProvider, ...triggerCharacters: string[]): Disposable {
    const disposable = vscode.languages.registerCompletionItemProvider(selector as any, provider as any, ...triggerCharacters);
    return wrapDisposable(disposable);
  }

  registerHoverProvider(selector: DocumentSelector, provider: HoverProvider): Disposable {
    const disposable = vscode.languages.registerHoverProvider(selector as any, provider as any);
    return wrapDisposable(disposable);
  }

  registerDefinitionProvider(selector: DocumentSelector, provider: DefinitionProvider): Disposable {
    const disposable = vscode.languages.registerDefinitionProvider(selector as any, provider as any);
    return wrapDisposable(disposable);
  }
}

// ─── DebugService 适配器 ─────────────────────────────────────────────

class DebugServiceAdapter {
  get activeDebugSession() { return vscode.debug.activeDebugSession as any; }
  get sessions() { return (vscode.debug as any).sessions ?? []; }

  startDebugging(folder: WorkspaceFolder | undefined, nameOrConfiguration: string | DebugConfiguration, parentSession?: DebugSession): Thenable<boolean> {
    return vscode.debug.startDebugging(folder as any, nameOrConfiguration as any, parentSession as any);
  }

  stopDebugging(session?: DebugSession): Thenable<void> {
    return vscode.debug.stopDebugging(session as any);
  }

  addBreakpoints(breakpoints: readonly Breakpoint[]) {
    vscode.debug.addBreakpoints(breakpoints as any);
  }

  removeBreakpoints(breakpoints: readonly Breakpoint[]) {
    vscode.debug.removeBreakpoints(breakpoints as any);
  }

  get onDidStartDebugSession() { return wrapEvent(vscode.debug.onDidStartDebugSession as any); }
  get onDidTerminateDebugSession() { return wrapEvent(vscode.debug.onDidTerminateDebugSession as any); }
  get onDidReceiveDebugSessionCustomEvent() { return wrapEvent(vscode.debug.onDidReceiveDebugSessionCustomEvent as any); }
  get onDidChangeActiveDebugSession() { return wrapEvent(vscode.debug.onDidChangeActiveDebugSession as any); }
}

// ─── TaskService 适配器 ──────────────────────────────────────────────

class TaskServiceAdapter {
  executeTask(task: Task): Thenable<TaskExecution> {
    return vscode.tasks.executeTask(task as any) as any;
  }

  fetchTasks(filter?: TaskFilter): Thenable<Task[]> {
    return vscode.tasks.fetchTasks(filter as any) as any;
  }

  get onDidStartTask() { return wrapEvent(vscode.tasks.onDidStartTask as any); }
  get onDidEndTask() { return wrapEvent(vscode.tasks.onDidEndTask as any); }
  get onDidStartTaskProcess() { return wrapEvent(vscode.tasks.onDidStartTaskProcess as any); }
  get onDidEndTaskProcess() { return wrapEvent(vscode.tasks.onDidEndTaskProcess as any); }
}

// ─── TestService 适配器 ──────────────────────────────────────────────

class TestServiceAdapter {
  createTestController(id: string, label: string): TestController {
    return vscode.tests.createTestController(id, label) as any;
  }
}

// ─── DiagnosticService 适配器 ────────────────────────────────────────

class DiagnosticServiceAdapter {
  getDiagnostics(resource?: Uri): readonly Diagnostic[] {
    if (resource) {
      return vscode.languages.getDiagnostics(unwrapUri(resource)) as any;
    }
    return vscode.languages.getDiagnostics() as any;
  }

  get onDidChangeDiagnostics() { return wrapEvent(vscode.languages.onDidChangeDiagnostics as any); }
}

// ─── SourceControlService 适配器 ─────────────────────────────────────

class SourceControlServiceAdapter {
  createSourceControl(id: string, label: string, rootUri?: Uri): SourceControl {
    return vscode.scm.createSourceControl(id, label, rootUri ? unwrapUri(rootUri) : undefined) as any;
  }
}

// ─── 主适配器类 ──────────────────────────────────────────────────────

/**
 * VS Code API 适配器实现。
 *
 * 聚合所有 VS Code 服务适配器，提供统一的访问入口。
 * 这是唯一直接导入 vscode 模块的类。
 */
export class VscodeAdapterImpl implements VscodeAdapter {
  private readonly _window = new WindowServiceAdapter();
  private readonly _workspace = new WorkspaceServiceAdapter();
  private readonly _commands = new CommandServiceAdapter();
  private readonly _env = new EnvironmentServiceAdapter();
  private readonly _extensions = new ExtensionServiceAdapter();
  private readonly _languages = new LanguageServiceAdapter();
  private readonly _debug = new DebugServiceAdapter();
  private readonly _tasks = new TaskServiceAdapter();
  private readonly _tests = new TestServiceAdapter();
  private readonly _diagnostics = new DiagnosticServiceAdapter();
  private readonly _scm = new SourceControlServiceAdapter();
  private _modal: ModalServiceImpl | undefined;

  get window(): WindowService { return this._window; }
  get workspace(): WorkspaceService { return this._workspace as any; }
  get commands(): CommandService { return this._commands; }
  get env(): EnvironmentService { return this._env; }
  get extensions(): ExtensionService { return this._extensions; }
  get languages() { return this._languages as any; }
  get debug() { return this._debug as any; }
  get tasks() { return this._tasks as any; }
  get tests() { return this._tests as any; }
  get diagnostics() { return this._diagnostics as any; }
  get scm() { return this._scm as any; }
  get modal(): ModalService {
    if (!this._modal) {
      throw new Error('Modal service not initialized. Call setModalPostMessage() first.');
    }
    return this._modal;
  }

  /**
   * 设置 Modal 服务的 postMessage 函数。
   * 必须在使用 modal 服务之前调用。
   */
  setModalPostMessage(
    postMessage: (message: unknown) => void
  ): void {
    this._modal = new ModalServiceImpl(postMessage);
  }

  /**
   * 注册一个 WebView 的 postMessage 函数
   */
  registerModalPostMessage(id: string, postMessage: (message: unknown) => void): void {
    this._modal?.registerPostMessage(id, postMessage);
  }

  /**
   * 注销一个 WebView 的 postMessage 函数
   */
  unregisterModalPostMessage(id: string): void {
    this._modal?.unregisterPostMessage(id);
  }

  /**
   * 处理来自 WebView 的 Modal 结果消息
   */
  handleModalResult(message: ModalResultMessage): void {
    this._modal?.handleModalResult(message);
  }

  /** 设置扩展上下文（在 activate 时调用） */
  setExtensionContext(context: vscode.ExtensionContext): void {
    this._extensions.setContext(context);
  }

  createUri(scheme: string, authority: string, path: string, query: string, fragment: string): Uri;
  createUri(value: string): Uri;
  createUri(schemeOrValue: string, authority?: string, path?: string, query?: string, fragment?: string): Uri {
    if (authority !== undefined) {
      return wrapUri(vscode.Uri.from({ scheme: schemeOrValue, authority, path: path!, query: query!, fragment: fragment! }));
    }
    return wrapUri(vscode.Uri.parse(schemeOrValue));
  }

  file(path: string): Uri {
    return wrapUri(vscode.Uri.file(path));
  }

  joinPath(base: Uri, ...pathSegments: string[]): Uri {
    return wrapUri(vscode.Uri.joinPath(unwrapUri(base), ...pathSegments));
  }

  parse(value: string): Uri {
    return wrapUri(vscode.Uri.parse(value));
  }

  createEventEmitter<T>(): EventEmitter<T> {
    const emitter = new vscode.EventEmitter<T>();
    return {
      event: wrapEvent(emitter.event),
      fire: (data: T) => emitter.fire(data),
      dispose: () => emitter.dispose(),
    };
  }
}

// ─── 单例导出 ────────────────────────────────────────────────────────

/** 全局 VS Code 适配器实例 */
export const vscodeAdapter = new VscodeAdapterImpl();
