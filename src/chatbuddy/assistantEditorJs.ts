/**
 * 助手编辑器 WebView JavaScript 脚本。
 *
 * 从 assistantEditorPanel 的 getHtml 方法中提取的客户端 JS。
 */
import { TOAST_CONTAINER_HTML, getToastScript } from './webviewShared';
import { getHtmlEscaperScript } from './utils';

export function getAssistantEditorHtmlBody(): string {
  return `    <div class="shell">
      <div class="hero">
        <div>
          <h1 class="hero-title" id="title"></h1>
          <div class="hero-copy" id="description"></div>
        </div>
        <div class="hero-actions">
          <button class="btn-primary" id="saveBtn" type="button"></button>
          <button class="btn-secondary" id="saveAsTemplateBtn" type="button"></button>
          <button class="btn-secondary" id="exportBtn" type="button"></button>
          <button class="btn-secondary" id="importBtn" type="button"></button>
        </div>
      </div>

      <div class="grid">
        <section class="section">
          <h2 class="section-title" id="baseSectionTitle"></h2>
          <div class="field-grid">
            <div class="field">
              <label for="name" id="nameLabel"></label>
              <input id="name" type="text" />
            </div>
            <div class="field">
              <label id="avatarLabel"></label>
              <div class="avatar-picker">
                <div class="avatar-preview" id="avatarPreview">
                  <span class="avatar-preview-icon codicon" id="avatarPreviewIcon"></span>
                  <span class="avatar-preview-text" id="avatarPreviewText"></span>
                </div>
                <button id="avatarSelectBtn" class="btn-secondary" type="button"></button>
              </div>
              <input id="avatar" type="hidden" />
            </div>
            <div class="field full">
              <label for="groupId" id="groupLabel"></label>
              <div class="custom-select" id="groupId"></div>
            </div>
            <div class="field full">
              <label for="note" id="noteLabel"></label>
              <textarea id="note" class="note-textarea"></textarea>
            </div>
          </div>
        </section>

        <section class="section">
          <h2 class="section-title" id="modelSectionTitle"></h2>
          <div class="field-grid">
            <div class="field full">
              <label for="modelRef" id="modelLabel"></label>
              <div class="custom-select" id="modelRef"></div>
              <label class="custom-toggle streaming-toggle" style="margin-top:8px">
                <input id="streaming" type="checkbox" class="custom-toggle-input" />
                <span class="custom-toggle-track"><span class="custom-toggle-thumb"></span></span>
                <span id="streamingLabel" class="custom-toggle-label"></span>
              </label>
            </div>
            <div class="field full">
              <label for="failoverModelRefs" id="failoverModelsLabel"></label>
              <div class="custom-select" id="failoverModelSelect"></div>
              <input id="failoverModelRefs" type="hidden" />
              <label class="custom-toggle streaming-toggle" style="margin-top:8px">
                <input id="failoverStreaming" type="checkbox" class="custom-toggle-input" />
                <span class="custom-toggle-track"><span class="custom-toggle-thumb"></span></span>
                <span id="failoverStreamingLabel" class="custom-toggle-label"></span>
              </label>
            </div>
          </div>
        </section>

        <section class="section">
          <h2 class="section-title" id="mcpSectionTitle"></h2>
          <div class="field-grid">
            <div class="field full">
              <label id="mcpServersLabel"></label>
              <div class="mcp-server-check-list" id="mcpServerCheckList"></div>
            </div>
          </div>
        </section>

        <section class="section">
          <h2 class="section-title" id="promptSectionTitle"></h2>
          <div class="field-grid">
            <div class="field full">
              <label for="greeting" id="greetingLabel"></label>
              <textarea id="greeting"></textarea>
            </div>
            <div class="field full">
              <label for="systemPrompt" id="promptLabel"></label>
              <textarea id="systemPrompt"></textarea>
            </div>
            <div class="field full">
              <label for="questionPrefix" id="questionPrefixLabel"></label>
              <textarea id="questionPrefix"></textarea>
            </div>
          </div>
        </section>

        <section class="section">
          <h2 class="section-title" id="paramsSectionTitle"></h2>
          <div class="field-grid">
            <div class="field">
              <label for="temperature" id="temperatureLabel"></label>
              <input id="temperature" type="number" min="0" max="2" step="0.1" />
            </div>
            <div class="field">
              <label for="topP" id="topPLabel"></label>
              <input id="topP" type="number" min="0" max="1" step="0.1" />
            </div>
            <div class="field">
              <label for="maxTokens" id="maxTokensLabel"></label>
              <input id="maxTokens" type="number" min="0" max="65535" step="1" />
            </div>
            <div class="field">
              <label for="contextCount" id="contextCountLabel"></label>
              <input id="contextCount" type="number" min="0" step="1" />
            </div>
            <div class="field">
              <label for="presencePenalty" id="presencePenaltyLabel"></label>
              <input id="presencePenalty" type="number" min="-2" max="2" step="0.1" />
            </div>
            <div class="field">
              <label for="frequencyPenalty" id="frequencyPenaltyLabel"></label>
              <input id="frequencyPenalty" type="number" min="-2" max="2" step="0.1" />
            </div>
          </div>
        </section>


      </div>

    </div>
    <div class="modal-backdrop" id="saveAsTemplateOverlay">
      <div class="modal-card">
        <div class="modal-header">
          <span class="modal-title" id="saveAsTemplateTitle"></span>
          <button class="modal-close" id="saveAsTemplateClose" type="button"><span class="codicon codicon-close"></span></button>
        </div>
        <div class="modal-body">
          <div class="save-template-field">
            <label for="saveAsTemplateName" id="saveAsTemplateNameLabel"></label>
            <input type="text" id="saveAsTemplateName" />
          </div>
          <div class="save-template-field">
            <label for="saveAsTemplateDescription" id="saveAsTemplateDescriptionLabel"></label>
            <textarea id="saveAsTemplateDescription" rows="2"></textarea>
          </div>
          <div class="save-template-preview">
            <div id="saveAsTemplatePreviewLabel"></div>
            <pre id="saveAsTemplatePreview"></pre>
          </div>
          <div class="confirm-actions">
            <button class="btn-secondary" id="saveAsTemplateCancelBtn" type="button"></button>
            <button class="btn-primary" id="saveAsTemplateConfirmBtn" type="button"></button>
          </div>
        </div>
      </div>
    </div>
${TOAST_CONTAINER_HTML}`;
}

export function getAssistantEditorJs(): string {
  return `
      const vscode = acquireVsCodeApi();
      const dom = {
        title: document.getElementById('title'),
        description: document.getElementById('description'),
        saveBtn: document.getElementById('saveBtn'),
        baseSectionTitle: document.getElementById('baseSectionTitle'),
        promptSectionTitle: document.getElementById('promptSectionTitle'),
        modelSectionTitle: document.getElementById('modelSectionTitle'),
        mcpSectionTitle: document.getElementById('mcpSectionTitle'),
        paramsSectionTitle: document.getElementById('paramsSectionTitle'),
        nameLabel: document.getElementById('nameLabel'),
        noteLabel: document.getElementById('noteLabel'),
        avatarLabel: document.getElementById('avatarLabel'),
        avatarSelectBtn: document.getElementById('avatarSelectBtn'),
        greetingLabel: document.getElementById('greetingLabel'),
        promptLabel: document.getElementById('promptLabel'),
        questionPrefixLabel: document.getElementById('questionPrefixLabel'),
        groupLabel: document.getElementById('groupLabel'),
        modelLabel: document.getElementById('modelLabel'),
        streamingLabel: document.getElementById('streamingLabel'),
        failoverModelsLabel: document.getElementById('failoverModelsLabel'),
        failoverModelSelect: document.getElementById('failoverModelSelect'),
        failoverModelRefs: document.getElementById('failoverModelRefs'),
        failoverStreamingLabel: document.getElementById('failoverStreamingLabel'),
        mcpServersLabel: document.getElementById('mcpServersLabel'),
        temperatureLabel: document.getElementById('temperatureLabel'),
        topPLabel: document.getElementById('topPLabel'),
        maxTokensLabel: document.getElementById('maxTokensLabel'),
        contextCountLabel: document.getElementById('contextCountLabel'),
        presencePenaltyLabel: document.getElementById('presencePenaltyLabel'),
        frequencyPenaltyLabel: document.getElementById('frequencyPenaltyLabel'),
        name: document.getElementById('name'),
        note: document.getElementById('note'),
        avatar: document.getElementById('avatar'),
        avatarPreviewIcon: document.getElementById('avatarPreviewIcon'),
        avatarPreviewText: document.getElementById('avatarPreviewText'),
        greeting: document.getElementById('greeting'),
        systemPrompt: document.getElementById('systemPrompt'),
        questionPrefix: document.getElementById('questionPrefix'),
        groupId: document.getElementById('groupId'),
        modelRef: document.getElementById('modelRef'),
        streaming: document.getElementById('streaming'),
        failoverStreaming: document.getElementById('failoverStreaming'),
        mcpServerCheckList: document.getElementById('mcpServerCheckList'),
        temperature: document.getElementById('temperature'),
        topP: document.getElementById('topP'),
        maxTokens: document.getElementById('maxTokens'),
        contextCount: document.getElementById('contextCount'),
        presencePenalty: document.getElementById('presencePenalty'),
        frequencyPenalty: document.getElementById('frequencyPenalty'),
        toastStack: document.getElementById('toastStack'),

        saveAsTemplateBtn: document.getElementById('saveAsTemplateBtn'),
        saveAsTemplateOverlay: document.getElementById('saveAsTemplateOverlay'),
        saveAsTemplateTitle: document.getElementById('saveAsTemplateTitle'),
        saveAsTemplateClose: document.getElementById('saveAsTemplateClose'),
        saveAsTemplateName: document.getElementById('saveAsTemplateName'),
        saveAsTemplateNameLabel: document.getElementById('saveAsTemplateNameLabel'),
        saveAsTemplateDescription: document.getElementById('saveAsTemplateDescription'),
        saveAsTemplateDescriptionLabel: document.getElementById('saveAsTemplateDescriptionLabel'),
        saveAsTemplatePreviewLabel: document.getElementById('saveAsTemplatePreviewLabel'),
        saveAsTemplatePreview: document.getElementById('saveAsTemplatePreview'),
        saveAsTemplateCancelBtn: document.getElementById('saveAsTemplateCancelBtn'),
        saveAsTemplateConfirmBtn: document.getElementById('saveAsTemplateConfirmBtn'),
        exportBtn: document.getElementById('exportBtn'),
        importBtn: document.getElementById('importBtn')
      };

      let state = null;
      let lastToastNotice = '';

      var groupSelect = null;
      var modelSelect = null;
      var failoverModelSelect = null;

${getToastScript()}
${getHtmlEscaperScript()}

      function renderText(strings) {
        dom.title.textContent = strings.assistantEditorTitle;
        dom.description.textContent = strings.assistantEditorDescription;
        dom.saveBtn.textContent = strings.assistantSaveAction;
        dom.baseSectionTitle.textContent = strings.assistantBaseSection;
        dom.promptSectionTitle.textContent = strings.assistantPromptSection;
        dom.modelSectionTitle.textContent = strings.assistantModelSection;
        dom.mcpSectionTitle.textContent = strings.assistantMcpSection || 'MCP';
        dom.paramsSectionTitle.textContent = strings.assistantParamsSection;
        dom.nameLabel.textContent = strings.assistantNameLabel;
        dom.noteLabel.textContent = strings.assistantNoteLabel;
        dom.avatarLabel.textContent = strings.assistantAvatarLabel;
        dom.avatarSelectBtn.textContent = strings.assistantAvatarSelectAction;
        dom.greetingLabel.textContent = strings.assistantGreetingLabel;
        dom.promptLabel.textContent = strings.assistantPromptLabel;
        dom.questionPrefixLabel.textContent = strings.assistantQuestionPrefixLabel;
        dom.groupLabel.textContent = strings.assistantGroupLabel;
        dom.modelLabel.textContent = strings.assistantModelLabel;
        dom.streamingLabel.textContent = strings.assistantStreamingLabel;
        dom.failoverModelsLabel.textContent = strings.failoverModelsLabel || 'Failover Models';
        dom.failoverStreamingLabel.textContent = strings.assistantFailoverStreamingLabel || 'Failover Streaming';
        dom.mcpServersLabel.textContent = strings.mcpServersLabel || 'MCP Servers';
        dom.temperatureLabel.textContent = strings.temperatureLabel;
        dom.topPLabel.textContent = strings.topPLabel;
        dom.maxTokensLabel.textContent = strings.maxTokensLabel;
        dom.contextCountLabel.textContent = strings.contextCountLabel;
        dom.presencePenaltyLabel.textContent = strings.presencePenaltyLabel;
        dom.frequencyPenaltyLabel.textContent = strings.frequencyPenaltyLabel;
        dom.saveBtn.title = strings.assistantSaveAction;
        dom.avatarSelectBtn.title = strings.assistantAvatarSelectAction;
        dom.groupId.title = strings.assistantGroupLabel;
        dom.modelRef.title = strings.assistantModelLabel;
        if (dom.saveAsTemplateBtn) {
          dom.saveAsTemplateBtn.textContent = strings.saveAsTemplate || 'Save as Template';
          dom.saveAsTemplateBtn.title = strings.saveAsTemplate || 'Save as Template';
        }
        if (dom.exportBtn) {
          dom.exportBtn.textContent = strings.assistantExportAction || 'Export Assistant';
          dom.exportBtn.title = strings.assistantExportAction || 'Export Assistant';
        }
        if (dom.importBtn) {
          dom.importBtn.textContent = strings.assistantImportAction || 'Import Assistant';
          dom.importBtn.title = strings.assistantImportAction || 'Import Assistant';
        }
        if (dom.saveAsTemplateTitle) { dom.saveAsTemplateTitle.textContent = strings.saveAsTemplateModalTitle || 'Save as Template'; }
        if (dom.saveAsTemplateNameLabel) { dom.saveAsTemplateNameLabel.textContent = strings.templateName || 'Template Name'; }
        if (dom.saveAsTemplateDescriptionLabel) { dom.saveAsTemplateDescriptionLabel.textContent = strings.templateDescription || 'Description (optional)'; }
        if (dom.saveAsTemplatePreviewLabel) { dom.saveAsTemplatePreviewLabel.textContent = strings.saveAsTemplatePreviewLabel || ''; }
        if (dom.saveAsTemplateCancelBtn) { dom.saveAsTemplateCancelBtn.textContent = strings.saveAsTemplateCancel || 'Cancel'; }
        if (dom.saveAsTemplateConfirmBtn) { dom.saveAsTemplateConfirmBtn.textContent = strings.saveAsTemplateConfirm || 'Save'; }
      }

      function renderOptions() {
        const groupItems = (state.groups || []).map((group) => ({ value: group.id || '', label: group.name || '' }));
        if (groupSelect) {
          groupSelect.setItems(groupItems);
        } else if (dom.groupId && window.CustomSelect) {
          groupSelect = new CustomSelect(dom.groupId, {
            items: groupItems,
            value: state.assistant?.groupId || '',
            placeholder: '-',
            onChange: function(value) { state.assistant.groupId = value; }
          });
        }

        const modelItems = (state.models || []).map((model) => ({ value: model.ref || '', label: model.label + (model.metaLabel || '') }));
        if (modelSelect) {
          modelSelect.setItems(modelItems);
        } else if (dom.modelRef && window.CustomSelect) {
          modelSelect = new CustomSelect(dom.modelRef, {
            items: modelItems,
            value: state.assistant?.modelRef || '',
            placeholder: '-',
            searchable: true,
            onChange: function(value) {
              state.assistant.modelRef = value;
              renderFailoverSelect();
            }
          });
        }

        renderFailoverSelect();
        dom.mcpServerCheckList.textContent = '';
        (state.mcpServers || []).forEach((server) => {
          const transportLabel = server.transport === 'streamableHttp'
            ? 'HTTP'
            : server.transport === 'sse'
              ? 'SSE'
              : 'stdio';
          var label = document.createElement('label');
          label.className = 'mcp-server-check-item custom-checkbox';
          var checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.className = 'custom-checkbox-input';
          checkbox.value = server.id || '';
          var mark = document.createElement('span');
          mark.className = 'custom-checkbox-mark';
          var nameSpan = document.createElement('span');
          nameSpan.className = 'custom-checkbox-label';
          nameSpan.textContent = server.name || '';
          var transportSpan = document.createElement('span');
          transportSpan.className = 'mcp-server-transport';
          transportSpan.textContent = transportLabel;
          label.appendChild(checkbox);
          label.appendChild(mark);
          label.appendChild(nameSpan);
          label.appendChild(transportSpan);
          dom.mcpServerCheckList.appendChild(label);
        });
      }

      function ensureModelOption(modelRef) {
        if (!modelRef || !modelSelect) {
          return;
        }
        const items = modelSelect.items || [];
        if (!items.some((item) => item.value === modelRef)) {
          modelSelect.setItems([...items, { value: modelRef, label: modelRef }]);
        }
      }

      function renderFailoverSelect() {
        const primaryRef = modelSelect ? modelSelect.getValue() : (state.assistant?.modelRef || '');
        const failoverItems = [{ value: '', label: '-' }].concat(
          (state.models || [])
            .filter((model) => model.ref !== primaryRef)
            .map((model) => ({ value: model.ref || '', label: model.label + (model.metaLabel || '') }))
        );
        const currentFailoverRef = (state.assistant?.failoverModelRefs || [])[0] || '';
        if (failoverModelSelect) {
          failoverModelSelect.setItems(failoverItems);
        } else if (dom.failoverModelSelect && window.CustomSelect) {
          failoverModelSelect = new CustomSelect(dom.failoverModelSelect, {
            items: failoverItems,
            value: currentFailoverRef,
            placeholder: '-',
            searchable: true,
            onChange: function(value) {
              dom.failoverModelRefs.value = value || '';
            }
          });
        }
      }

      function normalizeAvatarValue(value) {
        const raw = String(value || '').trim().toLowerCase();
        if (!raw || !/^[a-z0-9-]+$/.test(raw)) {
          return 'account';
        }
        return raw;
      }

      function renderAvatarPreview() {
        const avatar = normalizeAvatarValue(dom.avatar.value);
        dom.avatar.value = avatar;
        dom.avatarPreviewIcon.className = 'avatar-preview-icon codicon codicon-' + avatar;
        const beforeContent = window.getComputedStyle(dom.avatarPreviewIcon, '::before').content;
        const hasGlyph = Boolean(beforeContent && beforeContent !== 'none' && beforeContent !== '""');
        if (!hasGlyph && avatar !== 'account') {
          dom.avatar.value = 'account';
          dom.avatarPreviewIcon.className = 'avatar-preview-icon codicon codicon-account';
          dom.avatarPreviewText.textContent = 'account';
          return;
        }
        dom.avatarPreviewText.textContent = avatar;
      }

      function renderValues() {
        const assistant = state.assistant;
        dom.name.value = assistant.name || '';
        dom.note.value = assistant.note || '';
        dom.avatar.value = normalizeAvatarValue(assistant.avatar || 'account');
        dom.greeting.value = assistant.greeting || '';
        dom.systemPrompt.value = assistant.systemPrompt || '';
        dom.questionPrefix.value = assistant.questionPrefix || '';
        if (groupSelect) {
          groupSelect.setValue(assistant.groupId || '');
        }
        ensureModelOption(assistant.modelRef);
        if (modelSelect) {
          modelSelect.setValue(assistant.modelRef || '');
        }
        dom.streaming.checked = !!assistant.streaming;
        dom.failoverStreaming.checked = !!assistant.failoverStreaming;
        renderFailoverSelect();
        dom.failoverModelRefs.value = (assistant.failoverModelRefs || [])[0] || '';
        if (failoverModelSelect) {
          failoverModelSelect.setValue((assistant.failoverModelRefs || [])[0] || '');
        }
        const enabledIds = new Set(assistant.enabledMcpServerIds || []);
        Array.from(dom.mcpServerCheckList.querySelectorAll('input[type="checkbox"]')).forEach((cb) => {
          cb.checked = enabledIds.has(cb.value);
        });
        dom.temperature.value = String(assistant.temperature ?? 0.7);
        dom.topP.value = String(assistant.topP ?? 1);
        dom.maxTokens.value = String(assistant.maxTokens ?? 0);
        dom.contextCount.value = String(assistant.contextCount ?? 16);
        dom.presencePenalty.value = String(assistant.presencePenalty ?? 0);
        dom.frequencyPenalty.value = String(assistant.frequencyPenalty ?? 0);
        renderAvatarPreview();
      }

      function renderAll() {
        renderText(state.strings);
        renderOptions();
        renderValues();
      }

      function collectPayload() {
        return {
          name: dom.name.value,
          note: dom.note.value,
          avatar: dom.avatar.value.trim(),
          greeting: dom.greeting.value,
          systemPrompt: dom.systemPrompt.value,
          questionPrefix: dom.questionPrefix.value,
          groupId: groupSelect ? groupSelect.getValue() : (state.assistant?.groupId || ''),
          modelRef: modelSelect ? modelSelect.getValue() : (state.assistant?.modelRef || ''),
          streaming: !!dom.streaming.checked,
          failoverStreaming: !!dom.failoverStreaming.checked,
          enabledMcpServerIds: Array.from(dom.mcpServerCheckList.querySelectorAll('input[type="checkbox"]:checked')).map((cb) => cb.value),
          temperature: Number.parseFloat(dom.temperature.value),
          topP: Number.parseFloat(dom.topP.value),
          maxTokens: Number.parseInt(dom.maxTokens.value, 10),
          contextCount: Number.parseInt(dom.contextCount.value, 10),
          presencePenalty: Number.parseFloat(dom.presencePenalty.value),
          frequencyPenalty: Number.parseFloat(dom.frequencyPenalty.value),
          failoverModelRefs: dom.failoverModelRefs.value ? [dom.failoverModelRefs.value] : []
        };
      }

      window.addEventListener('message', (event) => {
        const message = event.data;
        if (message?.type === 'assistantImportResult') {
          // 导入结果不经 postState 全量渲染：成功时仅覆盖表单字段，失败时仅 toast，
          // 避免未保存的表单修改被 host 侧旧状态重置
          var importStrings = (state && state.strings) || {};
          if (message.payload && state && state.assistant) {
            Object.assign(state.assistant, message.payload);
            renderValues();
            showToast(importStrings.assistantImportLoaded || 'Imported values loaded. Save to apply.', 'success');
          } else if (message.error) {
            var importErrorText = message.error === 'invalid'
              ? (importStrings.assistantImportInvalid || 'The file is not a valid assistant export.')
              : (importStrings.assistantImportFailed || 'Import failed. Try again.');
            showToast(importErrorText, 'error');
          }
          return;
        }
        if (message?.type === 'avatarPicked') {
          const pickedIcon = message?.payload?.icon;
          if (typeof pickedIcon === 'string' && pickedIcon.trim()) {
            dom.avatar.value = normalizeAvatarValue(pickedIcon);
            renderAvatarPreview();
          }
          return;
        }
        if (message?.type !== 'state') {
          return;
        }
        state = message.payload;
        // 同步 CustomSelect 组件的 i18n 文案（placeholder/搜索/空态）
        window.__chatBuddyCustomSelectI18n = {
          placeholder: state.strings?.selectPlaceholder,
          searchPlaceholder: state.strings?.selectSearchPlaceholder,
          emptyText: state.strings?.selectNoMatches
        };
        renderAll();
        if (state.notice) {
          // tone 由 Host 端依据操作结果显式传递，避免前端通过字符串比较误判
          // （例如 templateSaved 不等于 assistantSaved 被误判为 error）。
          var tone = state.noticeTone === 'error' ? 'error' : 'success';
          if (state.notice !== lastToastNotice) {
            showToast(state.notice, tone);
          }
          lastToastNotice = state.notice;
        } else {
          lastToastNotice = '';
        }
      });

      dom.avatarSelectBtn.addEventListener('click', () => {
        vscode.postMessage({
          type: 'pickAvatar',
          currentAvatar: dom.avatar.value
        });
      });

      dom.saveBtn.addEventListener('click', () => {
        vscode.postMessage({
          type: 'save',
          payload: collectPayload()
        });
      });

      if (dom.exportBtn) {
        dom.exportBtn.addEventListener('click', () => {
          vscode.postMessage({
            type: 'exportAssistant',
            payload: collectPayload()
          });
        });
      }

      if (dom.importBtn) {
        dom.importBtn.addEventListener('click', () => {
          vscode.postMessage({ type: 'importAssistant' });
        });
      }

      if (dom.saveAsTemplateBtn) {
        dom.saveAsTemplateBtn.addEventListener('click', () => {
          var assistant = state.assistant || {};
          dom.saveAsTemplateName.value = assistant.name || '';
          dom.saveAsTemplateDescription.value = '';
          var lines = [];
          if (assistant.systemPrompt) {
            var sp = String(assistant.systemPrompt);
            lines.push('System Prompt: ' + (sp.length > 100 ? sp.slice(0, 100) + '...' : sp));
          }
          if (assistant.modelRef) { lines.push('Model: ' + assistant.modelRef); }
          if (assistant.temperature !== undefined) { lines.push('Temperature: ' + assistant.temperature); }
          if (assistant.topP !== undefined) { lines.push('Top P: ' + assistant.topP); }
          if (assistant.maxTokens !== undefined) { lines.push('Max Tokens: ' + assistant.maxTokens); }
          if (assistant.contextCount !== undefined) { lines.push('Context Count: ' + assistant.contextCount); }
          if (assistant.streaming !== undefined) { lines.push('Streaming: ' + assistant.streaming); }
          if (assistant.failoverStreaming !== undefined) { lines.push('Failover Streaming: ' + assistant.failoverStreaming); }
          if (Array.isArray(assistant.enabledMcpServerIds) && assistant.enabledMcpServerIds.length) {
            lines.push('MCP Servers: ' + assistant.enabledMcpServerIds.length);
          }
          dom.saveAsTemplatePreview.textContent = lines.join('\\n');
          dom.saveAsTemplateOverlay.classList.add('visible');
          setTimeout(function() { dom.saveAsTemplateName.focus(); dom.saveAsTemplateName.select(); }, 30);
        });
      }
      function closeSaveAsTemplateModal() {
        if (dom.saveAsTemplateOverlay) { dom.saveAsTemplateOverlay.classList.remove('visible'); }
      }
      if (dom.saveAsTemplateClose) { dom.saveAsTemplateClose.addEventListener('click', closeSaveAsTemplateModal); }
      if (dom.saveAsTemplateCancelBtn) { dom.saveAsTemplateCancelBtn.addEventListener('click', closeSaveAsTemplateModal); }
      if (dom.saveAsTemplateOverlay) {
        dom.saveAsTemplateOverlay.addEventListener('click', function(e) {
          if (e.target === dom.saveAsTemplateOverlay) { closeSaveAsTemplateModal(); }
        });
      }
      if (dom.saveAsTemplateConfirmBtn) {
        dom.saveAsTemplateConfirmBtn.addEventListener('click', function() {
          var name = (dom.saveAsTemplateName.value || '').trim();
          if (!name) {
            dom.saveAsTemplateName.focus();
            return;
          }
          var description = (dom.saveAsTemplateDescription.value || '').trim();
          var payload = { type: 'saveAsTemplate', name: name };
          if (description) { payload.description = description; }
          vscode.postMessage(payload);
          closeSaveAsTemplateModal();
        });
      }

      vscode.postMessage({ type: 'ready' });
`;
}
