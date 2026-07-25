/**
 * VS Code 抽象接口层。
 *
 * 定义业务核心层所需的 VS Code 功能接口，
 * 实现业务逻辑与 VS Code API 的解耦。
 *
 * 通过依赖注入传递实现，便于单元测试和未来平台迁移。
 */

// ─── 基础类型 ────────────────────────────────────────────────────────

/** 通用 Disposable 接口 */
export interface Disposable {
  dispose(): void;
}

/** URI 接口（简化版） */
export interface Uri {
  readonly scheme: string;
  readonly authority: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
  readonly fsPath: string;
  toString(): string;
}

/** Webview 接口 */
export interface Webview {
  readonly options: WebviewOptions;
  html: string;
  readonly onDidReceiveMessage: Event<unknown>;
  postMessage(message: unknown): Thenable<boolean>;
  asWebviewUri(localResource: Uri): Uri;
}

/** WebviewView 接口 */
export interface WebviewView {
  readonly webview: Webview;
  readonly visible: boolean;
  readonly onDidDispose: Event<void>;
  readonly onDidChangeVisibility: Event<void>;
}

/** WebviewPanel 接口 */
export interface WebviewPanel {
  readonly webview: Webview;
  readonly viewType: string;
  readonly title: string;
  readonly visible: boolean;
  readonly active: boolean;
  readonly viewColumn: number | undefined;
  readonly onDidDispose: Event<void>;
  readonly onDidChangeViewState: Event<WebviewPanelViewStateChangeEvent>;
  iconPath?: Uri | { light: Uri; dark: Uri };
  reveal(viewColumn?: number, preserveFocus?: boolean): void;
  dispose(): void;
}

/** WebviewPanel 状态变化事件 */
export interface WebviewPanelViewStateChangeEvent {
  readonly webviewPanel: WebviewPanel;
}

/** Webview 选项 */
export interface WebviewOptions {
  enableScripts?: boolean;
  enableForms?: boolean;
  localResourceRoots?: readonly Uri[];
  portMapping?: readonly WebviewPortMapping[];
}

/** Webview 端口映射 */
export interface WebviewPortMapping {
  readonly webviewPort: number;
  readonly extensionHostPort: number;
}

/** WebviewViewProvider 接口 */
export interface WebviewViewProvider {
  resolveWebviewView(
    webviewView: WebviewView,
    context: WebviewViewResolveContext,
    token: CancellationToken
  ): void | Thenable<void>;
}

/** WebviewView 解析上下文 */
export interface WebviewViewResolveContext<T = unknown> {
  readonly state: T | undefined;
}

/** ViewColumn 枚举 */
export const enum ViewColumn {
  Active = -1,
  Beside = -2,
  One = 1,
  Two = 2,
  Three = 3,
  Four = 4,
  Five = 5,
  Six = 6,
  Seven = 7,
  Eight = 8,
  Nine = 9,
}

// ─── 事件系统 ────────────────────────────────────────────────────────

/** 事件接口 */
export interface Event<T> {
  (listener: (e: T) => unknown, thisArgs?: unknown, disposables?: Disposable[]): Disposable;
}

/** EventEmitter 接口 */
export interface EventEmitter<T> {
  readonly event: Event<T>;
  fire(data: T): void;
  dispose(): void;
}

// ─── 取消和进度 ──────────────────────────────────────────────────────

/** CancellationToken 接口 */
export interface CancellationToken {
  readonly isCancellationRequested: boolean;
  readonly onCancellationRequested: Event<void>;
}

/** Progress 接口 */
export interface Progress<T> {
  report(value: T): void;
}

/** Progress 位置枚举 */
export const enum ProgressLocation {
  SourceControl = 1,
  Window = 10,
  Notification = 15,
}

// ─── 输入和选择 ──────────────────────────────────────────────────────

/** InputBox 选项 */
export interface InputBoxOptions {
  value?: string;
  valueSelection?: readonly [number, number];
  prompt?: string;
  placeHolder?: string;
  password?: boolean;
  ignoreFocusOut?: boolean;
  validateInput?(value: string): string | undefined | null | Thenable<string | undefined | null>;
}

/** QuickPick 选项 */
export interface QuickPickOptions {
  matchOnDescription?: boolean;
  matchOnDetail?: boolean;
  placeHolder?: string;
  ignoreFocusOut?: boolean;
  canPickMany?: boolean;
  title?: string;
}

/** QuickPick 项目 */
export interface QuickPickItem {
  label: string;
  description?: string;
  detail?: string;
  picked?: boolean;
  alwaysShow?: boolean;
}

/** 打开对话框选项 */
export interface OpenDialogOptions {
  canSelectFiles?: boolean;
  canSelectFolders?: boolean;
  canSelectMany?: boolean;
  defaultUri?: Uri;
  openLabel?: string;
  filters?: Record<string, string[]>;
  title?: string;
}

/** 保存对话框选项 */
export interface SaveDialogOptions {
  defaultUri?: Uri;
  saveLabel?: string;
  filters?: Record<string, string[]>;
  title?: string;
}

/** Message 选项 */
export interface MessageOptions {
  modal?: boolean;
  useCustom?: boolean;
}

/** MessageItem 接口 */
export interface MessageItem {
  title: string;
  isCloseAffordance?: boolean;
}

// ─── 工作区 ──────────────────────────────────────────────────────────

/** WorkspaceConfiguration 接口 */
export interface WorkspaceConfiguration {
  get<T>(section: string): T | undefined;
  get<T>(section: string, defaultValue: T): T;
  has(section: string): boolean;
  inspect<T>(section: string): { key: string; defaultValue?: T; globalValue?: T; workspaceValue?: T; workspaceFolderValue?: T } | undefined;
  update(section: string, value: unknown, configurationTarget?: boolean | ConfigurationTarget): Thenable<void>;
}

/** ConfigurationTarget 枚举 */
export const enum ConfigurationTarget {
  Global = 1,
  Workspace = 2,
  WorkspaceFolder = 3,
}

/** FileSystem 接口 */
export interface FileSystem {
  readFile(uri: Uri): Thenable<Uint8Array>;
  writeFile(uri: Uri, content: Uint8Array): Thenable<void>;
  delete(uri: Uri, options?: { recursive?: boolean; useTrash?: boolean }): Thenable<void>;
  rename(source: Uri, target: Uri, options?: { overwrite?: boolean }): Thenable<void>;
  stat(uri: Uri): Thenable<FileStat>;
  readDirectory(uri: Uri): Thenable<[string, FileType][]>;
  createDirectory(uri: Uri): Thenable<void>;
}

/** FileStat 接口 */
export interface FileStat {
  type: FileType;
  ctime: number;
  mtime: number;
  size: number;
}

/** FileType 枚举 */
export const enum FileType {
  Unknown = 0,
  File = 1,
  Directory = 2,
  SymbolicLink = 64,
}

// ─── 窗口服务 ────────────────────────────────────────────────────────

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
  registerWebviewViewProvider(viewId: string, provider: WebviewViewProvider, options?: { webviewOptions?: { retainContextWhenHidden?: boolean } }): Disposable;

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

/** WebviewPanel 选项 */
export interface WebviewPanelOptions {
  enableFindWidget?: boolean;
  retainContextWhenHidden?: boolean;
}

/** OutputChannel 接口 */
export interface OutputChannel extends Disposable {
  readonly name: string;
  append(value: string): void;
  appendLine(value: string): void;
  clear(): void;
  show(preserveFocus?: boolean): void;
  show(column?: ViewColumn, preserveFocus?: boolean): void;
  hide(): void;
  dispose(): void;
}

/** StatusBarAlignment 枚举 */
export const enum StatusBarAlignment {
  Left = 1,
  Right = 2,
}

/** StatusBarItem 接口 */
export interface StatusBarItem extends Disposable {
  readonly alignment: StatusBarAlignment;
  readonly priority: number | undefined;
  text: string;
  tooltip: string | undefined;
  color: string | undefined;
  backgroundColor: ThemeColor | undefined;
  command: string | undefined;
  show(): void;
  hide(): void;
  dispose(): void;
}

/** ThemeColor 接口 */
export interface ThemeColor {
  readonly id: string;
}

/** TextEditor 接口 */
export interface TextEditor {
  readonly document: TextDocument;
  readonly selection: Selection;
  readonly selections: readonly Selection[];
  readonly options: TextEditorOptions;
  readonly visibleRanges: readonly Range[];
  edit(callback: (editBuilder: TextEditorEdit) => void): Thenable<boolean>;
  insertSnippet(snippet: SnippetString, location?: Position | Range | readonly Position[] | readonly Range[]): Thenable<boolean>;
  setDecorations(decorationType: TextEditorDecorationType, rangesOrOptions: readonly Range[] | readonly DecorationOptions[]): void;
  revealRange(range: Range, revealType?: TextEditorRevealType): void;
}

/** TextDocument 接口 */
export interface TextDocument {
  readonly uri: Uri;
  readonly fileName: string;
  readonly isUntitled: boolean;
  readonly languageId: string;
  readonly version: number;
  readonly isDirty: boolean;
  readonly isClosed: boolean;
  save(): Thenable<boolean>;
  getText(range?: Range): string;
  offsetAt(position: Position): number;
  positionAt(offset: number): Position;
  getWordRangeAtPosition(position: Position, regex?: RegExp): Range | undefined;
  validateRange(range: Range): Range;
  validatePosition(position: Position): Position;
  readonly lineCount: number;
  lineAt(line: number): TextLine;
  lineAt(position: Position): TextLine;
}

/** TextLine 接口 */
export interface TextLine {
  readonly lineNumber: number;
  readonly text: string;
  readonly range: Range;
  readonly rangeIncludingLineBreak: Range;
  readonly firstNonWhitespaceCharacterIndex: number;
  readonly isEmptyOrWhitespace: boolean;
}

/** Position 接口 */
export interface Position {
  readonly line: number;
  readonly character: number;
  isBefore(other: Position): boolean;
  isBeforeOrEqual(other: Position): boolean;
  isAfter(other: Position): boolean;
  isAfterOrEqual(other: Position): boolean;
  isEqual(other: Position): boolean;
  compareTo(other: Position): number;
  translate(lineDelta?: number, characterDelta?: number): Position;
  translate(change: { lineDelta?: number; characterDelta?: number }): Position;
  with(line?: number, character?: number): Position;
  with(change: { line?: number; character?: number }): Position;
}

/** Range 接口 */
export interface Range {
  readonly start: Position;
  readonly end: Position;
  readonly isEmpty: boolean;
  readonly isSingleLine: boolean;
  contains(positionOrRange: Position | Range): boolean;
  isEqual(other: Range): boolean;
  intersection(range: Range): Range | undefined;
  union(other: Range): Range;
  with(start?: Position, end?: Position): Range;
  with(change: { start?: Position; end?: Position }): Range;
}

/** Selection 接口 */
export interface Selection extends Range {
  readonly anchor: Position;
  readonly active: Position;
  readonly isReversed: boolean;
}

/** TextEditorOptions 接口 */
export interface TextEditorOptions {
  tabSize: number | string | undefined;
  insertSpaces: boolean | string | undefined;
  cursorStyle: TextEditorCursorStyle | undefined;
  lineNumbers: TextEditorLineNumbersStyle | undefined;
}

/** TextEditorCursorStyle 枚举 */
export const enum TextEditorCursorStyle {
  Line = 1,
  Block = 2,
  Underline = 3,
  LineThin = 4,
  BlockOutline = 5,
  UnderlineThin = 6,
}

/** TextEditorLineNumbersStyle 枚举 */
export const enum TextEditorLineNumbersStyle {
  Off = 0,
  On = 1,
  Relative = 2,
}

/** TextEditorRevealType 枚举 */
export const enum TextEditorRevealType {
  Default = 0,
  InCenter = 1,
  InCenterIfOutsideViewport = 2,
  AtTop = 3,
}

/** TextEditorDecorationType 接口 */
export interface TextEditorDecorationType extends Disposable {
  readonly key: string;
  dispose(): void;
}

/** DecorationOptions 接口 */
export interface DecorationOptions {
  range: Range;
  hoverMessage?: string | MarkdownString;
  renderOptions?: DecorationRenderOptions;
}

/** DecorationRenderOptions 接口 */
export interface DecorationRenderOptions {
  backgroundColor?: string | ThemeColor;
  outline?: string;
  outlineColor?: string | ThemeColor;
  outlineStyle?: string;
  outlineWidth?: string;
  border?: string;
  borderColor?: string | ThemeColor;
  borderRadius?: string;
  borderSpacing?: string;
  borderStyle?: string;
  borderWidth?: string;
  fontStyle?: string;
  fontWeight?: string;
  textDecoration?: string;
  cursor?: string;
  color?: string | ThemeColor;
  opacity?: string;
  letterSpacing?: string;
  gutterIconPath?: string | Uri;
  gutterIconSize?: string;
  overviewRulerColor?: string | ThemeColor;
  before?: ThemableDecorationAttachmentRenderOptions;
  after?: ThemableDecorationAttachmentRenderOptions;
}

/** ThemableDecorationAttachmentRenderOptions 接口 */
export interface ThemableDecorationAttachmentRenderOptions {
  contentText?: string;
  contentIconPath?: string | Uri;
  border?: string;
  borderColor?: string | ThemeColor;
  fontStyle?: string;
  fontWeight?: string;
  textDecoration?: string;
  color?: string | ThemeColor;
  backgroundColor?: string | ThemeColor;
  margin?: string;
  width?: string;
  height?: string;
}

/** MarkdownString 接口 */
export interface MarkdownString {
  readonly value: string;
  readonly isTrusted: boolean;
  readonly supportThemeIcons: boolean;
  appendText(value: string): MarkdownString;
  appendMarkdown(value: string): MarkdownString;
  appendCodeblock(value: string, language?: string): MarkdownString;
}

/** SnippetString 接口 */
export interface SnippetString {
  readonly value: string;
  appendText(value: string): SnippetString;
  appendTabstop(number?: number): SnippetString;
  appendPlaceholder(value: string | ((snippet: SnippetString) => void), number?: number): SnippetString;
  appendChoice(values: readonly string[], number?: number): SnippetString;
  appendVariable(name: string, defaultValue?: string | ((snippet: SnippetString) => void)): SnippetString;
}

// ─── 工作区服务 ──────────────────────────────────────────────────────

/** 工作区服务接口 */
export interface WorkspaceService {
  /** 获取配置 */
  getConfiguration(section?: string, scope?: ConfigurationScope): WorkspaceConfiguration;

  /** 文件系统 */
  readonly fs: FileSystem;

  /** 工作区文件夹 */
  readonly workspaceFolders: readonly WorkspaceFolder[] | undefined;

  /** 工作区文件变化事件 */
  readonly onDidChangeConfiguration: Event<ConfigurationChangeEvent>;

  /** 工作区文件夹变化事件 */
  readonly onDidChangeWorkspaceFolders: Event<WorkspaceFoldersChangeEvent>;
}

/** ConfigurationScope 类型 */
export type ConfigurationScope = Uri | TextDocument | { uri?: Uri; languageId: string } | { uri?: Uri; scheme?: string };

/** ConfigurationChangeEvent 接口 */
export interface ConfigurationChangeEvent {
  affectsConfiguration(section: string, scope?: ConfigurationScope): boolean;
}

/** WorkspaceFolder 接口 */
export interface WorkspaceFolder {
  readonly uri: Uri;
  readonly name: string;
  readonly index: number;
}

/** WorkspaceFoldersChangeEvent 接口 */
export interface WorkspaceFoldersChangeEvent {
  readonly added: readonly WorkspaceFolder[];
  readonly removed: readonly WorkspaceFolder[];
}

// ─── 命令服务 ────────────────────────────────────────────────────────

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

/** TextEditorEdit 接口 */
export interface TextEditorEdit {
  replace(location: Position | Range | Selection, value: string): void;
  insert(location: Position, value: string): void;
  delete(location: Range | Selection): void;
  setEndOfLine(endOfLine: EndOfLine): void;
}

/** EndOfLine 枚举 */
export const enum EndOfLine {
  LF = 1,
  CRLF = 2,
}

// ─── 环境服务 ────────────────────────────────────────────────────────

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

/** Clipboard 接口 */
export interface Clipboard {
  readText(): Thenable<string>;
  writeText(value: string): Thenable<void>;
}

// ─── 扩展服务 ────────────────────────────────────────────────────────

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

  /** 扩展上下文 */
  readonly extensionContext: ExtensionContext;

  /** 获取所有扩展 */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 与 vscode.d.ts 官方签名 Extension<any> 保持一致
  readonly all: readonly Extension<any>[];
}

/** ExtensionContext 接口 */
export interface ExtensionContext {
  readonly subscriptions: { dispose(): unknown }[];
  readonly workspaceState: Memento;
  readonly globalState: Memento;
  readonly secrets: SecretStorage;
  readonly extensionUri: Uri;
  readonly extensionPath: string;
  readonly storageUri: Uri | undefined;
  readonly storagePath: string | undefined;
  readonly globalStorageUri: Uri;
  readonly globalStoragePath: string;
  readonly logUri: Uri;
  readonly logPath: string;
  readonly extensionMode: ExtensionMode;
  readonly environmentVariableCollection: EnvironmentVariableCollection;
}

/** Memento 接口 */
export interface Memento {
  get<T>(key: string): T | undefined;
  get<T>(key: string, defaultValue: T): T;
  update(key: string, value: unknown): Thenable<void>;
  keys(): readonly string[];
}

/** SecretStorage 接口 */
export interface SecretStorage {
  get(key: string): Thenable<string | undefined>;
  store(key: string, value: string): Thenable<void>;
  delete(key: string): Thenable<void>;
  readonly onDidChange: Event<SecretStorageChangeEvent>;
}

/** SecretStorageChangeEvent 接口 */
export interface SecretStorageChangeEvent {
  readonly key: string;
}

/** ExtensionMode 枚举 */
export const enum ExtensionMode {
  Production = 1,
  Development = 2,
  Test = 3,
}

/** EnvironmentVariableCollection 接口 */
export interface EnvironmentVariableCollection extends Disposable {
  readonly persistent: boolean;
  replace(variable: string, value: string): void;
  append(variable: string, value: string): void;
  prepend(variable: string, value: string): void;
  get(variable: string): EnvironmentVariableMutator | undefined;
  forEach(callback: (variable: string, mutator: EnvironmentVariableMutator, collection: EnvironmentVariableCollection) => void, thisArg?: unknown): void;
  delete(variable: string): void;
  clear(): void;
}

/** EnvironmentVariableMutator 接口 */
export interface EnvironmentVariableMutator {
  readonly value: string;
  readonly type: EnvironmentVariableMutatorType;
}

/** EnvironmentVariableMutatorType 枚举 */
export const enum EnvironmentVariableMutatorType {
  Replace = 1,
  Append = 2,
  Prepend = 3,
}

/** Extension 接口 */
export interface Extension<T> {
  readonly id: string;
  readonly extensionUri: Uri;
  readonly extensionPath: string;
  readonly isActive: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 与 vscode.d.ts 官方签名 packageJSON: any 保持一致
  readonly packageJSON: any;
  readonly exports: T | undefined;
  activate(): Thenable<T>;
}

// ─── 诊断服务 ────────────────────────────────────────────────────────

/** 诊断服务接口 */
export interface DiagnosticService {
  /** 获取诊断 */
  getDiagnostics(resource?: Uri): readonly Diagnostic[];
  getDiagnostics(resource: Uri): readonly Diagnostic[];

  /** 诊断变化事件 */
  readonly onDidChangeDiagnostics: Event<DiagnosticChangeEvent>;
}

/** Diagnostic 接口 */
export interface Diagnostic {
  range: Range;
  message: string;
  severity: DiagnosticSeverity;
  source?: string;
  code?: string | number | { value: string | number; target: Uri };
  relatedInformation?: DiagnosticRelatedInformation[];
}

/** DiagnosticSeverity 枚举 */
export const enum DiagnosticSeverity {
  Error = 0,
  Warning = 1,
  Information = 2,
  Hint = 3,
}

/** DiagnosticRelatedInformation 接口 */
export interface DiagnosticRelatedInformation {
  location: { uri: Uri; range: Range };
  message: string;
}

/** DiagnosticChangeEvent 接口 */
export interface DiagnosticChangeEvent {
  readonly uris: readonly Uri[];
}

// ─── 语言服务 ────────────────────────────────────────────────────────

/** 语言服务接口 */
export interface LanguageService {
  /** 注册补全提供者 */
  registerCompletionItemProvider(selector: DocumentSelector, provider: CompletionItemProvider, ...triggerCharacters: string[]): Disposable;

  /** 注册悬停提供者 */
  registerHoverProvider(selector: DocumentSelector, provider: HoverProvider): Disposable;

  /** 注册定义提供者 */
  registerDefinitionProvider(selector: DocumentSelector, provider: DefinitionProvider): Disposable;
}

/** DocumentSelector 类型 */
export type DocumentSelector = DocumentFilter | string | (DocumentFilter | string)[];

/** DocumentFilter 接口 */
export interface DocumentFilter {
  language?: string;
  scheme?: string;
  pattern?: string;
}

/** CompletionItemProvider 接口 */
export interface CompletionItemProvider {
  provideCompletionItems(document: TextDocument, position: Position, token: CancellationToken, context: CompletionContext): ProviderResult<CompletionItem[]>;
  resolveCompletionItem?(item: CompletionItem, token: CancellationToken): ProviderResult<CompletionItem>;
}

/** CompletionContext 接口 */
export interface CompletionContext {
  readonly triggerKind: CompletionTriggerKind;
  readonly triggerCharacter: string | undefined;
}

/** CompletionTriggerKind 枚举 */
export const enum CompletionTriggerKind {
  Invoke = 0,
  TriggerCharacter = 1,
  TriggerForIncompleteCompletions = 2,
}

/** CompletionItem 接口 */
export interface CompletionItem {
  label: string;
  kind?: CompletionItemKind;
  detail?: string;
  documentation?: string | MarkdownString;
  sortText?: string;
  filterText?: string;
  preselect?: boolean;
  insertText?: string | SnippetString;
  range?: Range | { inserting: Range; replacing: Range };
  textEdit?: TextEdit;
  additionalTextEdits?: TextEdit[];
  command?: Command;
  commitCharacters?: string[];
}

/** CompletionItemKind 枚举 */
export const enum CompletionItemKind {
  Method = 0,
  Function = 1,
  Constructor = 2,
  Field = 3,
  Variable = 4,
  Class = 5,
  Interface = 6,
  Module = 7,
  Property = 8,
  Unit = 9,
  Value = 10,
  Enum = 11,
  Keyword = 12,
  Snippet = 13,
  Color = 14,
  File = 15,
  Reference = 16,
  Folder = 17,
  EnumMember = 18,
  Constant = 19,
  Struct = 20,
  Event = 21,
  Operator = 22,
  TypeParameter = 23,
}

/** TextEdit 接口 */
export interface TextEdit {
  range: Range;
  newText: string;
  newEol?: EndOfLine;
}

/** Command 接口 */
export interface Command {
  title: string;
  command: string;
  tooltip?: string;
  arguments?: unknown[];
}

/** HoverProvider 接口 */
export interface HoverProvider {
  provideHover(document: TextDocument, position: Position, token: CancellationToken): ProviderResult<Hover>;
}

/** Hover 接口 */
export interface Hover {
  contents: MarkdownString | MarkdownString[];
  range?: Range;
}

/** DefinitionProvider 接口 */
export interface DefinitionProvider {
  provideDefinition(document: TextDocument, position: Position, token: CancellationToken): ProviderResult<Definition>;
}

/** Definition 类型 */
export type Definition = Location | Location[] | LocationLink[];

/** Location 接口 */
export interface Location {
  uri: Uri;
  range: Range;
}

/** LocationLink 接口 */
export interface LocationLink {
  originSelectionRange?: Range;
  targetUri: Uri;
  targetRange: Range;
  targetSelectionRange?: Range;
}

/** ProviderResult 类型 */
export type ProviderResult<T> = T | undefined | null | Thenable<T | undefined | null>;

// ─── 调试服务 ────────────────────────────────────────────────────────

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

/** DebugSession 接口 */
export interface DebugSession {
  readonly id: string;
  readonly type: string;
  readonly name: string;
  readonly workspaceFolder: WorkspaceFolder | undefined;
  readonly configuration: DebugConfiguration;
  customRequest(command: string, args?: unknown): Thenable<unknown>;
  getDebugProtocolBreakpoint(breakpoint: Breakpoint): Thenable<DebugProtocolBreakpoint | undefined>;
}

/** DebugConfiguration 接口 */
export interface DebugConfiguration {
  type: string;
  name: string;
  request: string;
  [key: string]: unknown;
}

/** DebugSessionCustomEvent 接口 */
export interface DebugSessionCustomEvent {
  readonly session: DebugSession;
  readonly event: string;
  readonly body?: unknown;
}

/** Breakpoint 接口 */
export interface Breakpoint {
  readonly id: string;
  readonly enabled: boolean;
  readonly condition?: string;
  readonly hitCondition?: string;
  readonly logMessage?: string;
}

/** DebugProtocolBreakpoint 接口 */
export interface DebugProtocolBreakpoint {
  readonly id: string;
}

// ─── 任务服务 ────────────────────────────────────────────────────────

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

/** Task 接口 */
export interface Task {
  name: string;
  definition: TaskDefinition;
  scope: TaskScope | WorkspaceFolder;
  source: string;
  execution?: ProcessExecution | ShellExecution;
  problemMatchers: string[];
  isBackground: boolean;
  presentationOptions?: TaskPresentationOptions;
}

/** TaskDefinition 接口 */
export interface TaskDefinition {
  type: string;
  [key: string]: unknown;
}

/** TaskScope 枚举 */
export const enum TaskScope {
  Global = 1,
  Workspace = 2,
}

/** ProcessExecution 接口 */
export interface ProcessExecution {
  process: string;
  args?: string[];
  options?: ProcessExecutionOptions;
}

/** ProcessExecutionOptions 接口 */
export interface ProcessExecutionOptions {
  cwd?: string;
  env?: Record<string, string>;
}

/** ShellExecution 接口 */
export interface ShellExecution {
  command: string | ShellQuotedString;
  args?: (string | ShellQuotedString)[];
  options?: ShellExecutionOptions;
}

/** ShellQuotedString 接口 */
export interface ShellQuotedString {
  value: string;
  quoting: ShellQuoting;
}

/** ShellQuoting 枚举 */
export const enum ShellQuoting {
  Escape = 1,
  Strong = 2,
  Weak = 3,
}

/** ShellExecutionOptions 接口 */
export interface ShellExecutionOptions {
  executable?: string;
  shellArgs?: string[];
  cwd?: string;
  env?: Record<string, string>;
}

/** TaskPresentationOptions 接口 */
export interface TaskPresentationOptions {
  reveal?: TaskRevealKind;
  echo?: boolean;
  focus?: boolean;
  panel?: TaskPanelKind;
  showReuseMessage?: boolean;
  clear?: boolean;
}

/** TaskRevealKind 枚举 */
export const enum TaskRevealKind {
  Always = 1,
  Silent = 2,
  Never = 3,
}

/** TaskPanelKind 枚举 */
export const enum TaskPanelKind {
  Shared = 1,
  Dedicated = 2,
  New = 3,
}

/** TaskExecution 接口 */
export interface TaskExecution {
  readonly task: Task;
  terminate(): void;
}

/** TaskFilter 接口 */
export interface TaskFilter {
  type?: string;
}

/** TaskStartEvent 接口 */
export interface TaskStartEvent {
  readonly execution: TaskExecution;
}

/** TaskEndEvent 接口 */
export interface TaskEndEvent {
  readonly execution: TaskExecution;
}

/** TaskProcessStartEvent 接口 */
export interface TaskProcessStartEvent {
  readonly execution: TaskExecution;
  readonly processId: number;
}

/** TaskProcessEndEvent 接口 */
export interface TaskProcessEndEvent {
  readonly execution: TaskExecution;
  readonly exitCode: number | undefined;
}

// ─── 测试服务 ────────────────────────────────────────────────────────

/** 测试服务接口 */
export interface TestService {
  /** 创建测试控制器 */
  createTestController(id: string, label: string): TestController;
}

/** TestController 接口 */
export interface TestController extends Disposable {
  readonly id: string;
  readonly label: string;
  items: TestItemCollection;
  createRunProfile(label: string, kind: TestRunProfileKind, runHandler: (request: TestRunRequest, token: CancellationToken) => Thenable<void>, isDefault?: boolean): TestRunProfile;
  createTestItem(id: string, label: string, uri?: Uri): TestItem;
  readonly onDidReceiveMessage: Event<TestMessageReceivedEvent>;
  dispose(): void;
}

/** TestRunProfileKind 枚举 */
export const enum TestRunProfileKind {
  Run = 1,
  Debug = 2,
  Coverage = 3,
}

/** TestRunProfile 接口 */
export interface TestRunProfile {
  label: string;
  kind: TestRunProfileKind;
  isDefault: boolean;
  tag?: TestTag;
  runHandler: (request: TestRunRequest, token: CancellationToken) => Thenable<void>;
  dispose(): void;
}

/** TestTag 接口 */
export interface TestTag {
  readonly id: string;
}

/** TestRunRequest 接口 */
export interface TestRunRequest {
  readonly include: readonly TestItem[] | undefined;
  readonly exclude: readonly TestItem[] | undefined;
  readonly profile: TestRunProfile | undefined;
}

/** TestItem 接口 */
export interface TestItem {
  readonly id: string;
  label: string;
  uri?: Uri;
  range?: Range;
  tags: readonly TestTag[];
  children: TestItemCollection;
  parent: TestItem | undefined;
  busy: boolean;
  status?: TestResultState;
  dispose(): void;
}

/** TestItemCollection 接口 */
export interface TestItemCollection {
  readonly size: number;
  replace(items: readonly TestItem[]): void;
  forEach(callback: (item: TestItem) => unknown): void;
  add(item: TestItem): void;
  delete(id: string): void;
  get(id: string): TestItem | undefined;
}

/** TestResultState 枚举 */
export const enum TestResultState {
  Queued = 1,
  Running = 2,
  Passed = 3,
  Failed = 4,
  Skipped = 5,
  Errored = 6,
}

/** TestMessageReceivedEvent 接口 */
export interface TestMessageReceivedEvent {
  readonly message: TestMessage;
}

/** TestMessage 接口 */
export interface TestMessage {
  message: string | MarkdownString;
  expectedOutput?: string;
  actualOutput?: string;
  location?: Location;
}

// ─── 源代码控制服务 ──────────────────────────────────────────────────

/** 源代码控制服务接口 */
export interface SourceControlService {
  /** 创建源代码控制 */
  createSourceControl(id: string, label: string, rootUri?: Uri): SourceControl;
}

/** SourceControl 接口 */
export interface SourceControl extends Disposable {
  readonly id: string;
  readonly label: string;
  readonly rootUri: Uri | undefined;
  readonly statusBarCommands: Command[] | undefined;
  commitTemplate: string;
  acceptInputCommand: Command | undefined;
  readonly inputBox: SourceControlInputBox;
  readonly count: number;
  createResourceGroup(id: string, label: string): SourceControlResourceGroup;
  dispose(): void;
}

/** SourceControlInputBox 接口 */
export interface SourceControlInputBox {
  value: string;
  placeholder: string;
  readonly onDidChange: Event<string>;
}

/** SourceControlResourceGroup 接口 */
export interface SourceControlResourceGroup extends Disposable {
  readonly id: string;
  label: string;
  hideWhenEmpty: boolean;
  resourceStates: SourceControlResourceState[];
  dispose(): void;
}

/** SourceControlResourceState 接口 */
export interface SourceControlResourceState {
  readonly resourceUri: Uri;
  readonly command?: Command;
  readonly decorations?: SourceControlResourceDecorations;
}

/** SourceControlResourceDecorations 接口 */
export interface SourceControlResourceDecorations {
  strikeThrough?: boolean;
  faded?: boolean;
  tooltip?: string;
  light?: SourceControlResourceThemableDecorations;
  dark?: SourceControlResourceThemableDecorations;
}

/** SourceControlResourceThemableDecorations 接口 */
export interface SourceControlResourceThemableDecorations {
  iconPath?: string | Uri;
}

// ─── 综合适配器接口 ──────────────────────────────────────────────────

/**
 * VS Code API 适配器接口。
 *
 * 聚合所有 VS Code 服务接口，提供统一的访问入口。
 * 业务层通过此接口访问 VS Code 功能，实现解耦。
 */
export interface VscodeAdapter {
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
  readonly modal: import('../modalTypes').ModalService;

  /** 设置 Modal 服务的 postMessage 函数 */
  setModalPostMessage(postMessage: (message: unknown) => void): void;

  /** 注册一个 WebView 的 postMessage 函数 */
  registerModalPostMessage(id: string, postMessage: (message: unknown) => void): void;

  /** 注销一个 WebView 的 postMessage 函数 */
  unregisterModalPostMessage(id: string): void;

  /** 处理来自 WebView 的 Modal 结果消息 */
  handleModalResult(message: { type: 'modalResult'; id: string; result: import('../modalTypes').ModalResult }): void;

  /** 设置扩展上下文 */
  setExtensionContext(context: unknown): void;

  /** 创建 URI */
  createUri(scheme: string, authority: string, path: string, query: string, fragment: string): Uri;
  createUri(value: string): Uri;
  file(path: string): Uri;
  joinPath(base: Uri, ...pathSegments: string[]): Uri;
  parse(value: string): Uri;

  /** 创建事件发射器 */
  createEventEmitter<T>(): EventEmitter<T>;
}
