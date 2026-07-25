/**
 * Modal 服务接口和类型定义。
 *
 * 用于在 WebView 中显示自定义模态框，替代 VS Code 原生弹窗。
 */

// ─── Modal 类型 ──────────────────────────────────────────────────────

/** Modal 按钮类型 */
export type ModalButtonType = 'primary' | 'secondary' | 'danger' | 'ghost';

/** Modal 按钮定义 */
export interface ModalButton {
  /** 按钮文本 */
  label: string;
  /** 按钮类型 */
  type?: ModalButtonType;
  /** 按钮值（点击后返回） */
  value: string;
  /** 是否为默认按钮（Enter 键触发） */
  isDefault?: boolean;
  /** 是否为关闭按钮（Escape 键触发） */
  isClose?: boolean;
}

/** 输入框验证规则 */
export interface ModalInputValidation {
  /** 是否必填 */
  required?: boolean;
  /** 最小长度 */
  minLength?: number;
  /** 最大长度 */
  maxLength?: number;
  /** 正则表达式（字符串形式） */
  pattern?: string;
  /** 正则表达式匹配失败时的错误消息 */
  patternMessage?: string;
  /** 自定义验证函数名称（需要在 WebView 端注册） */
  customValidator?: string;
}

/** Modal 输入框定义 */
export interface ModalInput {
  /** 输入框标签 */
  label: string;
  /** 输入框占位符 */
  placeholder?: string;
  /** 默认值 */
  defaultValue?: string;
  /** 是否为密码输入框 */
  password?: boolean;
  /** 验证规则（可序列化） */
  validation?: ModalInputValidation;
}

/** Modal 选项 */
export interface ModalOptions {
  /** Modal 标题 */
  title: string;
  /** Modal 消息内容 */
  message: string;
  /** Modal 类型（影响图标和颜色） */
  type?: 'info' | 'warning' | 'error' | 'question';
  /** 按钮列表 */
  buttons?: ModalButton[];
  /** 输入框列表（用于输入 Modal） */
  inputs?: ModalInput[];
  /** 选择列表（用于选择 Modal） */
  items?: Array<{ label: string; description?: string; value: string; icon?: string }>;
  /** 是否支持多选 */
  canSelectMany?: boolean;
  /** 选择后立即确认，无需点击 OK 按钮 */
  autoConfirm?: boolean;
  /** 是否显示关闭按钮 */
  showClose?: boolean;
  /** 是否为模态（点击遮罩不关闭） */
  modal?: boolean;
  /** 自定义 CSS 类名 */
  className?: string;
}

/** Modal 结果 */
export interface ModalResult {
  /** 点击的按钮值 */
  button?: string;
  /** 输入框的值 */
  values?: string[];
  /** 是否通过关闭按钮关闭 */
  closed?: boolean;
}

// ─── Modal 服务接口 ──────────────────────────────────────────────────

/**
 * Modal 服务接口。
 *
 * 提供在 WebView 中显示自定义模态框的能力。
 */
export interface ModalService {
  /**
   * 显示确认对话框
   * @param message - 确认消息
   * @param options - 可选选项
   * @returns 用户点击的按钮值
   */
  showConfirm(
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
  ): Promise<string | undefined>;

  /**
   * 显示警告确认对话框
   * @param message - 警告消息
   * @param options - 可选选项
   * @returns 用户点击的按钮值
   */
  showWarningConfirm(
    message: string,
    options?: {
      title?: string;
      confirmLabel?: string;
      cancelLabel?: string;
      modal?: boolean;
      /** 指定在哪个 WebView 中显示 */
      targetView?: string;
    }
  ): Promise<string | undefined>;

  /**
   * 显示输入对话框
   * @param options - 输入选项
   * @returns 用户输入的值，取消则返回 undefined
   */
  showInput(
    options: {
      title?: string;
      message?: string;
      label: string;
      placeholder?: string;
      defaultValue?: string;
      password?: boolean;
      validation?: ModalInputValidation;
      confirmLabel?: string;
      cancelLabel?: string;
      /** 指定在哪个 WebView 中显示 */
      targetView?: string;
    }
  ): Promise<string | undefined>;

  /**
   * 显示选择对话框
   * @param items - 选项列表
   * @param options - 可选选项
   * @returns 用户选择的值
   */
  showQuickPick<T extends { label: string; description?: string; value: string }>(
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
  ): Promise<T | T[] | undefined>;

  /**
   * 显示自定义 Modal
   * @param options - Modal 选项
   * @param targetView - 指定在哪个 WebView 中显示
   * @returns Modal 结果
   */
  showModal(options: ModalOptions, targetView?: string): Promise<ModalResult>;
}

// ─── 预定义按钮 ──────────────────────────────────────────────────────

/** 预定义的确认按钮 */
export const MODAL_BUTTONS = {
  OK: { label: 'OK', value: 'ok', type: 'primary' as ModalButtonType, isDefault: true },
  CANCEL: { label: 'Cancel', value: 'cancel', type: 'ghost' as ModalButtonType, isClose: true },
  YES: { label: 'Yes', value: 'yes', type: 'primary' as ModalButtonType, isDefault: true },
  NO: { label: 'No', value: 'no', type: 'ghost' as ModalButtonType, isClose: true },
  CONFIRM: { label: 'Confirm', value: 'confirm', type: 'primary' as ModalButtonType, isDefault: true },
  DELETE: { label: 'Delete', value: 'delete', type: 'danger' as ModalButtonType },
  SAVE: { label: 'Save', value: 'save', type: 'primary' as ModalButtonType, isDefault: true },
  DISCARD: { label: 'Discard', value: 'discard', type: 'danger' as ModalButtonType },
  CLOSE: { label: 'Close', value: 'close', type: 'ghost' as ModalButtonType, isClose: true },
} as const;

// ─── 工具函数 ────────────────────────────────────────────────────────

/**
 * 创建确认 Modal 选项
 */
export function createConfirmOptions(
  message: string,
  options?: {
    title?: string;
    type?: 'info' | 'warning' | 'error' | 'question';
    confirmLabel?: string;
    cancelLabel?: string;
    modal?: boolean;
  }
): ModalOptions {
  return {
    title: options?.title || 'Confirm',
    message,
    type: options?.type || 'question',
    buttons: [
      { ...MODAL_BUTTONS.CONFIRM, label: options?.confirmLabel || MODAL_BUTTONS.CONFIRM.label },
      { ...MODAL_BUTTONS.CANCEL, label: options?.cancelLabel || MODAL_BUTTONS.CANCEL.label }
    ],
    modal: options?.modal ?? true,
    showClose: true
  };
}

/**
 * 创建警告确认 Modal 选项
 */
export function createWarningConfirmOptions(
  message: string,
  options?: {
    title?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    modal?: boolean;
  }
): ModalOptions {
  return {
    title: options?.title || 'Warning',
    message,
    type: 'warning',
    buttons: [
      { ...MODAL_BUTTONS.CONFIRM, label: options?.confirmLabel || MODAL_BUTTONS.DELETE.label },
      { ...MODAL_BUTTONS.CANCEL, label: options?.cancelLabel || MODAL_BUTTONS.CANCEL.label }
    ],
    modal: options?.modal ?? true,
    showClose: true
  };
}

/**
 * 创建输入 Modal 选项
 */
export function createInputOptions(
  options: {
    title?: string;
    message?: string;
    label: string;
    placeholder?: string;
    defaultValue?: string;
    password?: boolean;
    validation?: ModalInputValidation;
    confirmLabel?: string;
    cancelLabel?: string;
  }
): ModalOptions {
  return {
    title: options.title || 'Input',
    message: options.message || '',
    type: 'question',
    inputs: [
      {
        label: options.label,
        placeholder: options.placeholder,
        defaultValue: options.defaultValue,
        password: options.password,
        validation: options.validation
      }
    ],
    buttons: [
      { ...MODAL_BUTTONS.OK, label: options.confirmLabel || MODAL_BUTTONS.OK.label },
      { ...MODAL_BUTTONS.CANCEL, label: options.cancelLabel || MODAL_BUTTONS.CANCEL.label }
    ],
    modal: true,
    showClose: true
  };
}

/**
 * 创建选择 Modal 选项
 */
export function createQuickPickOptions<T extends { label: string; description?: string; value: string }>(
  items: T[],
  options?: {
    title?: string;
    message?: string;
    placeholder?: string;
    canSelectMany?: boolean;
  }
): ModalOptions {
  return {
    title: options?.title || 'Select',
    message: options?.message || '',
    type: 'question',
    items: items.map(item => ({
      label: item.label,
      description: item.description,
      value: item.value
    })),
    canSelectMany: options?.canSelectMany,
    buttons: [
      MODAL_BUTTONS.OK,
      MODAL_BUTTONS.CANCEL
    ],
    modal: true,
    showClose: true
  };
}
