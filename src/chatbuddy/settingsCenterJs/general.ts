/**
 * General settings section rendering functions.
 */
export function getGeneralJs(): string {
  return `
      // 自定义下拉组件实例
      var localeSelect = null;
      var sendShortcutSelect = null;
      var chatTabModeSelect = null;
      var timeoutSelect = null;

      function renderGeneralText() {
        const strings = runtimeState.strings || {};
        dom.languageSectionTitle.textContent = strings.languageSection || '';

        dom.languageHelp.textContent = strings.languageHelp || '';
        dom.sendShortcutSectionTitle.textContent = strings.sendShortcutSection || '';

        dom.sendShortcutHelp.textContent = strings.sendShortcutHelp || '';
        dom.chatTabModeSectionTitle.textContent = strings.chatTabModeSection || '';

        dom.chatTabModeHelp.textContent = strings.chatTabModeHelp || '';
        dom.timeoutSectionTitle.textContent = strings.timeoutSection || '';
      }

      function initCustomSelects() {
        const settings = runtimeState.settings || {};
        const strings = runtimeState.strings || {};

        // 语言选择
        if (dom.locale && window.CustomSelect) {
          localeSelect = new CustomSelect(dom.locale, {
            items: (runtimeState.languageOptions || []).map(function(opt) {
              return { value: opt.value, label: opt.label };
            }),
            value: settings.locale || 'auto',
            placeholder: strings.selectLanguagePlaceholder || 'Select language...',
            onChange: function(value) {
              vscode.postMessage({ type: 'saveLocale', payload: { locale: value } });
            }
          });
        }

        // 发送快捷键选择
        if (dom.sendShortcut && window.CustomSelect) {
          sendShortcutSelect = new CustomSelect(dom.sendShortcut, {
            items: (runtimeState.sendShortcutOptions || []).map(function(opt) {
              return { value: opt.value, label: opt.label };
            }),
            value: settings.sendShortcut || 'enter',
            placeholder: strings.selectShortcutPlaceholder || 'Select shortcut...',
            onChange: function(value) {
              vscode.postMessage({ type: 'saveSendShortcut', payload: { sendShortcut: value } });
            }
          });
        }

        // 聊天标签页模式选择
        if (dom.chatTabMode && window.CustomSelect) {
          chatTabModeSelect = new CustomSelect(dom.chatTabMode, {
            items: (runtimeState.chatTabModeOptions || []).map(function(opt) {
              return { value: opt.value, label: opt.label };
            }),
            value: settings.chatTabMode || 'single',
            placeholder: strings.selectModePlaceholder || 'Select mode...',
            onChange: function(value) {
              vscode.postMessage({ type: 'saveChatTabMode', payload: { chatTabMode: value } });
            }
          });
        }

        // 超时选择
        if (dom.timeout && window.CustomSelect) {
          timeoutSelect = new CustomSelect(dom.timeout, {
            items: (runtimeState.timeoutOptions || []).map(function(opt) {
              return { value: opt.value, label: opt.label };
            }),
            value: String(settings.timeoutMs ?? 0),
            placeholder: strings.selectTimeoutPlaceholder || 'Select timeout...',
            onChange: function(value) {
              vscode.postMessage({ type: 'saveTimeout', payload: { timeoutMs: parseInt(value, 10) || 0 } });
            }
          });
        }
      }

      function renderGeneralValues() {
        const settings = runtimeState.settings || {};

        // 如果自定义下拉组件已初始化，更新值
        if (localeSelect) {
          localeSelect.setItems((runtimeState.languageOptions || []).map(function(opt) {
            return { value: opt.value, label: opt.label };
          }));
          localeSelect.setValue(settings.locale || 'auto');
        }

        if (sendShortcutSelect) {
          sendShortcutSelect.setItems((runtimeState.sendShortcutOptions || []).map(function(opt) {
            return { value: opt.value, label: opt.label };
          }));
          sendShortcutSelect.setValue(settings.sendShortcut || 'enter');
        }

        if (chatTabModeSelect) {
          chatTabModeSelect.setItems((runtimeState.chatTabModeOptions || []).map(function(opt) {
            return { value: opt.value, label: opt.label };
          }));
          chatTabModeSelect.setValue(settings.chatTabMode || 'single');
        }

        if (timeoutSelect) {
          timeoutSelect.setItems((runtimeState.timeoutOptions || []).map(function(opt) {
            return { value: opt.value, label: opt.label };
          }));
          timeoutSelect.setValue(String(settings.timeoutMs ?? 0));
        }
      }
`;
}
