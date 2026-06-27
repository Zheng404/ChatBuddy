/**
 * Modal 服务实现。
 *
 * 通过 WebView 的 postMessage 机制显示自定义模态框。
 */

import type {
  ModalService,
  ModalOptions,
  ModalResult
} from './modalTypes';
import {
  createConfirmOptions,
  createWarningConfirmOptions,
  createInputOptions,
  MODAL_BUTTONS
} from './modalTypes';

// ─── Modal 消息类型 ──────────────────────────────────────────────────

/** 显示 Modal 消息 */
export interface ShowModalMessage {
  type: 'showModal';
  id: string;
  options: ModalOptions;
}

/** Modal 结果消息 */
export interface ModalResultMessage {
  type: 'modalResult';
  id: string;
  result: ModalResult;
}

/** 隐藏 Modal 消息 */
export interface HideModalMessage {
  type: 'hideModal';
  id: string;
}

// ─── Modal 服务实现 ──────────────────────────────────────────────────

/**
 * Modal 服务实现。
 *
 * 通过 WebView 的 postMessage 机制显示自定义模态框，
 * 并等待用户交互结果。
 *
 * 支持多个 WebView：聊天面板、侧边栏、设置中心等。
 */
export class ModalServiceImpl implements ModalService {
  private readonly pendingModals = new Map<string, {
    resolve: (result: ModalResult) => void;
    reject: (error: Error) => void;
    timeoutId: ReturnType<typeof setTimeout>;
  }>();
  private idCounter = 0;
  private readonly postMessageFunctions = new Map<string, (message: unknown) => void>();

  /** Modal 超时时间（60 秒） */
  private static readonly MODAL_TIMEOUT_MS = 60_000;

  constructor(
    private readonly defaultPostMessage: (message: unknown) => void
  ) {}

  /**
   * 注册一个 WebView 的 postMessage 函数
   */
  public registerPostMessage(id: string, postMessage: (message: unknown) => void): void {
    this.postMessageFunctions.set(id, postMessage);
  }

  /**
   * 注销一个 WebView 的 postMessage 函数
   */
  public unregisterPostMessage(id: string): void {
    this.postMessageFunctions.delete(id);
  }

  /**
   * 清理所有 pending modals（WebView 销毁时调用）
   */
  public rejectAll(): void {
    for (const [_id, pending] of this.pendingModals) {
      clearTimeout(pending.timeoutId);
      pending.resolve({ button: 'cancel', values: [], closed: true });
    }
    this.pendingModals.clear();
  }

  /**
   * 获取指定 WebView 的 postMessage 函数
   */
  public getPostMessage(id?: string): (message: unknown) => void {
    if (id && this.postMessageFunctions.has(id)) {
      return this.postMessageFunctions.get(id)!;
    }
    return this.defaultPostMessage;
  }

  /**
   * 处理来自 WebView 的 Modal 结果消息
   */
  public handleModalResult(message: ModalResultMessage): void {
    const pending = this.pendingModals.get(message.id);
    if (pending) {
      clearTimeout(pending.timeoutId);
      this.pendingModals.delete(message.id);
      pending.resolve(message.result);
    }
  }

  /**
   * 显示确认对话框
   * @returns 用户点击确认按钮返回 'confirm'，取消返回 undefined
   */
  public async showConfirm(
    message: string,
    options?: {
      title?: string;
      confirmLabel?: string;
      cancelLabel?: string;
      type?: 'info' | 'warning' | 'error' | 'question';
      modal?: boolean;
      /** 指定在哪个 WebView 中显示 */
      targetView?: string;
    }
  ): Promise<string | undefined> {
    const modalOptions = createConfirmOptions(message, options);
    const result = await this.showModal(modalOptions, options?.targetView);
    // 统一返回语义：确认按钮返回 'confirm'，其他返回 undefined
    return result.button === 'confirm' || result.button === 'ok' ? 'confirm' : undefined;
  }

  /**
   * 显示警告确认对话框
   * @returns 用户点击确认按钮返回 'confirm'，取消返回 undefined
   */
  public async showWarningConfirm(
    message: string,
    options?: {
      title?: string;
      confirmLabel?: string;
      cancelLabel?: string;
      modal?: boolean;
      /** 指定在哪个 WebView 中显示 */
      targetView?: string;
    }
  ): Promise<string | undefined> {
    const modalOptions = createWarningConfirmOptions(message, options);
    const result = await this.showModal(modalOptions, options?.targetView);
    // 统一返回语义：确认按钮返回 'confirm'，其他返回 undefined
    return result.button === 'confirm' || result.button === 'ok' ? 'confirm' : undefined;
  }

  /**
   * 显示输入对话框
   */
  public async showInput(
    options: {
      title?: string;
      message?: string;
      label: string;
      placeholder?: string;
      defaultValue?: string;
      password?: boolean;
      validation?: import('./modalTypes').ModalInputValidation;
      confirmLabel?: string;
      cancelLabel?: string;
      /** 指定在哪个 WebView 中显示 */
      targetView?: string;
    }
  ): Promise<string | undefined> {
    const modalOptions = createInputOptions(options);
    const result = await this.showModal(modalOptions, options.targetView);
    if (result.button !== 'ok' || !result.values?.length) {
      return undefined;
    }
    return result.values[0];
  }

  /**
   * 显示选择对话框
   */
  public async showQuickPick<T extends { label: string; description?: string; value: string }>(
    items: T[],
    options?: {
      title?: string;
      message?: string;
      placeholder?: string;
      canSelectMany?: boolean;
      /** 指定在哪个 WebView 中显示 */
      targetView?: string;
    }
  ): Promise<T | T[] | undefined> {
    // 将 items 转换为 Modal 选项
    const modalOptions: ModalOptions = {
      title: options?.title || 'Select',
      message: options?.message || '',
      type: 'question',
      buttons: [
        MODAL_BUTTONS.OK,
        MODAL_BUTTONS.CANCEL
      ],
      modal: true,
      showClose: true
    };

    // 发送消息到 WebView 显示选择列表
    const id = this.generateId();
    const resultPromise = new Promise<ModalResult>((resolve, reject) => {
      // 超时自动清理，防止内存泄漏
      const timeoutId = setTimeout(() => {
        this.pendingModals.delete(id);
        resolve({ button: 'cancel', values: [], closed: true });
      }, ModalServiceImpl.MODAL_TIMEOUT_MS);

      this.pendingModals.set(id, { resolve, reject, timeoutId });
      const postMessage = this.getPostMessage(options?.targetView);
      postMessage({
        type: 'showModal',
        id,
        options: {
          ...modalOptions,
          // 添加 items 到 options 中
          items: items.map(item => ({
            label: item.label,
            description: item.description,
            value: item.value
          })),
          canSelectMany: options?.canSelectMany
        }
      });
    });

    const result = await resultPromise;
    if (result.button !== 'ok') {
      return undefined;
    }

    // 从 result.values 中获取选中的值
    if (!result.values?.length) {
      return undefined;
    }

    const selectedItems = items.filter(item => result.values!.includes(item.value));
    return options?.canSelectMany ? selectedItems : selectedItems[0];
  }

  /**
   * 显示自定义 Modal
   */
  public async showModal(options: ModalOptions, targetView?: string): Promise<ModalResult> {
    const id = this.generateId();
    const resultPromise = new Promise<ModalResult>((resolve, reject) => {
      // 超时自动清理，防止内存泄漏
      const timeoutId = setTimeout(() => {
        this.pendingModals.delete(id);
        resolve({ button: 'cancel', values: [], closed: true });
      }, ModalServiceImpl.MODAL_TIMEOUT_MS);

      this.pendingModals.set(id, { resolve, reject, timeoutId });
      const postMessage = this.getPostMessage(targetView);
      postMessage({
        type: 'showModal',
        id,
        options
      });
    });

    return resultPromise;
  }

  /**
   * 生成唯一 ID
   */
  private generateId(): string {
    return `modal-${++this.idCounter}-${Date.now()}`;
  }
}

// ─── 兼容性工具函数 ──────────────────────────────────────────────────

/**
 * 创建兼容 VS Code API 的 showWarningMessage 函数
 */
export function createCompatShowWarningMessage(
  modalService: ModalService
): typeof import('vscode').window.showWarningMessage {
  return async function showWarningMessage(
    message: string,
    ...args: any[]
  ): Promise<any> {
    // 解析参数
    let options: { modal?: boolean } = {};
    let items: string[] = [];

    if (args.length > 0) {
      if (typeof args[0] === 'object' && args[0] !== null && 'modal' in args[0]) {
        options = args[0];
        items = args.slice(1);
      } else {
        items = args;
      }
    }

    // 如果只有一个按钮，直接返回确认结果
    if (items.length <= 1) {
      const result = await modalService.showConfirm(message, {
        type: 'warning',
        confirmLabel: items[0] || 'OK',
        cancelLabel: items.length > 0 ? undefined : 'Cancel',
        modal: options.modal
      });
      return result;
    }

    // 多个按钮时，显示选择对话框
    const pickItems = items.map((item) => ({
      label: item,
      value: item
    }));

    const result = await modalService.showQuickPick(pickItems, {
      title: 'Warning',
      message,
      canSelectMany: false
    });

    return result ? (result as any).value : undefined;
  };
}

/**
 * 创建兼容 VS Code API 的 showInputBox 函数
 */
export function createCompatShowInputBox(
  modalService: ModalService
): typeof import('vscode').window.showInputBox {
  return async function showInputBox(
    options?: any,
    _token?: any
  ): Promise<string | undefined> {
    return modalService.showInput({
      title: options?.prompt,
      label: options?.prompt || 'Input',
      placeholder: options?.placeHolder,
      defaultValue: options?.value,
      password: options?.password
      // 注意: validateInput 函数无法序列化，兼容模式下不支持自定义验证
    });
  };
}

/**
 * 创建兼容 VS Code API 的 showQuickPick 函数
 */
export function createCompatShowQuickPick(
  modalService: ModalService
): typeof import('vscode').window.showQuickPick {
  return async function showQuickPick(
    items: any,
    options?: any,
    _token?: any
  ): Promise<any> {
    // 如果 items 是 Promise，等待它
    const resolvedItems = await items;

    // 转换为标准格式
    const pickItems = resolvedItems.map((item: any) => ({
      label: typeof item === 'string' ? item : item.label,
      description: typeof item === 'string' ? undefined : item.description,
      value: typeof item === 'string' ? item : (item.value || item.label)
    }));

    const result = await modalService.showQuickPick(pickItems, {
      title: options?.title,
      message: options?.placeHolder,
      canSelectMany: options?.canSelectMany
    });

    return result;
  };
}

// ─── 后备 Modal 服务 ──────────────────────────────────────────────────

/**
 * 后备 Modal 服务实现。
 *
 * 当没有活动的 WebView 面板时，使用 VS Code 原生弹窗作为后备。
 */
export class FallbackModalService implements ModalService {
  constructor(private readonly vscodeWindow: any) {}

  async showConfirm(
    message: string,
    options?: {
      title?: string;
      confirmLabel?: string;
      cancelLabel?: string;
      type?: 'info' | 'warning' | 'error' | 'question';
      modal?: boolean;
    }
  ): Promise<string | undefined> {
    const confirmLabel = options?.confirmLabel || 'OK';
    const cancelLabel = options?.cancelLabel || 'Cancel';

    let result: string | undefined;
    if (options?.type === 'warning' || options?.type === 'error') {
      result = await this.vscodeWindow.showWarningMessage(
        message,
        { modal: options?.modal ?? true },
        confirmLabel,
        cancelLabel
      );
    } else {
      result = await this.vscodeWindow.showInformationMessage(
        message,
        confirmLabel,
        cancelLabel
      );
    }

    return result === confirmLabel ? 'confirm' : undefined;
  }

  async showWarningConfirm(
    message: string,
    options?: {
      title?: string;
      confirmLabel?: string;
      cancelLabel?: string;
      modal?: boolean;
    }
  ): Promise<string | undefined> {
    return this.showConfirm(message, { ...options, type: 'warning' });
  }

  async showInput(
    options: {
      title?: string;
      message?: string;
      label: string;
      placeholder?: string;
      defaultValue?: string;
      password?: boolean;
      validation?: import('./modalTypes').ModalInputValidation;
      confirmLabel?: string;
      cancelLabel?: string;
    }
  ): Promise<string | undefined> {
    const result = await this.vscodeWindow.showInputBox({
      prompt: options.label,
      placeHolder: options.placeholder,
      value: options.defaultValue,
      password: options.password,
      ignoreFocusOut: true
    });
    return result || undefined;
  }

  async showQuickPick<T extends { label: string; description?: string; value: string }>(
    items: T[],
    options?: {
      title?: string;
      message?: string;
      placeholder?: string;
      canSelectMany?: boolean;
    }
  ): Promise<T | T[] | undefined> {
    const quickPickItems = items.map(item => ({
      label: item.label,
      description: item.description,
      item: item
    }));

    const result = await this.vscodeWindow.showQuickPick(quickPickItems, {
      title: options?.title,
      placeHolder: options?.message || options?.placeholder,
      ignoreFocusOut: true
    });

    if (!result) {
      return undefined;
    }

    return result.item;
  }

  async showModal(options: import('./modalTypes').ModalOptions): Promise<import('./modalTypes').ModalResult> {
    // 对于自定义 Modal，使用 showConfirm 作为后备
    const button = await this.showConfirm(options.message, {
      title: options.title,
      type: options.type,
      confirmLabel: options.buttons?.[0]?.label || 'OK',
      cancelLabel: options.buttons?.[1]?.label || 'Cancel',
      modal: options.modal
    });

    return {
      button: button ? 'ok' : 'cancel',
      values: [],
      closed: !button
    };
  }
}
