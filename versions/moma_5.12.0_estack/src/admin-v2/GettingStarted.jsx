import { useEffect, useState } from 'react';
import GuideGlossary from './GuideGlossary';
import AdminPageHeading from './AdminPageHeading';
import { Notice } from './ServiceUI';
import { Button, Card, Spin, Tabs } from './xa24/HaloUI.jsx';
import { parseOperationsGuide } from './model-operations-guide.mjs';
import fieldsSource from '../../MODEL_OPERATIONS_GUIDE_FIELDS.md?raw';
import { WORKBENCH_REQUIREMENTS_DOCUMENTS } from '../workbench-requirements.mjs';
import { openLogin } from '../login-navigation.mjs';

const [section] = parseOperationsGuide(fieldsSource);
const documentHead = /<head(?:\s[^>]*)?>/i;
const documentPolicy = [
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'">',
  '<meta name="referrer" content="no-referrer">',
].join('');

export function ModelOperationsGuide({ english }) {
  return <GuideGlossary section={section} english={english}/>;
}

function RequirementsDocument({ path, title, english }) {
  const [view, setView] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      const response = await fetch(path, { signal: controller.signal, credentials: 'same-origin' });
      if (controller.signal.aborted) return;
      if (!response.ok) {
        if (response.status === 401) openLogin();
        setView({ error: response.status });
        return;
      }
      const html = await response.text();
      if (controller.signal.aborted) return;
      if (!response.headers.get('Content-Type')?.startsWith('text/html') || !documentHead.test(html)) {
        throw new Error('Invalid requirements document');
      }
      // In srcDoc, a relative fragment otherwise resolves against the workbench URL.
      const protectedHtml = html.replace(documentHead, '$&' + documentPolicy)
        .replace(/(\shref=["'])#/gi, '$1about:srcdoc#');
      setView({ html: protectedHtml });
    }

    load().catch(() => {
      if (!controller.signal.aborted) setView({ error: 500 });
    });
    return () => controller.abort();
  }, [path, attempt]);

  if (!view) return <div className="p-5" role="status">
    <Spin /> {english ? 'Loading document…' : '正在加载文档…'}
  </div>;
  if (view.error === 403) return <Notice error>
    {english ? 'You do not have permission to view this document.' : '当前账号无权查看此文档。'}
  </Notice>;
  if (view.error) return <Notice error>
    {english ? 'The document could not be loaded.' : '文档加载失败。'}
    <Button theme="borderless" onClick={() => { setView(null); setAttempt(value => value + 1); }}>
      {english ? 'Retry' : '重试'}
    </Button>
  </Notice>;

  return <iframe
    title={title}
    srcDoc={view.html}
    sandbox="allow-popups allow-popups-to-escape-sandbox"
    referrerPolicy="no-referrer"
    style={{ display: 'block', width: '100%', height: 'max(24rem, calc(100dvh - 15rem))', border: 0 }}
  />;
}

export function RequirementsDocuments({ english }) {
  const heading = english ? 'Requirements Documents' : '需求文档';
  return <article className="admin-page-stack">
    <AdminPageHeading title={heading}/>
    <Card><Tabs type="line" keepDOM={false} aria-label={heading}>
      {WORKBENCH_REQUIREMENTS_DOCUMENTS.map(({ label, path, title }) => (
        <Tabs.TabPane key={path} itemKey={label} tab={label}>
          <RequirementsDocument key={path} path={path} title={title} english={english}/>
        </Tabs.TabPane>
      ))}
    </Tabs></Card>
  </article>;
}
