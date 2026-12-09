(() => {
  'use strict';

  let openDropdown;
  let placementFrame = 0;
  const mounted = new WeakMap();

  function placeMenu(dropdown) {
    const { button, menu, align } = dropdown;
    const rect = button.getBoundingClientRect();
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    const right = left + (viewport?.width ?? document.documentElement.clientWidth);
    const bottom = top + (viewport?.height ?? window.innerHeight);
    const gutter = 8;
    const gap = 6;

    if (rect.bottom <= top || rect.top >= bottom || rect.right <= left || rect.left >= right) {
      dropdown.close();
      return;
    }

    const width = Math.min(right - left - gutter * 2, Math.max(rect.width, dropdown.minWidth));
    const preferredLeft = align === 'end' ? rect.right - width : rect.left;
    const x = Math.max(left + gutter, Math.min(preferredLeft, right - gutter - width));
    menu.style.width = width + 'px';
    menu.style.left = x + 'px';
    menu.style.maxHeight = '';
    const naturalHeight = menu.getBoundingClientRect().height;
    const above = Math.max(0, rect.top - top - gutter - gap);
    const below = Math.max(0, bottom - rect.bottom - gutter - gap);
    const openAbove = below < naturalHeight && above > below;
    const height = Math.min(naturalHeight, openAbove ? above : below);
    menu.style.maxHeight = height + 'px';
    menu.style.top = (openAbove ? rect.top - gap - height : rect.bottom + gap) + 'px';
  }

  function schedulePlacement(event) {
    if (!openDropdown || event?.target === openDropdown.menu || placementFrame) return;
    placementFrame = requestAnimationFrame(() => {
      placementFrame = 0;
      if (openDropdown) placeMenu(openDropdown);
    });
  }

  function mount(source) {
    if (mounted.has(source)) return mounted.get(source);

    const label = source.getAttribute('aria-label');
    const options = [...source.options];
    const button = document.createElement('button');
    button.type = 'button';
    button.id = source.id + '-trigger';
    button.className = 'moma-dropdown-trigger';
    button.setAttribute('role', 'combobox');
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');

    const value = document.createElement('span');
    value.className = 'moma-dropdown-value';
    if (source.dataset.dropdownPrefix) {
      const prefix = document.createElement('span');
      prefix.className = 'moma-dropdown-prefix';
      prefix.setAttribute('aria-hidden', 'true');
      prefix.textContent = source.dataset.dropdownPrefix;
      button.append(prefix);
    }
    const chevron = document.createElement('span');
    chevron.className = 'moma-dropdown-chevron';
    chevron.setAttribute('aria-hidden', 'true');
    button.append(value, chevron);

    const menu = document.createElement('div');
    menu.id = source.id + '-listbox';
    menu.className = 'moma-dropdown-menu';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', label);
    menu.hidden = true;
    const hasPopover = typeof menu.showPopover === 'function';
    if (hasPopover) menu.setAttribute('popover', 'manual');
    button.setAttribute('aria-controls', menu.id);

    const items = options.map((option, index) => {
      const item = document.createElement('div');
      item.id = source.id + '-option-' + index;
      item.className = 'moma-dropdown-option';
      item.setAttribute('role', 'option');
      const text = document.createElement('span');
      const title = document.createElement('span');
      title.textContent = option.label;
      text.append(title);
      if (option.dataset.detail) {
        const detail = document.createElement('small');
        detail.textContent = option.dataset.detail;
        text.append(detail);
      }
      const check = document.createElement('span');
      check.className = 'moma-dropdown-check';
      check.setAttribute('aria-hidden', 'true');
      item.append(text, check);
      item.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') move(index);
      });
      item.addEventListener('click', () => choose(index));
      return item;
    });
    menu.append(...items);
    source.after(button);
    document.body.append(menu);

    let active = source.selectedIndex;
    let typeAhead = '';
    let typeTimer;
    const dropdown = {
      button,
      menu,
      align: source.dataset.dropdownAlign,
      minWidth: Number(source.dataset.dropdownWidth || 174),
      sync,
      close
    };

    function sync() {
      const index = source.selectedIndex;
      value.textContent = options[index]?.label ?? '';
      items.forEach((item, position) => item.setAttribute('aria-selected', String(position === index)));
    }

    function move(index, scroll = false) {
      if (index < 0 || index >= items.length) return;
      active = index;
      items.forEach((item, position) => item.dataset.active = String(position === active));
      button.setAttribute('aria-activedescendant', items[active].id);
      if (scroll) {
        const item = items[active];
        const start = item.getBoundingClientRect().top - menu.getBoundingClientRect().top;
        const end = start + item.getBoundingClientRect().height;
        if (start < 0) menu.scrollTop += start - 4;
        else if (end > menu.clientHeight) menu.scrollTop += end - menu.clientHeight + 4;
      }
    }

    function open(index = source.selectedIndex) {
      if (openDropdown && openDropdown !== dropdown) openDropdown.close();
      openDropdown = dropdown;
      button.focus({ preventScroll: true });
      button.setAttribute('aria-expanded', 'true');
      menu.hidden = false;
      if (hasPopover) menu.showPopover();
      placeMenu(dropdown);
      if (openDropdown !== dropdown) return;
      move(index, true);
    }

    function close(restoreFocus = false) {
      if (openDropdown !== dropdown) return;
      openDropdown = undefined;
      button.setAttribute('aria-expanded', 'false');
      button.removeAttribute('aria-activedescendant');
      if (hasPopover && menu.matches(':popover-open')) menu.hidePopover();
      menu.hidden = true;
      clearTimeout(typeTimer);
      typeAhead = '';
      if (restoreFocus) button.focus({ preventScroll: true });
    }

    function choose(index) {
      if (openDropdown !== dropdown) return;
      const changed = source.selectedIndex !== index;
      if (changed) source.selectedIndex = index;
      close(true);
      if (changed) source.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function findOption(key) {
      clearTimeout(typeTimer);
      typeAhead += key.toLocaleLowerCase();
      typeTimer = setTimeout(() => { typeAhead = ''; }, 500);
      const ordered = [...options.slice(active + 1), ...options.slice(0, active + 1)];
      const match = ordered.find(option => option.label.toLocaleLowerCase().startsWith(typeAhead));
      if (match) move(match.index, true);
    }

    button.addEventListener('click', () => {
      if (openDropdown === dropdown) close(true);
      else open();
    });

    button.addEventListener('keydown', event => {
      const isOpen = openDropdown === dropdown;
      const { key } = event;
      if (key === 'Tab') {
        close();
        return;
      }
      if (key === 'Escape') {
        if (isOpen) {
          event.preventDefault();
          event.stopPropagation();
          close(true);
        }
        return;
      }

      if (['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
        event.preventDefault();
        event.stopPropagation();
        if (key === 'Enter' || key === ' ') {
          if (event.repeat) return;
          if (isOpen) choose(active);
          else open();
        } else if (key === 'Home' || key === 'End') {
          const next = key === 'Home' ? 0 : items.length - 1;
          if (isOpen) move(next, true);
          else open(next);
        } else if (isOpen) {
          move(Math.max(0, Math.min(items.length - 1, active + (key === 'ArrowDown' ? 1 : -1))), true);
        } else {
          open();
        }
      } else if (isOpen && !event.ctrlKey && !event.metaKey && !event.altKey && key.length === 1) {
        event.preventDefault();
        event.stopPropagation();
        findOption(key);
      }
    });

    // A click in the listbox keeps DOM focus on its combobox, including synthesized mouse events from touch.
    menu.addEventListener('mousedown', event => event.preventDefault());
    button.addEventListener('blur', () => close());
    source.addEventListener('change', sync);
    sync();
    mounted.set(source, dropdown);
    return dropdown;
  }

  document.addEventListener('pointerdown', event => {
    if (openDropdown && !openDropdown.button.contains(event.target) && !openDropdown.menu.contains(event.target)) {
      openDropdown.close();
    }
  }, true);
  window.addEventListener('scroll', schedulePlacement, true);
  window.addEventListener('resize', schedulePlacement);
  window.visualViewport?.addEventListener('resize', schedulePlacement);
  window.visualViewport?.addEventListener('scroll', schedulePlacement);
  window.momaDropdowns = { mount };
})();
