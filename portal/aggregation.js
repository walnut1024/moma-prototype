(() => {
  const models = document.querySelector("#art-models");

  if (models) {
    models.innerHTML = `
      <div class="ma-stage ma-models" role="img" aria-label="通用对话、文档理解与代码辅助通过统一入口接入模型目录，三类模型均已接入。">
        <div class="ma-model-board" aria-hidden="true">
          <div class="ma-model-sources">
            <div class="ma-model-sheet ma-model-sheet--dialog">
              <span class="ma-icon-bed"><svg class="ma-model-icon" viewBox="0 0 24 24"><path fill="currentColor" opacity=".32" d="M4 5h13a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-2l-3 3v-3H7a3 3 0 0 1-3-3Z"/><path fill="currentColor" d="M4 3h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H9l-5 4v-4a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z"/><path d="M6 7h8M6 11h5" stroke="white" stroke-width="1.6" stroke-linecap="round"/></svg></span>
              <div><strong>通用对话</strong><small>问答与内容起草</small></div>
            </div>
            <div class="ma-model-sheet ma-model-sheet--docs">
              <span class="ma-icon-bed"><svg class="ma-model-icon" viewBox="0 0 24 24"><path fill="currentColor" opacity=".26" d="M6 4h12l3 4v13a1 1 0 0 1-1 1H8a2 2 0 0 1-2-2Z"/><path fill="currentColor" d="M5 2h8l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"/><path fill="#c6f1e9" d="M13 2v4a1 1 0 0 0 1 1h4Z"/><path d="M7 11h7m-7 3h5" stroke="white" stroke-width="1.6" stroke-linecap="round"/></svg></span>
              <div><strong>文档理解</strong><small>信息提取与分析</small></div>
            </div>
            <div class="ma-model-sheet ma-model-sheet--code">
              <span class="ma-icon-bed"><svg class="ma-model-icon" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="15" rx="3" fill="currentColor" opacity=".26"/><rect x="1" y="3" width="19" height="15" rx="3" fill="currentColor"/><path d="m6 9 2.5 2L6 13m5.5 0h4" stroke="white" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
              <div><strong>代码辅助</strong><small>代码生成与补全</small></div>
            </div>
          </div>
          <div class="ma-model-connections">
            <svg class="ma-traces ma-traces--horizontal" viewBox="0 0 180 180" preserveAspectRatio="none">
              <path d="M0 30 H24 C66 30 67 90 120 90"/>
              <path d="M0 90 H120"/>
              <path d="M0 150 H24 C66 150 67 90 120 90"/>
              <path d="M120 90 H180"/>
              <path class="ma-model-signal ma-model-signal--dialog" pathLength="100" d="M0 30 H24 C66 30 67 90 120 90"/>
              <path class="ma-model-signal ma-model-signal--docs" pathLength="100" d="M0 90 H120"/>
              <path class="ma-model-signal ma-model-signal--code" pathLength="100" d="M0 150 H24 C66 150 67 90 120 90"/>
              <path class="ma-model-signal ma-trunk-signal" pathLength="100" d="M120 90 H180"/>
            </svg>
            <svg class="ma-traces ma-traces--vertical" viewBox="0 0 180 50" preserveAspectRatio="none">
              <path d="M30 0 V7 C30 27 57 30 90 30"/>
              <path d="M90 0 V30"/>
              <path d="M150 0 V7 C150 27 123 30 90 30"/>
              <path d="M90 30 V50"/>
              <path class="ma-model-signal ma-model-signal--dialog" pathLength="100" d="M30 0 V7 C30 27 57 30 90 30"/>
              <path class="ma-model-signal ma-model-signal--docs" pathLength="100" d="M90 0 V30"/>
              <path class="ma-model-signal ma-model-signal--code" pathLength="100" d="M150 0 V7 C150 27 123 30 90 30"/>
              <path class="ma-model-signal ma-trunk-signal" pathLength="100" d="M90 30 V50"/>
            </svg>
            <svg class="ma-model-junction" viewBox="0 0 20 20"><circle class="ma-model-ring" cx="10" cy="10" r="8.5" fill="#f3f8ff" stroke="#89aee1"/><circle cx="10" cy="10" r="4" fill="#477fcc"/></svg>
          </div>
          <div class="ma-directory-stack">
          <div class="ma-directory">
            <header><strong>统一模型目录</strong><small>3 个模型</small></header>
            <ul>
              <li><span>通用对话</span><em>已接入</em></li>
              <li><span>文档理解</span><em>已接入</em></li>
              <li><span>代码辅助</span><em>已接入</em></li>
            </ul>
          </div>
          </div>
        </div>
      </div>`;
  }


})();
