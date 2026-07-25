/**
 * Default models section and title summary prompt modal functions.
 */
export function getDefaultModelsJs(defaultTitleSummaryPrompt: string): string {
  const escapedPrompt = JSON.stringify(defaultTitleSummaryPrompt);
  return `
      var defaultAssistantModelSelect = null;
      var defaultTitleSummaryModelSelect = null;

      function renderDefaultModels() {
        const strings = runtimeState.strings || {};
        dom.defaultAssistantModelLabel.textContent = strings.defaultAssistantModelLabel || '';

        const defaults = (runtimeState.settings && runtimeState.settings.defaultModels) || {};
        const currentRef =
          defaults.assistant && defaults.assistant.providerId && defaults.assistant.modelId
            ? defaults.assistant.providerId + ':' + defaults.assistant.modelId
            : '';
        const invalidRef = runtimeState.invalidDefaultSelection || '';

        // 初始化默认助手模型自定义下拉组件
        if (dom.defaultAssistantModel && window.CustomSelect) {
          var assistantItems = buildModelSelectOptions(invalidRef);
          if (defaultAssistantModelSelect) {
            defaultAssistantModelSelect.setItems(assistantItems);
            defaultAssistantModelSelect.setValue(currentRef || '');
          } else {
            defaultAssistantModelSelect = new CustomSelect(dom.defaultAssistantModel, {
              items: assistantItems,
              value: currentRef || '',
              placeholder: strings.noneOption || 'None',
              onChange: function(value) {
                var parts = (value || '').split(':');
                var providerId = parts[0] || '';
                var modelId = parts.slice(1).join(':') || '';
                vscode.postMessage({ type: 'saveDefaultAssistant', payload: { assistant: value } });
              }
            });
          }
        }

        dom.defaultAssistantModelHelp.textContent = invalidRef ? strings.invalidDefaultModelHint || '' : '';
        dom.defaultAssistantModelHelp.className = invalidRef ? 'help invalid' : 'help';

        // Title summary section
        dom.defaultTitleSummaryModelLabel.textContent = strings.defaultTitleSummaryModelLabel || '';

        const titleSummaryRef =
          defaults.titleSummary && defaults.titleSummary.providerId && defaults.titleSummary.modelId
            ? defaults.titleSummary.providerId + ':' + defaults.titleSummary.modelId
            : '';

        // 初始化标题总结模型自定义下拉组件
        if (dom.defaultTitleSummaryModel && window.CustomSelect) {
          var titleSummaryItems = buildModelSelectOptions('');
          if (defaultTitleSummaryModelSelect) {
            defaultTitleSummaryModelSelect.setItems(titleSummaryItems);
            defaultTitleSummaryModelSelect.setValue(titleSummaryRef || '');
          } else {
            defaultTitleSummaryModelSelect = new CustomSelect(dom.defaultTitleSummaryModel, {
              items: titleSummaryItems,
              value: titleSummaryRef || '',
              placeholder: strings.noneOption || 'None',
              onChange: function(value) {
                vscode.postMessage({ type: 'saveDefaultTitleSummary', payload: { titleSummary: value } });
              }
            });
          }
        }

        dom.defaultTitleSummaryModelHelp.textContent = '';
        dom.defaultTitleSummaryModelHelp.className = 'help';

        // Prompt modal button and labels
        dom.editTitleSummaryPromptBtn.textContent = strings.editTitleSummaryPromptAction || '';
        dom.titleSummaryPromptModalTitle.textContent = strings.titleSummaryPromptModalTitle || '';
        dom.titleSummaryPromptModalDescription.textContent = strings.titleSummaryPromptModalDescription || '';
        dom.cancelTitleSummaryPromptBtn.textContent = strings.cancelAction || 'Cancel';
        dom.resetTitleSummaryPromptBtn.textContent = strings.resetToDefaultAction || 'Reset to Default';
        dom.saveTitleSummaryPromptBtn.textContent = strings.saveAction || 'Save';
      }

      // Title summary prompt modal
      function openTitleSummaryPromptModal() {
        const defaults = (runtimeState.settings && runtimeState.settings.defaultModels) || {};
        dom.titleSummaryPromptModalTextarea.value = defaults.titleSummaryPrompt || ${escapedPrompt};
        openModal(dom.titleSummaryPromptModal, dom.titleSummaryPromptModalTextarea);
      }

      function closeTitleSummaryPromptModal() {
        closeModal(dom.titleSummaryPromptModal);
      }
`;
}
