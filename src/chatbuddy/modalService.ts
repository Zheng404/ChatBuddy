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
  public async showQuickPick<T extends { label: string; description?: string; value: string; icon?: string }>(
    items: T[],
    options?: {
      title?: string;
      message?: string;
      placeholder?: string;
      canSelectMany?: boolean;
      /** 选择后立即确认，无需点击 OK 按钮 */
      autoConfirm?: boolean;
      /** 指定在哪个 WebView 中显示 */
      targetView?: string;
    }
  ): Promise<T | T[] | undefined> {
    // 将 items 转换为 Modal 选项
    const modalOptions: ModalOptions = {
      title: options?.title || 'Select',
      message: options?.message || '',
      type: 'question',
      // autoConfirm 模式下不显示按钮
      buttons: options?.autoConfirm ? [] : [MODAL_BUTTONS.OK, MODAL_BUTTONS.CANCEL],
      modal: true,
      showClose: true,
      autoConfirm: options?.autoConfirm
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
            value: item.value,
            icon: item.icon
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
