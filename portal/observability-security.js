(() => {
  const scenes = {
    'art-tracking': `
      <div class="mt-scene mt-observe" role="img" aria-label="一次示例请求，归属客服生产，耗时 284 毫秒。总量为 260 Token，输入 126，其中缓存命中 48，输出 134。">
        <div class="mt-layout" aria-hidden="true">
          <div class="mt-request">
            <div class="mt-request-head">
              <div><span class="mt-kicker">示例请求</span><b>REQ-24018</b></div>
              <span class="mt-ok"><i></i>200 OK</span>
            </div>
            <div class="mt-project"><span>用量归属</span><b>客服生产</b></div>
            <div class="mt-latency">
              <div><span>请求耗时</span><b>284 <small>ms</small></b></div>
              <svg viewBox="0 0 74 21" fill="none">
                <path d="M1 16H10C14 16 15 11 19 11S23 16 28 16C33 16 33 3 37 3S39 18 43 18S47 9 51 9S54 13 58 13H63C68 13 69 6 73 6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
          </div>
          <div class="mt-wire"><span></span></div>
          <div class="mt-meter-stack">
            <div class="mt-meter">
              <span class="mt-kicker">Token 用量票据</span>
              <div class="mt-total"><strong>260</strong><span>Token</span></div>
              <div class="mt-meter-bar"><span></span><span></span><span></span></div>
              <dl class="mt-breakdown">
                <div><dt>输入</dt><dd>126</dd></div>
                <div><dt>其中缓存命中</dt><dd>48</dd></div>
                <div><dt>输出</dt><dd>134</dd></div>
              </dl>
            </div>
          </div>
        </div>
      </div>`,
    'art-security': `
      <div class="mt-scene mt-security" role="img" aria-label="示例请求经过身份认证、权限校验、输出审计。业务 API Key 身份与项目模型权限校验均通过，输出审计记录 AUD-24018 已归档。">
        <div class="mt-layout" aria-hidden="true">
          <div class="mt-audit-stack">
            <div class="mt-audit-sheet">
              <div class="mt-audit-heading">
                <span class="mt-shield">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="m12 2 7 3v6c0 4.1-2.4 7.3-7 10-4.6-2.7-7-5.9-7-10V5l7-3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
                    <path d="m9 11 2 2 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </span>
                <div><b>请求安全校验</b><span>REQ-24018 · 示例</span></div>
              </div>
              <ol class="mt-stages">
                <li><span class="mt-step-dot"></span><div><b>身份认证</b><span>业务 API Key</span></div><span class="mt-stamp mt-stamp-first">已认证</span></li>
                <li><span class="mt-step-dot"></span><div><b>权限校验</b><span>项目模型授权</span></div><span class="mt-stamp mt-stamp-second">已通过</span></li>
                <li><span class="mt-step-dot"></span><div><b>输出审计</b><span>输出内容记录</span></div><span class="mt-stamp mt-stamp-third">已留痕</span></li>
              </ol>
            </div>
          </div>
          <div class="mt-wire"><span></span></div>
          <div class="mt-audit-slip">
            <div class="mt-slip-head"><span>审计编号</span><span class="mt-filed"><i></i>已归档</span></div>
            <strong>AUD-24018</strong>
            <div class="mt-barcode"></div>
            <div class="mt-slip-foot"><span>审计类型</span><b>模型输出</b></div>
          </div>
        </div>
      </div>`,
  };

  Object.entries(scenes).forEach(([id, markup]) => {
    const host = document.getElementById(id);
    if (host) host.innerHTML = markup;
  });
})();
