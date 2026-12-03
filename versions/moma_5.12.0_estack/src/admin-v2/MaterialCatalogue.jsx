import { useChannelText } from './channel-language';
import { uiModified } from '../prototype-ui.mjs';
import Table from './AdminTable';
import { useMemo, useRef, useState } from 'react';
import { Banner, Button, Input, Select, Space, Tooltip, Typography } from './xa24/HaloUI.jsx';
import { AdminModal as Modal } from './AdminOverlay';
import { IconPlus, IconSearch } from './xa24/HaloIcons.jsx';
import { libraryRemovalIssue, modelCatalogue, modelReleaseOrder, MODEL_CATALOGUE_TYPES } from './model-library';
import { MODEL_TYPES, modelCategory } from './model-management';
import { materialDrawerSide } from './model-material-drawer';
import { materialContextLabel } from './model-material-fields';
import { modelProfileDraft } from './model-profile';
import { classificationIndex, modelClassification, modelClassificationFor } from './model-classification';
import MaterialLogo from './MaterialLogo';

export default function MaterialCatalogue({ state, ops }) {
  const translateLabel = useChannelText();
  const [query, setQuery] = useState(''), [type, setType] = useState('all'), [removing, setRemoving] = useState(null), [busy, setBusy] = useState(false);
  const [authorId, setAuthorId] = useState(), [seriesId, setSeriesId] = useState();
  const trigger = useRef(null);
  const search = useRef(null);
  const [pagination,setPagination]=useState({currentPage:1,pageSize:20});
  const open = (event, record, mode, tab = null) => { trigger.current = event.currentTarget; ops.go({ view: 'template', template: record.id, materialMode: mode, materialTab: tab, drawerSide: materialDrawerSide(event.currentTarget.getBoundingClientRect(), window.innerWidth) }, { preserveScroll: true }); };
  const dictionary = useMemo(() => modelClassification(state), [state]);
  const classified = useMemo(() => {
    const index = classificationIndex(dictionary);
    return modelCatalogue(state).sort(modelReleaseOrder).map(row => ({ ...row, classification: modelClassificationFor(index, row) }));
  }, [state, dictionary]);
  const rows = classified.filter(({ name, modelId, type: rowType, classification }) => {
    const { author, series, authorName, seriesName } = classification;
    const text = [name, modelId, authorName, seriesName, author?.name, series?.name, ...(author?.aliases || []), ...(series?.aliases || [])].join(' ').toLowerCase();
    return text.includes(query.trim().toLowerCase()) && (type === 'all' || modelCategory(rowType) === type)
      && (!authorId || (authorId === 'pending' ? Boolean(authorName && !author) : author?.id === authorId))
      && (!seriesId || (seriesId === 'pending' ? Boolean(seriesName && !series) : series?.id === seriesId));
  });
  const firstPage = () => setPagination(current => ({ ...current, currentPage: 1 }));
  const authorNames = new Map(dictionary.authors.map(row => [row.id, row.name]));
  const options = (entries, pending) => [
    ...entries.map(row => ({
      value: row.id,
      label: row.name + (row.authorId && !authorId ? ' · ' + authorNames.get(row.authorId) : ''),
    })),
    ...(pending ? [{ value: 'pending', label: '待核对' }] : []),
  ];
  const { pageSize } = pagination;
  const currentPage = Math.min(pagination.currentPage, Math.ceil(rows.length / pageSize) || 1);
  const typeColumn = { title: '模型类型', width: uiModified ? 144 : 120, render: (_, row) => translateLabel(MODEL_TYPES[row.type]) || '—' };
  const columns = [
    { title: '模型展示名称', dataIndex: 'name', width: uiModified ? 218 : 230, render: (name, row) =>
      <Button className="materials-model-name" theme="borderless" onClick={event => open(event, row, 'view')}><MaterialLogo key={row.profile?.logo} src={row.profile?.logo} alt="" model={row}/>{name}</Button> },
    { title: '模型编码', dataIndex: 'modelId', width: uiModified ? 159 : 240, render: value => <Typography.Text className="materials-code" copyable>{value}</Typography.Text> },
    ...(uiModified ? [typeColumn] : []),
    { title: '模型作者', width: uiModified ? 144 : 135, render: (_, { classification: { author, authorName } }) => author?.name || (authorName ? authorName + '（待核对）' : '—') },
    { title: '模型系列', width: uiModified ? 145 : 130, render: (_, { classification: { series, seriesName } }) => series?.name || (seriesName ? seriesName + '（待核对）' : '—') },
    { title: uiModified ? '模型发布日期' : '发布日期', width: uiModified ? 144 : 122, render: (_, row) => row.profile?.releaseDate || '—' },
    ...(!uiModified ? [typeColumn] : []),
    { title: '输入模态/输出模态', width: 180, render: (_, row) => {
      const profile = modelProfileDraft(row);
      const inputs = profile.inputModalities?.map(label => translateLabel(label)).join(translateLabel('、')) || '—';
      const outputs = [...new Set([...(profile.outputModalities || []), ...(profile.resultTypes || [])])].map(label => translateLabel(label)).join(translateLabel('、')) || '—';
      return <><div>{translateLabel('输入：')}{inputs}</div><div>{translateLabel('输出：')}{outputs}</div></>;
    } },
    { title: '上下文长度', width: 132, render: (_, row) => materialContextLabel(row.capabilities?.context) },
    { title: '操作', width: uiModified ? 224 : 140, fixed: 'right', className: 'materials-row-actions', render: (_, row) => <Space spacing={uiModified ? 12 : undefined}>
      <Button theme="borderless" disabled={!ops.can} onClick={event => open(event, row, 'edit')}>{translateLabel("编辑")}</Button>
      {uiModified && <Button theme="borderless" onClick={event => open(event, row, 'view', 'suppliers')}>{translateLabel("供应服务商")}</Button>}
      <Tooltip content={libraryRemovalIssue(state, row.id) || '删除模型资料'}><span>
        <Button theme="borderless" type="danger" disabled={!ops.can || Boolean(libraryRemovalIssue(state, row.id))}
          aria-label={'删除模型资料：' + row.name} onClick={event => { trigger.current = event.currentTarget; ops.setError(''); setRemoving(row); }}>{translateLabel("删除")}</Button>
      </span></Tooltip>
    </Space> },
  ];
  const close = () => { setRemoving(null); ops.setError(''); requestAnimationFrame(() => trigger.current?.isConnected && trigger.current.focus()); };
  const createMaterial = <Button theme="solid" icon={<IconPlus size={uiModified ? 12 : undefined} aria-hidden/>} disabled={!ops.can}
    onClick={event => ops.go({ view: 'template', template: null, materialMode: 'edit', drawerSide: materialDrawerSide(event.currentTarget.getBoundingClientRect(), window.innerWidth) }, { preserveScroll: true })}>{translateLabel("新建模型资料")}</Button>;
  const importMaterials = <Button disabled={!ops.can} onClick={() => ops.go({ view: 'templateImport' })}>{translateLabel("批量导入模型资料")}</Button>;
  const actions = <Space wrap className="materials-toolbar-actions" spacing={8}>
    {uiModified ? <>{createMaterial}{importMaterials}</> : <>{importMaterials}{createMaterial}</>}
  </Space>;
  const activeFilters = query || type !== 'all' || authorId || seriesId;
  return <>
    <div className={uiModified ? 'materials-toolbar xa24-toolbar' : 'materials-toolbar'}>
      {uiModified && actions}
      <div className="materials-filters">
      <Input ref={search} {...(uiModified ? { icon: 'search' } : { prefix: <IconSearch aria-hidden/> })} showClear aria-label={translateLabel("搜索模型展示名称、编码、作者或系列")} placeholder={translateLabel("搜索模型展示名称 / 编码 / 作者 / 系列")} value={query} onChange={value => { setQuery(value); firstPage(); }}/>
      <Typography.Text id="material-type-filter" className="sr-only">{translateLabel("模型类型")}</Typography.Text>
      <Select aria-labelledby="material-type-filter" value={type} onChange={value => { setType(value); firstPage(); }} optionList={[[ 'all', uiModified ? '全部模型类型' : '全部类型' ], ...Object.entries(MODEL_CATALOGUE_TYPES)].map(([value, label]) => ({value, label:translateLabel(label)}))}/>
      <Typography.Text id="material-author-filter" className="sr-only">{translateLabel("模型作者")}</Typography.Text>
      <Select aria-labelledby="material-author-filter" placeholder={translateLabel("全部作者")} filter showClear value={authorId}
        optionList={options(dictionary.authors, classified.some(({ classification: item }) => item.authorName && !item.author))}
        onChange={value => { setAuthorId(value); setSeriesId(undefined); firstPage(); }}/>
      <Typography.Text id="material-series-filter" className="sr-only">{translateLabel("模型系列")}</Typography.Text>
      <Select aria-labelledby="material-series-filter" placeholder={translateLabel("全部系列")} filter showClear value={seriesId}
        optionList={options(dictionary.series.filter(row => !authorId || row.authorId === authorId),
          classified.some(({ classification: item }) => item.seriesName && !item.series && (!authorId || item.author?.id === authorId || authorId === 'pending' && !item.author)))}
        onChange={value => { setSeriesId(value); firstPage(); }}/>
      {(!uiModified || Boolean(activeFilters)) && <Button onClick={() => {
        setQuery(''); setType('all'); setAuthorId(undefined); setSeriesId(undefined); firstPage();
        if (uiModified) search.current?.focus();
      }}>{translateLabel("重置筛选")}</Button>}
    </div>
      {!uiModified && actions}
    </div>
    <Table className="materials-model-table" rowKey="id" columns={columns} dataSource={rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)} scroll={{ x: 'max(100%, 1429px)' }}
      pagination={{ pageSize, currentPage, total: rows.length, showSizeChanger: true, pageSizeOpts: [20, 50, 100], showTotal: true }}
      onChange={({ pagination }) => setPagination({ currentPage: pagination.currentPage, pageSize: pagination.pageSize })}
      empty="没有符合条件的模型资料"/>
    <Modal visible={Boolean(removing)} className="semi-materials" title="删除模型资料" onCancel={close} okText="确认删除" cancelText="取消" okButtonProps={{type:'danger',disabled:!ops.can || Boolean(removing && libraryRemovalIssue(state, removing.id))}} confirmLoading={busy} onOk={async () => { setBusy(true); try { if (await ops.run('templateDelete', { id: removing.id, confirmed: true })) close(); } finally { setBusy(false); } }}>
      <Typography.Paragraph>确认删除“{removing?.name}”？已保存的模型服务、连接配置和广场展示将保留。</Typography.Paragraph>{ops.error && <Banner type="danger" description={ops.error}/>}
    </Modal>
  </>;
}
