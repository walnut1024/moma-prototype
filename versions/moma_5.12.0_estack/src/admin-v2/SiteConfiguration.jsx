import { useEffect, useId, useRef, useState } from 'react';
import CustomerPortal from '../components/CustomerPortal';
import { resolvePortalRegions } from '../components/customer-portal-sections.mjs';
import { PORTAL_HOME_ENDPOINT, portalHomeUrl } from '../portal-home.mjs';
import {
  isPortalTemplate, MAX_PORTAL_DESCRIPTION, normalizePortalConfig, portalExampleId, portalExamples, portalLayouts,
  portalServiceCatalogue, portalTemplates, resolvePortalTemplate,
} from '../portal-templates.mjs';
import {
  DEFAULT_LOGIN_IMAGE, DEFAULT_SITE_LOGO, DEFAULT_SITE_TITLE, DEFAULT_USER_CONSOLE_NAME, DEFAULT_WORKBENCH_NAME,
  EMPTY_SITE_BRAND, IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_SITE_TEXT, MAX_SITE_URL,
  SITE_BRAND_ENDPOINT, SITE_IMAGES, readSiteConfig, siteImage,
} from '../site-config.mjs';
import { applyPublishedBrand, restoreSiteImage, useSiteConfigSnapshot } from '../useSiteConfig';
import AdminPageHeading from './AdminPageHeading';
import { approvalSubmissionHandled, cloudAdminRequest } from './admin-client.mjs';
import { useChannelText } from './channel-language';
import PortalRegionFields from './PortalRegionFields.jsx';
import { assertSiteImageDimensions, portalArtworkSpec, portalLogoSpec, siteImageSpecs } from './site-image-specs.mjs';
import { IconArrowDown, IconArrowUp, IconClose, IconMaximize, IconUpload } from './xa24/HaloIcons.jsx';
import { Banner, Button, Card, Checkbox, Form, Image, Input, RadioGroup, Select, Space, Tabs, TextArea, Toast, Typography } from './xa24/HaloUI.jsx';
import './site-configuration.css';

const portalModes = [
  { value: 'built-in', label: '模板门户' },
  { value: 'external', label: '外链门户' },
  { value: 'default', label: '默认首页' },
];
const templateOptions = Object.entries(portalExamples).map(([value, { label }]) => ({ value, label }));
const layoutWireframes = {
  panorama: ['copy', 'image', 'links'],
  catalog: ['copy', 'filters', 'rows'],
  playground: ['copy', 'example', 'links'],
};

function PortalLayoutThumbnail({ layout, heroMode }) {
  return <span className="site-config-layout-thumbnail" data-layout={layout} data-hero-mode={heroMode} aria-hidden="true">
    {layoutWireframes[layout].map(part => <span key={part} data-part={part} />)}
  </span>;
}

function renderPortalTemplateOption({ value, label }) {
  const { layout, heroMode } = portalTemplates[value];
  return <span className="site-config-template-option">
    <PortalLayoutThumbnail layout={layout} heroMode={heroMode} />
    <span className="site-config-template-caption">
      <strong>{label}</strong>
      {label !== portalLayouts[layout] && <small>{portalLayouts[layout]}</small>}
    </span>
  </span>;
}

const layoutOptions = Object.entries(portalLayouts).map(([value, label]) => ({
  value,
  label: <span className="site-config-layout-option">
    <PortalLayoutThumbnail layout={value} />
    <span>{label}</span>
  </span>,
}));
const defaultTemplate = 'workspace';
const previewModes = [{ value: 'desktop', label: '桌面' }, { value: 'mobile', label: '手机' }];
const heroModes = [{ value: 'separate', label: '标题在图上方' }, { value: 'overlay', label: '标题叠在图上' }];
const heroRegionNames = {
  panorama: '首屏与品牌大图', catalog: '目录页标题', playground: '接入引导',
};
const servicesRegionNames = { catalog: '目录检索与分类', playground: '开发服务入口' };
const regionNames = {
  playground: '体验任务与示例', scenarios: '应用场景', plans: '套餐选购指引',
  capabilities: '平台能力', advantages: '平台优势', final: '页尾行动区',
};
const brandFields = [
  ['userConsoleName', '用户控制台展示名称', DEFAULT_USER_CONSOLE_NAME],
  ['workbenchName', '管理工作台展示名称', DEFAULT_WORKBENCH_NAME],
  ['title', '浏览器标题', '留空使用默认标题'],
];
const imageSizeLimit = MAX_IMAGE_BYTES / 1024 + ' KB';
const imageFormats = 'PNG、JPEG、WebP、GIF、SVG、ICO';

function readImage(file) {
  const extension = file?.name.toLowerCase().split('.').at(-1);
  const mime = file?.type || (extension === 'ico' ? 'image/x-icon' : extension === 'svg' ? 'image/svg+xml' : '');
  if (!file || !IMAGE_TYPES.includes(mime) || !file.size) throw new Error('请选择有效的 ' + imageFormats + ' 图片。');
  if (file.size > MAX_IMAGE_BYTES) throw new Error('单张上传图片不能超过 ' + imageSizeLimit + '。请压缩后重试。');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('读取图片失败，请重新选择。'));
    reader.readAsDataURL(new Blob([file], { type: mime }));
  });
}

async function checkImage(src, label, spec) {
  const image = new window.Image();
  image.src = src;
  let timeout;
  try {
    await Promise.race([image.decode(), new Promise((_, reject) => { timeout = setTimeout(reject, 8000); })]);
  } catch {
    throw new Error(label + '无法加载，请检查图片或链接。');
  } finally {
    clearTimeout(timeout);
  }
  assertSiteImageDimensions(image.naturalWidth, image.naturalHeight, spec, label);
}

function SiteImageField({ field, spec, composition, prefix, value, disabled, onChange, onUpload }) {
  const t = useChannelText();
  const [key, label, fallback] = field;
  const id = prefix + '-image-' + key;
  const guideId = id + '-guide';
  const uploadErrorId = id + '-upload-error';
  const fileInput = useRef(null);
  const [uploadError, setUploadError] = useState('');
  const source = siteImage(value);
  const uploaded = value.startsWith('data:');

  async function chooseFile(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (!file) return;
    setUploadError('');
    try {
      await onUpload(file);
    } catch (error) {
      setUploadError(error.message);
    }
  }

  function changeValue(text) {
    setUploadError('');
    onChange(text);
  }

  return <Form.Slot label={{ text: label, name: id }}>
    {composition}
    <p id={guideId} className="site-config-image-guide">
      <span><strong>建议 {spec.width} × {spec.height} px</strong>。{spec.note}</span>
      <span>宽高上限 {spec.maxWidth} × {spec.maxHeight} px。本地单张 ≤ {imageSizeLimit}，支持 {imageFormats}。</span>
    </p>
    <div className="site-config-image">
      <div className="site-config-thumbnail">
        {(source || (!value && fallback)) && <Image key={source || fallback} src={source || fallback} alt={label + '预览'} width={96} height={56}
          preview={false} imgStyle={{ width: '100%', height: '100%', objectFit: 'contain' }} />}
      </div>
      <div className="site-config-image-controls">
        <Input id={id} value={uploaded ? '' : value} aria-label={label + ' URL'} disabled={disabled}
          aria-describedby={guideId} inputMode="url" maxLength={MAX_SITE_URL}
          placeholder="https://" onChange={changeValue} />
        <Space wrap>
          <input ref={fileInput} type="file" hidden accept={IMAGE_TYPES.join(',') + ',.ico,.svg'} disabled={disabled}
            onChange={chooseFile} />
          <Button icon={<IconUpload />} disabled={disabled} aria-label={'上传' + label}
            aria-describedby={uploadError ? guideId + ' ' + uploadErrorId : guideId}
            onClick={() => fileInput.current.click()}>{t('上传图片')}</Button>
          <Button disabled={disabled || !value} aria-label={'恢复默认' + label} onClick={() => changeValue('')}>{t('恢复默认')}</Button>
        </Space>
        {uploadError && <p id={uploadErrorId} className="site-config-image-error" role="alert">{uploadError}</p>}
      </div>
    </div>
  </Form.Slot>;
}

function useSiteSetting(endpoint, loadError) {
  const [record, setRecord] = useState(null);
  const [issue, setIssue] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const operation = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    cloudAdminRequest(endpoint, { signal: controller.signal }).then(
      value => { if (!controller.signal.aborted) setRecord(value); },
      () => { if (!controller.signal.aborted) setIssue(new Error(loadError)); },
    );
    return () => controller.abort();
  }, [endpoint, loadError, attempt]);
  useEffect(() => () => operation.current?.abort(), []);

  const blocked = !record || issue?.status === 409;

  function reload() {
    setRecord(null);
    setIssue(null);
    setAttempt(value => value + 1);
  }

  function clearError() {
    if (!blocked) setIssue(null);
  }

  async function save(prepare) {
    if (blocked || operation.current) return null;
    const controller = new AbortController();
    operation.current = controller;
    setIssue(null);
    setSaving(true);
    try {
      const fields = await prepare();
      if (controller.signal.aborted) return null;
      const saved = await cloudAdminRequest(endpoint, {
        method: 'POST', signal: controller.signal, body: { expectedRevision: record.revision, ...fields },
      });
      if (controller.signal.aborted) return null;
      setRecord(saved);
      return saved;
    } catch (error) {
      if (controller.signal.aborted) return null;
      if (error.approval) return { approval: error.approval };
      if (!approvalSubmissionHandled(error)) setIssue(error);
      return null;
    } finally {
      operation.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return { record, issue, blocked, saving, reload, clearError, save };
}

function SettingError({ setting, disabled, onReload }) {
  if (!setting.issue) return null;
  const conflict = setting.issue.status === 409;
  return <Banner className="site-config-error" type={conflict ? 'warning' : 'danger'} closeIcon={null} description={
    <Space wrap>
      <span>{setting.issue.message}</span>
      {(conflict || !setting.record) && <Button size="small" onClick={onReload} disabled={disabled}>
        {conflict ? '放弃更改并载入' : '重试'}
      </Button>}
    </Space>
  } />;
}

function LoginBrandPreview({ brand }) {
  const name = brand.userConsoleName?.trim() || DEFAULT_USER_CONSOLE_NAME;
  return <Card className="site-config-login-preview-card" title="登录页预览" padding={12}>
    <div className="site-config-login-preview">
      <div className="site-config-login-browser">
        <img src={siteImage(brand.favicon) || DEFAULT_SITE_LOGO} alt=""
          onError={event => restoreSiteImage(event, DEFAULT_SITE_LOGO)} />
        <span>{brand.title?.trim() || DEFAULT_SITE_TITLE}</span>
      </div>
      <div className="site-config-login-header">
        <img src={siteImage(brand.logo) || DEFAULT_SITE_LOGO} alt=""
          onError={event => restoreSiteImage(event, DEFAULT_SITE_LOGO)} />
        <span>{name}</span>
      </div>
      <div className="site-config-login-body">
        <div className="site-config-login-brand">
          <strong>{name}</strong>
          <img src={siteImage(brand.loginImage) || DEFAULT_LOGIN_IMAGE} alt=""
            onError={event => restoreSiteImage(event, DEFAULT_LOGIN_IMAGE)} />
        </div>
        <div className="site-config-login-form" aria-hidden="true">
          <strong>登录</strong>
          <span>账号</span>
          <span>密码</span>
          <b>登录</b>
        </div>
      </div>
    </div>
  </Card>;
}

async function checkedImage(value, saved, label, spec) {
  const text = value.trim();
  if (!text) return '';
  const src = siteImage(text);
  if (!src) throw new Error(label + '须使用有效的 HTTP 或 HTTPS 图片链接，或上传支持的图片。');
  if (src !== saved) await checkImage(src, label, spec);
  return src;
}

function useSiteImageUpload(fieldUpdate, setting) {
  const [uploading, setUploading] = useState(false);
  const uploadInProgress = useRef(false);
  async function upload(key, file, label, spec) {
    if (uploadInProgress.current) return;
    uploadInProgress.current = true;
    setting.clearError();
    setUploading(true);
    try {
      const source = await readImage(file);
      await checkImage(source, label, spec);
      fieldUpdate(key, source);
    } finally {
      uploadInProgress.current = false;
      setUploading(false);
    }
  }
  return { uploading, upload };
}

function portalEditorValue(record) {
  if (isPortalTemplate(record?.template)) {
    return { mode: 'built-in', template: record.template, url: '', config: record.config ?? {} };
  }
  const url = record?.template ? '' : record?.url ?? '';
  return {
    mode: url ? 'external' : 'default',
    url,
    template: defaultTemplate,
    config: {},
  };
}

function ServiceEditor({ enabled, disabled, onChange }) {
  const [announcement, setAnnouncement] = useState('');
  const serviceIds = [...enabled, ...Object.keys(portalServiceCatalogue).filter(id => !enabled.includes(id))];

  function move(id, offset) {
    const position = enabled.indexOf(id);
    const target = position + offset;
    const next = [...enabled];
    [next[position], next[target]] = [next[target], next[position]];
    onChange(next);
    setAnnouncement(portalServiceCatalogue[id].label + '已移至第 ' + (target + 1) + ' 位。');
  }

  return <fieldset className="site-config-portal-services">
    <legend>常用服务</legend>
    <ol>
      {serviceIds.map(id => {
        const index = enabled.indexOf(id);
        const checked = index !== -1;
        const label = portalServiceCatalogue[id].label;
        return <li key={id}>
          <Checkbox checked={checked} disabled={disabled} onChange={() => {
            onChange(checked ? enabled.filter(item => item !== id) : [...enabled, id]);
            setAnnouncement('');
          }}>{label}</Checkbox>
          {checked && <Space>
            <Button size="small" theme="borderless" icon={<IconArrowUp aria-hidden="true" />}
              aria-label={'上移' + label} disabled={disabled || index === 0} onClick={() => move(id, -1)} />
            <Button size="small" theme="borderless" icon={<IconArrowDown aria-hidden="true" />}
              aria-label={'下移' + label} disabled={disabled || index === enabled.length - 1} onClick={() => move(id, 1)} />
          </Space>}
        </li>;
      })}
    </ol>
    <span className="sr-only" role="status">{announcement}</span>
  </fieldset>;
}

function PortalRegion({ title, children, initiallyOpen, onOpen }) {
  return <details className="site-config-region" open={initiallyOpen}
    onToggle={event => { if (event.currentTarget.open) onOpen(); }}>
    <summary>{title}</summary>
    <div className="site-config-region-body">{children}</div>
  </details>;
}

function portalArtworkField({ template, config }, { layout, heroMode }) {
  const inTrial = layout === 'playground' &&
    (config.regions?.playground?.trials ?? resolvePortalRegions(template, layout).trials).length > 0;
  return {
    inTrial,
    label: inTrial ? '体验区图片' : '首屏图片',
    spec: portalArtworkSpec(layout, heroMode, inTrial),
  };
}

function PortalFields({ setting, value, disabled, siteLogo, siteName, addressError, addressInput, invalidRegions, update, upload, onReload }) {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [fullscreen, setFullscreen] = useState(false);
  const previewDialog = useRef(null);
  const inlinePreview = useRef(null);
  const previewTitleId = useId();
  const regionsTitleId = useId();
  const builtIn = value.mode === 'built-in';
  const exampleId = selectedTemplate ?? portalExampleId(value.template);
  const template = portalExamples[exampleId];
  const savedTemplate = setting.record?.template;
  const unavailableTemplate = savedTemplate && !isPortalTemplate(savedTemplate);
  const resolved = builtIn ? resolvePortalTemplate(value.template, value.config, siteLogo) : null;
  const defaults = builtIn ? resolvePortalTemplate(value.template, { layout: resolved.layout, heroMode: resolved.heroMode }, siteLogo) : null;
  const layout = resolved?.layout;
  const regionDefaults = builtIn ? resolvePortalRegions(value.template, layout, {}, resolved) : null;
  const allRegions = value.config.regions ?? {};
  const overrides = allRegions[layout] ?? {};
  const artwork = builtIn ? portalArtworkField(value, resolved) : null;
  const previewSizes = <RadioGroup type="button" aria-label="预览尺寸" value={previewDevice} options={previewModes}
    onChange={event => setPreviewDevice(event.target.value)} />;
  const preview = <CustomerPortal templateId={value.template} config={value.config} siteLogo={siteLogo} siteName={siteName} preview />;

  function updateConfig(change) {
    update({ config: { ...value.config, ...change } });
  }

  function updateRegions(next) {
    const regions = { ...allRegions };
    if (Object.keys(next).length) regions[layout] = next;
    else delete regions[layout];
    updateConfig({ regions });
  }

  function showRegion(name) {
    const container = inlinePreview.current;
    const target = container?.querySelector(`[data-portal-region="${name}"]`);
    if (!target) return;
    container.scrollTop += target.getBoundingClientRect().top - container.getBoundingClientRect().top;
  }

  function regionFields(region) {
    return <PortalRegionFields region={region} layout={layout} defaults={regionDefaults} overrides={overrides}
      disabled={disabled} onChange={updateRegions} />;
  }

  function imageField(key, label, spec, composition) {
    return <SiteImageField key={value.template + ':' + key} field={[key, label, defaults[key]]} spec={spec} composition={composition}
      prefix="portal" value={value.config[key] ?? ''} disabled={disabled}
      onChange={text => updateConfig({ [key]: text })} onUpload={file => upload(key, file, label, spec)} />;
  }

  function renderRegion(region, image, target = region) {
    return <PortalRegion key={region} title={regionNames[region]} onOpen={() => showRegion(target)}>
      {image && imageField('image', artwork.label, artwork.spec)}
      {regionFields(region)}
    </PortalRegion>;
  }

  return <div className={builtIn ? 'site-config-portal-grid' : undefined}>
    <Card className="site-config-card">
      <Form.Slot label={{ id: 'site-portal-mode-label', text: '门户首页' }}>
        <RadioGroup aria-labelledby="site-portal-mode-label" type="button" className="site-config-portal-modes"
          value={value.mode} options={portalModes} disabled={disabled} onChange={event => update({ mode: event.target.value })} />
      </Form.Slot>
      <SettingError setting={setting} disabled={setting.saving} onReload={() => {
        setSelectedTemplate(null);
        onReload();
      }} />
      {unavailableTemplate && <Banner className="site-config-error" type="warning" closeIcon={null}
        description="已保存的门户模板已停用，站点显示默认首页。你可以选择新的模板并保存启用。" />}
      {value.mode === 'external' && <Form.Slot label={{ text: '门户首页地址', name: 'site-portal-home', required: true }}
        error={addressError ? <span id="site-portal-address-error" role="alert">{addressError}</span> : undefined}>
        <Input id="site-portal-home" ref={addressInput} value={value.url} maxLength={MAX_SITE_URL}
          inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://" required disabled={disabled}
          aria-invalid={Boolean(addressError)} aria-describedby={addressError ? 'site-portal-address-error' : undefined}
          onChange={url => update({ url })} />
      </Form.Slot>}
      {builtIn && <>
        <Form.Slot label={{ id: 'site-portal-layout-label', text: '门户布局' }}>
          <RadioGroup type="card" className="site-config-layout-options" aria-labelledby="site-portal-layout-label"
            value={layout} options={layoutOptions} disabled={disabled}
            onChange={event => updateConfig({ layout: event.target.value, heroMode: resolved.heroMode })} />
        </Form.Slot>
        <Form.Slot label={{ id: 'site-portal-template-label', text: '内容样例' }}>
          <div className="site-config-portal-controls">
            <Select className="site-config-portal-select" aria-labelledby="site-portal-template-label"
              value={exampleId} optionList={templateOptions}
              renderItem={renderPortalTemplateOption}
              disabled={disabled} onChange={setSelectedTemplate} />
            <Button disabled={disabled || !template} onClick={() => update({
              template: template.template,
              config: template.config,
            })}>应用样例</Button>
          </div>
        </Form.Slot>
        <section className="site-config-region-list" aria-labelledby={regionsTitleId}>
          <Typography.Title heading={5} component="h2" id={regionsTitleId}>区域配置</Typography.Title>
          {invalidRegions && <p className="site-config-region-error" role="status">请填写已添加项目的标题和体验示例，或移除空项目后保存。</p>}
          <PortalRegion title={heroRegionNames[layout] ?? '首屏介绍'} initiallyOpen onOpen={() => showRegion('hero')}>
            <Form.Slot label={{ text: '门户标题', name: 'site-portal-title' }}>
              <Input id="site-portal-title" value={value.config.title ?? ''} placeholder={defaults.title}
                maxLength={MAX_SITE_TEXT} disabled={disabled} onChange={title => updateConfig({ title })} />
            </Form.Slot>
            <Form.Slot label={{ text: '引导语', name: 'site-portal-description' }}>
              <TextArea id="site-portal-description" value={value.config.description ?? ''} placeholder={defaults.description}
                rows={3} maxLength={MAX_PORTAL_DESCRIPTION} disabled={disabled} onChange={description => updateConfig({ description })} />
            </Form.Slot>
            {imageField('logo', '门户 Logo', portalLogoSpec)}
            {!artwork.inTrial && imageField('image', artwork.label, artwork.spec, layout === 'panorama' &&
              <div className="site-config-image-composition">
                <span id="site-portal-hero-mode-label">主图排版</span>
                <RadioGroup type="button" aria-labelledby="site-portal-hero-mode-label" options={heroModes}
                  value={resolved.heroMode} disabled={disabled}
                  onChange={event => updateConfig({ heroMode: event.target.value })} />
              </div>)}
            {regionFields('hero')}
          </PortalRegion>
          {layout === 'playground' && renderRegion('playground', artwork.inTrial, 'trials')}
          <PortalRegion title={servicesRegionNames[layout] ?? '常用服务'} onOpen={() => showRegion('services')}>
            {regionFields('services')}
            {layout === 'catalog' && regionFields('catalog')}
            <ServiceEditor enabled={resolved.services} disabled={disabled} onChange={services => updateConfig({ services })} />
          </PortalRegion>
          {layout === 'catalog' && resolved.services.includes('plans') && renderRegion('plans')}
          {renderRegion('capabilities')}
          {renderRegion('advantages')}
          {renderRegion('scenarios')}
          {renderRegion('final')}
        </section>
      </>}
    </Card>
    {builtIn && <Card className="site-config-portal-preview-card" padding={12}>
      <div className="site-config-portal-preview-toolbar">
        <Typography.Title heading={5} component="h2">实时预览</Typography.Title>
        <div className="site-config-portal-preview-actions">
          {previewSizes}
          <Button aria-haspopup="dialog" icon={<IconMaximize aria-hidden="true" />} onClick={() => {
            previewDialog.current.showModal();
            setFullscreen(true);
          }}>全屏预览</Button>
        </div>
      </div>
      <div ref={inlinePreview} className="site-config-portal-preview" data-device={previewDevice}>{preview}</div>
      <dialog ref={previewDialog} className="site-config-portal-fullscreen" aria-labelledby={previewTitleId}
        onClose={() => setFullscreen(false)}>
        <header className="site-config-portal-preview-toolbar">
          <Typography.Title heading={5} component="h2" id={previewTitleId}>门户全屏预览</Typography.Title>
          <div className="site-config-portal-preview-actions">
            <Button icon={<IconClose aria-hidden="true" />} onClick={() => previewDialog.current.close()}>退出全屏</Button>
            {previewSizes}
          </div>
        </header>
        {fullscreen && <div className="site-config-portal-preview" data-device={previewDevice}>{preview}</div>}
      </dialog>
    </Card>}
  </div>;
}

export default function SiteConfiguration({ dirtyRef, initialTab }) {
  const t = useChannelText();
  const [active, setActive] = useState(initialTab === 'portal' ? 'portal' : 'brand');
  const [brandDraft, setBrandDraft] = useState(null);
  const [portalDraft, setPortalDraft] = useState(null);
  const [addressError, setAddressError] = useState('');
  const addressInput = useRef(null);
  const brand = useSiteSetting(SITE_BRAND_ENDPOINT, '基础配置加载失败。');
  const portal = useSiteSetting(PORTAL_HOME_ENDPOINT, '门户配置加载失败。');
  const localBrand = readSiteConfig(useSiteConfigSnapshot());
  const legacyBrand = Object.fromEntries(Object.keys(EMPTY_SITE_BRAND).filter(key => localBrand[key])
    .map(key => [key, localBrand[key]]));
  const canImportLegacy = brand.record?.revision === 0 && Object.keys(legacyBrand).length > 0;
  const savedBrand = brand.record?.brand ?? {};
  const brandValue = brandDraft ?? savedBrand;
  const savedPortal = portalEditorValue(portal.record);
  const portalValue = portalDraft ?? savedPortal;
  const invalidRegions = portalValue.mode === 'built-in' && portalValue.config.regions != null
    && !normalizePortalConfig({ regions: portalValue.config.regions });

  function updateBrand(key, text) {
    brand.clearError();
    setBrandDraft(previous => ({ ...(previous ?? savedBrand), [key]: text }));
  }

  function updatePortal(change) {
    portal.clearError();
    setAddressError('');
    setPortalDraft({ ...portalValue, ...change });
  }

  const brandImages = useSiteImageUpload(updateBrand, brand);
  const portalImages = useSiteImageUpload((key, text) => {
    updatePortal({ config: { ...portalValue.config, [key]: text } });
  }, portal);
  const brandBusy = brand.saving || brandImages.uploading;
  const portalBusy = portal.saving || portalImages.uploading;
  const brandChanged = Boolean(brandDraft && Object.keys(brandValue).some(key => brandValue[key] !== savedBrand[key]));
  const portalChanged = portalValue.mode !== savedPortal.mode || (
    portalValue.mode === 'external' && portalValue.url !== savedPortal.url
  ) || (portalValue.mode === 'built-in' && (
    portalValue.template !== savedPortal.template || JSON.stringify(portalValue.config) !== JSON.stringify(savedPortal.config)
  ));

  useEffect(() => {
    dirtyRef.current = brandChanged || portalChanged || brandBusy || portalBusy;
    return () => { dirtyRef.current = false; };
  }, [dirtyRef, brandChanged, portalChanged, brandBusy, portalBusy]);

  async function saveBrand() {
    if (!brandChanged || brandBusy) return;
    const saved = await brand.save(async () => {
      const next = Object.fromEntries(brandFields.map(([key]) => [key, (brandValue[key] ?? '').trim()]));
      const images = await Promise.all(SITE_IMAGES.map(async ([key, label]) =>
        [key, await checkedImage(brandValue[key] ?? '', savedBrand[key], label, siteImageSpecs[key])]));
      return { brand: { ...next, ...Object.fromEntries(images) } };
    });
    if (!saved) return;
    setBrandDraft(null);
    if (saved.approval) return;
    applyPublishedBrand(saved);
    Toast.success('基础配置已保存');
  }

  async function savePortal() {
    if (!portalChanged || portalBusy || invalidRegions) return;
    const external = portalValue.mode === 'external';
    const url = external ? portalHomeUrl(portalValue.url, location.origin) : '';
    if (external && !url) {
      setAddressError('请填写有效的 HTTP 或 HTTPS 门户地址。门户地址应与 MoMA 首页不同。');
      addressInput.current?.focus();
      return;
    }
    const template = portalValue.mode === 'built-in' ? portalValue.template : '';
    const saved = await portal.save(async () => {
      if (!template) return { template, url, config: {} };
      const artwork = portalArtworkField(portalValue, resolvePortalTemplate(template, portalValue.config));
      const images = await Promise.all([['logo', '门户 Logo', portalLogoSpec], ['image', artwork.label, artwork.spec]]
        .filter(([key]) => portalValue.config[key] != null)
        .map(async ([key, label, spec]) => [key, await checkedImage(portalValue.config[key], savedPortal.config[key], label, spec)]));
      return { template, url, config: { ...portalValue.config, ...Object.fromEntries(images) } };
    });
    if (!saved) return;
    setPortalDraft(null);
    if (!saved.approval) Toast.success('门户配置已保存');
  }

  return <section className="admin-page-stack">
    <AdminPageHeading title={t('站点配置')}>
      {active === 'brand' ? <Button theme="solid" onClick={saveBrand} disabled={brand.blocked || brandBusy || !brandChanged}
        loading={brand.saving}>保存基础配置</Button> : <Button theme="solid" onClick={savePortal}
        disabled={portal.blocked || portalBusy || !portalChanged || invalidRegions} loading={portal.saving}>
        {portalValue.mode === 'default' ? '保存门户配置' : '保存并启用'}
      </Button>}
    </AdminPageHeading>
    <Tabs aria-label="站点配置" activeKey={active} onChange={setActive} keepDOM>
      <Tabs.TabPane itemKey="brand" tab="基础配置">
        <div className="site-config-brand-grid">
          <Card className="site-config-card">
            <SettingError setting={brand} disabled={brandBusy} onReload={() => { setBrandDraft(null); brand.reload(); }} />
            {canImportLegacy && <div className="site-config-import-brand">
              <Button disabled={brand.blocked || brandBusy} onClick={() => {
                brand.clearError();
                setBrandDraft({ ...brandValue, ...legacyBrand });
              }}>导入浏览器内的旧配置</Button>
            </div>}
            {brandFields.map(([key, label, placeholder]) => <Form.Slot key={key} label={{ text: label, name: 'site-' + key }}>
              <Input id={'site-' + key} value={brandValue[key] ?? ''} maxLength={MAX_SITE_TEXT}
                placeholder={placeholder} disabled={brand.blocked || brandBusy} onChange={value => updateBrand(key, value)} />
            </Form.Slot>)}
            {SITE_IMAGES.map(field => {
              const [key, label] = field;
              const spec = siteImageSpecs[key];
              return <SiteImageField key={key} field={field} spec={spec} prefix="site" value={brandValue[key] ?? ''}
                disabled={brand.blocked || brandBusy} onChange={value => updateBrand(key, value)}
                onUpload={file => brandImages.upload(key, file, label, spec)} />;
            })}
          </Card>
          <LoginBrandPreview brand={brandValue} />
        </div>
      </Tabs.TabPane>
      <Tabs.TabPane itemKey="portal" tab="门户配置">
        <PortalFields setting={portal} value={portalValue} disabled={portal.blocked || portalBusy}
          siteLogo={savedBrand.logo} siteName={savedBrand.userConsoleName}
          addressError={addressError} addressInput={addressInput} invalidRegions={invalidRegions} update={updatePortal}
          upload={portalImages.upload} onReload={() => { setPortalDraft(null); setAddressError(''); portal.reload(); }} />
      </Tabs.TabPane>
    </Tabs>
  </section>;
}
