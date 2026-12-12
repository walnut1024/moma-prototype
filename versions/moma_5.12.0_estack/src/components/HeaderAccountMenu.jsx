import { ArrowLeft, Check, ChevronDown, ChevronRight, Folder, LogOut, UserRound } from 'lucide-react';
import { Popover } from '@douyinfe/semi-ui';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import './header-account-menu.css';

export default function HeaderAccountMenu({
  name, meta, activeSpace, spaces = [], onSwitchSpace, onAccount, onSignOut, english = false,
}) {
  const panelId = useId();
  const triggerButton = useRef(null);
  const spaceButton = useRef(null);
  const backButton = useRef(null);
  const focusView = useRef(false);
  const pending = useRef(false);
  const [open, setOpen] = useState(false);
  const [showSpaces, setShowSpaces] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const label = english ? 'Account menu' : '账户菜单';
  const switchLabel = english ? 'Switch workspace' : '切换使用空间';
  const workspaceLabel = english ? 'Workspace' : '使用空间';
  const spaceName = space => space.type === '个人' ? (english ? 'Personal workspace' : '个人空间') : space.name;
  const initial = Array.from(name.trim())[0] || '·';
  const canSwitchSpace = spaces.length > 1 && onSwitchSpace;
  const spaceSummary = activeSpace && <>
    <Folder size={16} aria-hidden="true" />
    <span className="moma-account-copy">
      <small className="moma-account-meta">{canSwitchSpace ? switchLabel : workspaceLabel}</small>
      <strong>{spaceName(activeSpace)}</strong>
    </span>
  </>;

  function changeVisibility(visible) {
    setOpen(visible);
    setError('');
    if (!visible) {
      focusView.current = false;
      setShowSpaces(false);
    }
  }

  function changeView(next) {
    focusView.current = true;
    setShowSpaces(next);
    setError('');
  }

  useLayoutEffect(() => {
    if (!focusView.current) return;
    focusView.current = false;
    (showSpaces ? backButton : spaceButton).current?.focus({ preventScroll: true });
  }, [showSpaces]);

  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      focusView.current = false;
      setOpen(false);
      setError('');
      setShowSpaces(false);
      requestAnimationFrame(() => triggerButton.current?.focus({ preventScroll: true }));
    }
    document.addEventListener('keydown', dismiss, true);
    return () => document.removeEventListener('keydown', dismiss, true);
  }, [open]);

  async function runAction(action) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      if (await action() !== false) changeVisibility(false);
    } catch (issue) {
      setError(issue.message || (english ? 'The action failed. Try again.' : '操作失败，请重试。'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <Popover trigger="click" position="bottomRight" showArrow={false} contentClassName="moma-react-account-popover"
    visible={open} onVisibleChange={changeVisibility}
    content={({ initialFocusRef }) => <div id={panelId} className="moma-account-panel" role="group" aria-label={label}
      tabIndex={-1} ref={initialFocusRef}>
      {showSpaces ? <>
        <div className="moma-account-actions">
          <button ref={backButton} type="button" onClick={() => changeView(false)}>
            <ArrowLeft size={16} aria-hidden="true" />{english ? 'Back to account menu' : '返回账户菜单'}
          </button>
        </div>
        <div className="moma-account-identity"><strong>{switchLabel}</strong></div>
        <div className="moma-account-actions">
          {spaces.map(space => {
            const current = space.id === activeSpace?.id;
            return <button key={space.id} type="button" aria-current={current ? 'true' : undefined}
              disabled={busy || current} onClick={() => void runAction(() => onSwitchSpace(space.id))}>
              <span className="moma-account-copy">
                <strong>{spaceName(space)}</strong>
                {space.role && <small className="moma-account-meta">{space.role}</small>}
              </span>
              {current && <Check size={16} aria-hidden="true" />}
            </button>;
          })}
        </div>
      </> : <>
        <div className="moma-account-identity">
          <span className="moma-account-avatar" aria-hidden="true">{initial}</span>
          <div className="moma-account-copy">
            <strong>{name}</strong>
            {meta && <span className="moma-account-meta">{meta}</span>}
          </div>
        </div>
        {spaceSummary && (canSwitchSpace
          ? <button ref={spaceButton} className="moma-account-space" type="button" disabled={busy} onClick={() => changeView(true)}>
            {spaceSummary}
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          : <div className="moma-account-space">{spaceSummary}</div>)}
        {onAccount && <div className="moma-account-actions">
          <button type="button" onClick={() => { changeVisibility(false); onAccount(); }}>
            <UserRound size={16} aria-hidden="true" />{english ? 'Account center' : '账号中心'}
          </button>
        </div>}
        {onSignOut && <div className="moma-account-footer">
          <button type="button" disabled={busy} onClick={() => void runAction(onSignOut)}>
            <LogOut size={16} aria-hidden="true" />{english ? 'Sign out' : '退出登录'}
          </button>
        </div>}
      </>}
      {error && <p className="moma-account-meta" role="alert">{error}</p>}
    </div>}
  >
    <button ref={triggerButton} className="moma-account-trigger" type="button" aria-label={label + (english ? ', ' : '，') + name} aria-expanded={open}
      aria-controls={open ? panelId : undefined} title={name}>
      <span className="moma-account-avatar" aria-hidden="true">{initial}</span>
      <span className="moma-account-name">{name}</span>
      <ChevronDown size={14} aria-hidden="true" />
    </button>
  </Popover>;
}
