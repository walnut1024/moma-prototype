(() => {
  const opc = document.querySelector('#opc');
  const comparison = document.querySelector('#comparison');
  if (!opc || !comparison) return;

  const plans = {
    personal: {
      tab: 'Token Plan个人版',
      title: '个人版',
      audience: '个人开发者 / 尝鲜用户',
      priceRange: '¥10 – ¥100/月',
      tokenRange: '1,000万 ~ 1亿 tokens',
      tiers: [
        { badge: '新手尝鲜', title: 'Token套餐-10元-月包', desc: '新手尝鲜，入门首选', price: 10, tokens: '1000万' },
        { badge: '性能升级', title: 'Token套餐-40元-月包', desc: '高频办公，性能升级', price: 40, tokens: '4000万' },
        { badge: '高频开发', title: 'Token套餐-100元-月包', desc: '高频AI开发，配额大幅提升', price: 100, tokens: '1亿' },
      ],
    },
    team: {
      tab: 'Token Plan团队版',
      title: '团队版',
      audience: '小型团队 / 初创企业',
      priceRange: '¥200 – ¥5000/月',
      tokenRange: '2亿 ~ 50亿 tokens',
      tiers: [
        { badge: 'Lite版', title: '团队版-Lite', desc: '团队协作，商用稳定保障', price: 200, tokens: '2亿' },
        { badge: 'Pro版', title: '团队版-Pro', desc: '高频首选，配额可调', price: 1000, tokens: '10亿' },
        { badge: 'Max版', title: '团队版-Max', desc: '极致额度加持，重度开发首选', price: 5000, tokens: '50亿' },
      ],
    },
  };
  const models = ['CMSS/GLM-5.1', 'ZHENZE/GLM-5.1', 'CMSS/GLM-5.2', 'CMSS/Kimi-K3'];
  const formatPrice = new Intl.NumberFormat('zh-CN');
  const selected = { personal: 1, team: 1 };
  const keys = Object.keys(plans);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function tierCard(tier, group, index) {
    const checked = selected[group] === index;
    return `
      <article class="mp-tier" data-group="${group}" data-index="${index}" data-selected="${checked}">
        <label class="mp-tier-target">
          <input class="mp-sr" type="radio" name="mp-tier-${group}" value="${index}" ${checked ? 'checked' : ''} aria-labelledby="mp-tier-name-${group}-${index}" aria-describedby="mp-tier-meta-${group}-${index}">
          <span class="mp-tier-top"><span class="mp-badge">${tier.badge}</span><span class="mp-tier-indicator" aria-hidden="true"></span></span>
          <span class="mp-tier-name" id="mp-tier-name-${group}-${index}">${tier.title}</span>
          <span class="mp-tier-price"><span class="mp-currency">¥</span><strong>${formatPrice.format(tier.price)}</strong><span class="mp-interval">/ 月</span></span>
          <span class="mp-tier-desc">${tier.desc}</span>
          <span class="mp-sr" id="mp-tier-meta-${group}-${index}">¥${tier.price}/月，${tier.tokens} Tokens</span>
          <span class="mp-tier-quota" aria-hidden="true"><span class="mp-quota-icon"></span><strong>${tier.tokens}</strong> Tokens / 月</span>
        </label>
        <div class="mp-tier-actions">
          <button class="mp-order" type="button" data-order-group="${group}" data-order-index="${index}" aria-label="${tier.title}，立即订购">立即订购</button>
          <p class="mp-order-notice" role="status"></p>
        </div>
      </article>`;
  }

  function compareCard(group) {
    const plan = plans[group];
    const tier = plan.tiers[selected[group]];
    const icon = group === 'personal'
      ? '<path d="M12 1.75c1.28 6.3 3.95 8.97 10.25 10.25-6.3 1.28-8.97 3.95-10.25 10.25C10.72 15.95 8.05 13.28 1.75 12 8.05 10.72 10.72 8.05 12 1.75Z"/>'
      : '<path d="M9.3 5.4c1.1 5.06 3.21 7.17 8.3 8.27-5.09 1.1-7.2 3.21-8.3 8.27C8.2 16.88 6.09 14.77 1 13.67c5.09-1.1 7.2-3.21 8.3-8.27Z"/><path opacity=".74" d="M18.7 1.4c.59 2.77 1.75 3.93 4.52 4.52-2.77.59-3.93 1.75-4.52 4.52-.59-2.77-1.75-3.93-4.52-4.52 2.77-.59 3.93-1.75 4.52-4.52Z"/>';
    return `
      <article class="mp-compare-card" aria-labelledby="mp-compare-group-${group}">
        <header class="mp-compare-card-top">
          <h3 id="mp-compare-group-${group}">
            <svg class="mp-compare-icon mp-compare-icon--${group}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">${icon}</svg>
            ${plan.title}
          </h3>
          <div class="mp-reader-select">
            <select id="compare-${group}" aria-label="${plan.title}对比档位" data-compare-group="${group}" data-dropdown-align="end" data-dropdown-width="202" hidden>
              ${plan.tiers.map((entry, index) => `<option value="${index}" data-detail="¥${formatPrice.format(entry.price)} / 月 · ${entry.tokens} Tokens" ${index === selected[group] ? 'selected' : ''}>${entry.badge}</option>`).join('')}
            </select>
          </div>
        </header>
        <div class="mp-compare-selected" data-compare-summary="${group}">
          <p>所选套餐</p>
          <h4 data-current-title>${tier.title}</h4>
          <dl class="mp-compare-metrics">
            <div><dt>所选月价</dt><dd><strong data-current-price>¥${formatPrice.format(tier.price)}</strong><span>/ 月</span></dd></div>
            <div><dt>所选月度额度</dt><dd><strong data-current-tokens>${tier.tokens}</strong><span>Tokens</span></dd></div>
          </dl>
        </div>
        <dl class="mp-compare-facts">
          <div><dt>适用对象</dt><dd>${plan.audience}</dd></div>
          <div><dt>价格范围</dt><dd>${plan.priceRange}</dd></div>
          <div><dt>月度 Token 额度</dt><dd>${plan.tokenRange}</dd></div>
        </dl>
      </article>`;
  }

  opc.classList.add('mp-pricing');
  opc.setAttribute('aria-labelledby', 'mp-opc-title');
  opc.innerHTML = `
    <div class="mp-pricing-head">
      <header class="section-heading"><h2 id="mp-opc-title">OPC专区</h2><p>精选AI产品，助力一人公司</p></header>
      <div class="mp-tabs portal-tabs" role="tablist" aria-label="Token Plan 套餐类型" data-current="personal">
        ${keys.map((group) => `<button type="button" role="tab" id="mp-tab-${group}" aria-selected="${group === 'personal'}" aria-controls="mp-panel-${group}" ${group === 'personal' ? '' : 'tabindex="-1"'} data-group="${group}">${plans[group].tab}</button>`).join('')}
      </div>
    </div>
    ${keys.map((group) => `<div id="mp-panel-${group}" role="tabpanel" aria-labelledby="mp-tab-${group}" ${group === 'personal' ? '' : 'hidden'}>
      <fieldset class="mp-tier-grid">
        <legend class="mp-sr">${plans[group].title}套餐，选择一个档位加入对比</legend>
        ${plans[group].tiers.map((tier, index) => tierCard(tier, group, index)).join('')}
      </fieldset>
    </div>`).join('')}
    <div class="mp-pricing-bottom">
      <a class="mp-compare-link" href="#comparison">查看套餐对比</a>
    </div>`;

  comparison.classList.add('mp-comparison');
  comparison.setAttribute('aria-labelledby', 'mp-compare-title');
  comparison.innerHTML = `
    <header class="section-heading"><h2 id="mp-compare-title">套餐功能对比</h2><p>个人版 / 团队版 两档套餐在各项服务指标上的差异一目了然，辅助您做出最优购买决策</p></header>
    <div class="mp-comparison-grid">${keys.map(compareCard).join('')}</div>
    <section class="mp-models" aria-labelledby="mp-models-title">
      <div class="mp-models-copy"><h3 id="mp-models-title">可调用模型范围</h3><p>个人版与团队版均适用</p></div>
      <ul>${models.map((model) => `<li>${model}</li>`).join('')}</ul>
    </section>
    <p class="mp-comparison-note">以上指标仅供参考，具体以平台实际售卖规则为准</p>
    <p class="mp-sr" id="mp-compare-change" aria-live="polite"></p>`;

  const tabs = opc.querySelector('.mp-tabs');
  const tabButtons = [...tabs.querySelectorAll('[role="tab"]')];
  const orderNotices = [...opc.querySelectorAll('.mp-order-notice')];
  const compareChange = comparison.querySelector('#mp-compare-change');
  const compareDropdowns = Object.fromEntries(keys.map((group) => {
    const source = comparison.querySelector(`[data-compare-group="${group}"]`);
    return [group, { source, control: window.momaDropdowns.mount(source) }];
  }));
  let orderNoticeFrame;

  function focusTabButton(target) {
    tabButtons.forEach((tab) => { tab.tabIndex = tab === target ? 0 : -1; });
  }

  function setGroup(group) {
    tabs.dataset.current = group;
    tabs.style.setProperty('--active', String(keys.indexOf(group)));
    tabButtons.forEach((tab) => {
      const active = tab.dataset.group === group;
      tab.setAttribute('aria-selected', String(active));
      opc.querySelector(`#${tab.getAttribute('aria-controls')}`).hidden = !active;
    });
    focusTabButton(tabButtons.find((tab) => tab.dataset.group === group));
    clearOrderNotice();
  }

  function clearOrderNotice() {
    window.cancelAnimationFrame(orderNoticeFrame);
    orderNotices.forEach((notice) => { notice.textContent = ''; });
  }

  function selectTier(group, index) {
    const plan = plans[group];
    const tier = plan.tiers[index];
    if (selected[group] === index) return;
    selected[group] = index;
    opc.querySelectorAll(`.mp-tier[data-group="${group}"]`).forEach((card) => {
      const active = Number(card.dataset.index) === index;
      card.dataset.selected = String(active);
      card.querySelector('input').checked = active;
    });
    const summary = comparison.querySelector(`[data-compare-summary="${group}"]`);
    summary.querySelector('[data-current-title]').textContent = tier.title;
    summary.querySelector('[data-current-price]').textContent = `¥${formatPrice.format(tier.price)}`;
    summary.querySelector('[data-current-tokens]').textContent = tier.tokens;
    compareDropdowns[group].source.value = String(index);
    compareDropdowns[group].control.sync();
    compareChange.textContent = `${plan.title}已选择${tier.title}。每月 ${tier.price} 元，月度额度 ${tier.tokens} Tokens。`;
    if (!motion.matches) {
      summary.getAnimations().forEach((animation) => animation.cancel());
      summary.animate([{ transform: 'translateY(4px)' }, { transform: 'none' }], { duration: 230, easing: 'ease-out' });
    }
    clearOrderNotice();
  }

  tabs.addEventListener('click', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) setGroup(tab.dataset.group);
  });

  tabs.addEventListener('keydown', (event) => {
    const index = tabButtons.indexOf(event.target);
    if (index < 0) return;
    const target = {
      ArrowLeft: 1 - index,
      ArrowRight: 1 - index,
      Home: 0,
      End: tabButtons.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setGroup(tabButtons[target].dataset.group);
    tabButtons[target].focus();
  });

  tabs.addEventListener('focusout', (event) => {
    if (!tabs.contains(event.relatedTarget)) focusTabButton(tabButtons.find((tab) => tab.dataset.group === tabs.dataset.current));
  });

  opc.addEventListener('change', (event) => {
    const card = event.target.closest('.mp-tier');
    if (card) selectTier(card.dataset.group, Number(card.dataset.index));
  });

  opc.addEventListener('click', (event) => {
    const order = event.target.closest('[data-order-group]');
    if (!order) return;
    selectTier(order.dataset.orderGroup, Number(order.dataset.orderIndex));
    clearOrderNotice();
    const notice = order.closest('.mp-tier').querySelector('.mp-order-notice');
    orderNoticeFrame = window.requestAnimationFrame(() => { notice.textContent = '订购入口请在完整系统中体验'; });
  });

  comparison.addEventListener('change', (event) => {
    const group = event.target.dataset.compareGroup;
    if (group) selectTier(group, Number(event.target.value));
  });

  motion.addEventListener('change', () => {
    if (motion.matches) comparison.querySelectorAll('[data-compare-summary]').forEach((summary) => {
      summary.getAnimations().forEach((animation) => animation.cancel());
    });
  });
})();
