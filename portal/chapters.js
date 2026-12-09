import { motionAllowed, motionChanges } from './page-motion.js';

(() => {
  'use strict';
  document.querySelectorAll('[data-adv-deck]').forEach(deck => {
    const tiles = [...deck.querySelectorAll('.fc-adv-tile')];
    let pinned = -1;
    let preview = -1;
    function display() {
      const current = preview === -1 ? pinned : preview;
      deck.classList.toggle('fc-exploring', current !== -1);
      tiles.forEach((tile, index) => {
        const expanded = index === current;
        const control = tile.querySelector('button');
        tile.classList.toggle('fc-expanded', expanded);
        control.setAttribute('aria-expanded', String(expanded));
        control.setAttribute('aria-pressed', String(index === pinned));
        tile.querySelector('.fc-adv-detail').setAttribute('aria-hidden', String(!expanded));
      });
    }
    tiles.forEach((tile, index) => {
      const control = tile.querySelector('button');
      tile.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse' || !matchMedia('(hover:hover)').matches) return;
        preview = index;
        display();
      });
      control.addEventListener('focus', () => {
        if (control.matches(':focus-visible')) { preview = index; display(); }
      });
      control.addEventListener('click', () => {
        pinned = pinned === index ? -1 : index;
        preview = -1;
        display();
      });
      control.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
          pinned = preview = -1; display(); return;
        }
        const step = { ArrowLeft:-1, ArrowRight:1 }[event.key];
        if (!step) return;
        event.preventDefault();
        tiles[(index + step + tiles.length) % tiles.length].querySelector('button').focus();
      });
    });
    deck.addEventListener('pointerleave', () => { preview = -1; display(); });
    deck.addEventListener('focusout', event => {
      if (!deck.contains(event.relatedTarget)) { preview = -1; display(); }
    });
  });
})();

(() => {
  'use strict';
  const stage = document.querySelector('#experience');
  const scene = stage.querySelector('#route-scene');
  const policy = stage.querySelector('#route-policy');
  const prompt = stage.querySelector('#route-question');
  const reason = stage.querySelector('#route-reason');
  const toggle = stage.querySelector('.route-toggle');
  const models = [...stage.querySelectorAll('.route-models li')];
  const wires = [...stage.querySelectorAll('.route-wire:not(.signal)')];
  const signal = stage.querySelector('.route-wire.signal');
  const demos = [
    {scene:'智能客服', question:'客户怎样查询已提交的服务工单进度？', policy:'均衡优先', branch:1, reason:'常见工单咨询兼顾答复质量与响应成本。'},
    {scene:'内容创作', question:'为园区开放日起草一份到访提醒。', policy:'效果优先', branch:0, reason:'生成通知时需要兼顾信息完整、语气和表达。'},
    {scene:'代码开发', question:'给工单编号校验组件补充三个边界测试。', policy:'效果优先', branch:0, reason:'边界测试需要理解输入约束，并覆盖异常分支。'},
    {scene:'数据分析', question:'汇总三天的咨询量，比较周一和周三。', policy:'成本优先', branch:2, reason:'数据结构清晰，轻量模型即可完成汇总。'}
  ];
  const sequence = [0, 1, 3, 2];
  let current = 0;
  let paused = !motionAllowed();
  let visible = !('IntersectionObserver' in window);
  let nextTimer;

  function showDemo(index) {
    current = index;
    const demo = demos[index];
    scene.textContent = demo.scene;
    policy.textContent = demo.policy;
    prompt.textContent = demo.question;
    reason.textContent = demo.reason;
    models.forEach((node, i) => {
      node.classList.toggle('selected', i === demo.branch);
      node.setAttribute('aria-current', String(i === demo.branch));
      wires[i].classList.toggle('selected', i === demo.branch);
    });
    signal.setAttribute('d', wires[demo.branch].getAttribute('d'));
  }
  function syncPlayback() {
    clearTimeout(nextTimer);
    const playing = visible && !document.hidden && !paused;
    stage.dataset.motion = playing && motionAllowed() ? 'playing' : 'paused';
    toggle.dataset.paused = String(paused);
    toggle.title = paused ? '播放自动演示' : '暂停自动演示';
    toggle.setAttribute('aria-label', toggle.title);
    if (playing) nextTimer = setTimeout(() => {
      showDemo(sequence[(sequence.indexOf(current) + 1) % sequence.length]);
      syncPlayback();
    }, 5600);
  }
  toggle.addEventListener('click', () => { paused = !paused; syncPlayback(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncPlayback();
  }, {threshold: .15}).observe(stage);
  motionChanges.addEventListener('change', () => { paused = !motionAllowed(); syncPlayback(); });
  document.addEventListener('visibilitychange', syncPlayback);

  const cases = [...document.querySelectorAll('.case-tabs [role="tab"]')];
  function showCase(index, focus) {
    cases[0].parentElement.style.setProperty('--active', String(index));
    cases.forEach((button, i) => {
      const selected = index === i;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
    });
    if (focus) cases[index].focus();
  }
  cases.forEach((button,i) => {
    button.addEventListener('click', () => showCase(i, false));
    button.addEventListener('keydown', event => {
      const indexes = {ArrowRight:(i + 1) % cases.length, ArrowLeft:(i + cases.length - 1) % cases.length, Home:0, End:cases.length - 1};
      if (!(event.key in indexes)) return;
      event.preventDefault(); showCase(indexes[event.key], true);
    });
  });
  const closing = document.querySelector('.closing');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      closing.classList.toggle('in-view', entry.isIntersecting);
    });
    observer.observe(closing);
  } else {
    closing.classList.add('in-view');
  }
  showDemo(0);
  syncPlayback();
})();
