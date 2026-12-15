import { useChannelText } from './channel-language';
import {
  XaButton as Button, XaInput as Input, XaTypography as Typography, XaSelect as Select, XaField as Field,
} from './xa24/HaloComponents.jsx';
import { channelProtocolPaths, channelProtocolUsesFullAddress } from './channel-connection-directory';
import { API_FORMATS, formatForId } from './api-formats';
import { channelEndpointMatches, connectionRequestUrl } from './channel-interface';
import { protocolSelectOptions } from './workbench-protocol';

export function ReadOnlyChannelProtocolFields({ interfaceType, endpointPath, baseUrl }) {
  const t = useChannelText();
  const format = formatForId(interfaceType)?.name ?? '';
  return <>
    {[
      ['接口格式', format],
      ['接口端点', endpointPath],
      ['服务地址', baseUrl],
    ].map(([name, value]) => <Field key={name} label={t(name)}>
      <Input aria-label={t(name)} value={value ?? ''} readonly/>
    </Field>)}
  </>;
}

export default function ChannelProtocolFields({
  protocol, baseUrl, allowHttp, disabled, current, root, allowCustom, endpointPath, onProtocolChange, onBaseUrlChange, onEndpointPathChange,
  readOnlyEndpoint = false, showHelp,
}) {
  const t = useChannelText();
  const format = formatForId(protocol);
  const options = protocolSelectOptions(t);
  if (format && !API_FORMATS.some(item => item.id === protocol)) {
    options.unshift({ value: protocol, label: format.name, disabled: true });
  }
  const paths = channelProtocolPaths({ interfaceType: protocol, baseUrl, allowHttp }, current);
  const editable = Boolean(onEndpointPathChange && format);
  const displayedPath = endpointPath ?? paths[0];
  const fullAddress = current && channelProtocolUsesFullAddress(protocol, current);
  const composeAddress = !fullAddress && (readOnlyEndpoint || editable);
  const base = baseUrl.trim().replace(/\/+$/, '');
  const repeated = composeAddress && displayedPath && base.endsWith(displayedPath);
  const mismatch = composeAddress && format && displayedPath && base && !channelEndpointMatches(protocol, base, displayedPath);
  const suggestedBase = repeated ? base.slice(0, -displayedPath.length) : root;
  const addressLabel = t(fullAddress ? '完整请求地址' : '服务地址');
  const pathHelp = readOnlyEndpoint ? '接口端点由接口格式决定。' : '接口端点随接口格式带出。可填写自定义路径，以 / 开头。';
  const addressHelp = readOnlyEndpoint ? '填写上游服务的基础地址，保留路径和版本前缀。' : '填写上游服务的基础地址，端点路径单独配置。';
  return <>
    <Field label={t('接口格式')} required help={showHelp ? t('选择上游 API 使用的接口格式。') : undefined}><Select aria-label={t('接口格式')}
      className="channel-format-select" optionList={options}
      value={protocol && protocol !== 'custom' ? protocol : undefined}
      placeholder={t(protocol === 'custom' ? '自定义 API' : '请选择接口格式')}
      disabled={disabled} showClear={allowCustom}
      onChange={value => onProtocolChange(value || 'custom')}/></Field>
    {!fullAddress && <Field label={t('接口端点')} required={!readOnlyEndpoint && (editable || showHelp)} help={showHelp ? t(pathHelp) : undefined}>
      {readOnlyEndpoint || onEndpointPathChange && (editable || !protocol) ?
        <Input aria-label={t('接口端点')} value={displayedPath ?? ''} maxLength={2048} readonly={readOnlyEndpoint}
          disabled={disabled || !composeAddress} onChange={onEndpointPathChange}
          placeholder={!displayedPath ? t('请选择接口格式') : undefined}/> :
        <div aria-live="polite" style={{ overflowWrap: 'anywhere' }}>
          {paths.length ? paths.map(path => <div key={path}><Typography.Text code>{path}</Typography.Text></div>) : '—'}
        </div>}
    </Field>}
    <Field label={addressLabel} required help={showHelp && !fullAddress ? t(addressHelp) : undefined}
      hint={protocol && !composeAddress ? t(fullAddress ? '填写完整请求地址' : '填写服务地址') : undefined}>
      <Input aria-label={addressLabel} value={baseUrl} maxLength={2048} disabled={disabled} onChange={onBaseUrlChange}/>
    </Field>
    {repeated && <Typography.Text type="danger" role="alert">{t('服务地址已包含接口端点，请删除服务地址末尾的重复部分')}</Typography.Text>}
    {!repeated && mismatch && <Typography.Text type="danger" role="alert">{t('请核对服务地址的版本和接口端点。')}</Typography.Text>}
    {composeAddress && !repeated && !mismatch && base && displayedPath && <Field label={t('完整请求地址')}>
      <Typography.Text code aria-live="polite" style={{ overflowWrap: 'anywhere' }}>{connectionRequestUrl(baseUrl.trim(), displayedPath)}</Typography.Text>
    </Field>}
    {suggestedBase && <Button theme="borderless" disabled={disabled} onClick={() => onBaseUrlChange(suggestedBase)}>{t('使用建议的服务地址')} {suggestedBase}</Button>}
  </>;
}
