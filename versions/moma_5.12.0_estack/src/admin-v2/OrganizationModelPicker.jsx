import { modelServiceDisplayId } from '../model-identities.mjs';
import { useId, useState } from 'react';
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from '../components/FilterControls';
import AdminTable from './AdminTable';
import { AdminSideSheet } from './AdminOverlay';
import { useChannelText } from './channel-language';
import { IconSearch } from './xa24/HaloIcons.jsx';
import { Banner, Button, Checkbox, Input, Space, Typography } from './xa24/HaloUI.jsx';

export const modelSearchPlaceholder = '搜索服务名称、模型 ID 或服务 ID';

export function modelAuthorizationMatches(row, query) {
  return [row.name, row.serviceIds, row.callIds].some(value=>value.toLowerCase().includes(query));
}

export function AuthorizationServiceName({ row }) {
  return <div className="organization-model-service-name">
    <Typography.Text>{row.name}</Typography.Text>
    <Typography.Text type="tertiary" size="small" ellipsis={{showTooltip:true}}>{row.serviceIds ? row.serviceIds.split('、').map(modelServiceDisplayId).join('、') : '—'}</Typography.Text>
  </div>;
}

export default function OrganizationModelPicker({ rows, modelIds, onChange, cancel, submit, saving, disabled, error }) {
  const t = useChannelText();
  const formId = useId();
  const [query,setQuery] = useState('');
  const [onlySelected,setOnlySelected] = useState(false);
  const [page,setPage] = useState(1);
  const [size,setSize] = useState(DEFAULT_PAGE_SIZE);
  const selected = new Set(modelIds);
  const term = query.trim().toLowerCase();
  const filtered = rows.filter(row=>modelAuthorizationMatches(row,term) && (!onlySelected || selected.has(row.id)));
  const current = Math.min(page,Math.max(1,Math.ceil(filtered.length/size)));
  const allSelected = filtered.length > 0 && filtered.every(row=>selected.has(row.id));
  const partiallySelected = !allSelected && filtered.some(row=>selected.has(row.id));
  const toggleFiltered = () => {
    for (const {id} of filtered) {
      if (allSelected) selected.delete(id);
      else selected.add(id);
    }
    onChange([...selected]);
  };
  const toggleRow = id => onChange(selected.has(id) ? modelIds.filter(value=>value!==id) : [...modelIds,id]);
  const footer = <>
    <Typography.Text className="organization-model-selection-count" role="status">{t('已选 {count} 项', '{count} selected').replace('{count}',modelIds.length)}</Typography.Text>
    <Space><Button onClick={cancel} disabled={saving}>{t('取消')}</Button>
      <Button form={formId} htmlType="submit" theme="solid" loading={saving} disabled={disabled || saving}>{t('授权')}</Button></Space>
  </>;
  return <AdminSideSheet visible title={t('授权模型服务')} placement="right" width={840}
    className="organization-model-picker" onCancel={cancel} closeOnEsc={!saving} footer={footer}>
    <form id={formId} className="organization-model-picker-form" onSubmit={submit}>
      <Typography.Paragraph className="organization-model-picker-note">
        {t('可授权的模型服务来自「模型服务」模块，仅显示服务中且尚未授权给当前单位的服务。', 'Select running model services that are not yet authorized for this organization.')}
      </Typography.Paragraph>
      <div className="organization-model-picker-filters">
        <Input className="organization-model-search" value={query} disabled={saving} showClear aria-label={t(modelSearchPlaceholder, 'Search by service name, model ID, or service ID')}
          placeholder={t(modelSearchPlaceholder, 'Search by service name, model ID, or service ID')} suffix={<IconSearch aria-hidden="true"/>}
          onChange={value=>{setQuery(value);setPage(1);}} onKeyDown={event=>{if (event.key==='Enter') event.preventDefault();}}/>
        <Checkbox checked={onlySelected} disabled={saving || (!modelIds.length && !onlySelected)}
          onChange={()=>{setOnlySelected(value=>!value);setPage(1);}}>{t('仅看已选', 'Show selected only')}</Checkbox>
      </div>
      <AdminTable rowKey="id" dataSource={filtered.slice((current-1)*size,current*size)} scroll={{ x:'max(100%, 540px)' }}
        aria-label={t('可授权模型服务', 'Available model services')}
        empty="暂无符合条件的模型服务"
        pagination={filtered.length ? { currentPage:current,pageSize:size,total:filtered.length,pageSizeOpts:PAGE_SIZES,showTotal:true,showSizeChanger:true,
          onPageChange:setPage,onPageSizeChange:value=>{setSize(value);setPage(1);} } : false}
        columns={[
          { key:'select',width:64,align:'center',title:<>
            <span id={formId+'-select-all'} className="sr-only">{t('全选当前筛选结果', 'Select all search results')}</span>
            <Checkbox aria-labelledby={formId+'-select-all'} checked={allSelected} indeterminate={partiallySelected}
              disabled={saving || !filtered.length} onChange={toggleFiltered}/>
          </>,
            render:(_,row)=><Checkbox aria-label={t('选择模型服务')+' '+row.name} checked={selected.has(row.id)} disabled={saving}
              onChange={()=>toggleRow(row.id)}/> },
          { title:'模型服务名称 / 模型服务 ID',render:(_,row)=><AuthorizationServiceName row={row}/> },
          { title:'模型 ID',dataIndex:'callIds' },
        ]}/>
      {error && <Banner type="danger" closeIcon={null} description={error}/>}
    </form>
  </AdminSideSheet>;
}
