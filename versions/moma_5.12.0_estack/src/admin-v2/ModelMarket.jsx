import { modelServiceDisplayId } from '../model-identities.mjs';
import { useChannelText } from './channel-language';
import MarketCardDialogs from './MarketCardDialogs';
import MarketCardExampleDialog from './MarketCardExampleDialog';
import { marketCardDeleteIssue, marketCardIndex, marketCardServices, marketCardStatus, marketCardStatuses } from '../market-cards.mjs';
import AdminStatus from './AdminStatus';
import Table, { AdminPagination } from './AdminTable';
import AdminCollapsePanel from './AdminCollapsePanel';
import { useMemo, useRef, useState } from 'react';
import { Button, Card, Dropdown, Empty, Input, InputNumber, RadioGroup, Space, Tabs, Tooltip, Typography } from './xa24/HaloUI.jsx';
import { Collapse } from './xa24/HaloUI.jsx';
import { IconBox, IconChevronDown, IconPlus } from './xa24/HaloIcons.jsx';
import { Pencil } from 'lucide-react';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, pointerWithin, useSensor, useSensors } from '@dnd-kit/core';
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useOperations } from './ModelOperationsUI';
import { Choice, CopyId, Field, Modal, Notice, serviceOperationsUi } from './ServiceUI';
import { modelCatalogue, MODEL_CATALOGUE_TYPES } from './model-library';
import { modelCategory } from './model-management';
import { modelProfileDraft } from './model-profile';
import { materialContextLabel } from './model-material-fields';
import { marketDemoState } from './model-market-demo';
import { commitAdminState } from './state-transaction';
import { offerKey, offerStage, providerOffer } from '../service-access.mjs';
import ModelModuleHeading from './ModelModuleHeading';
import { marketSupplyGroups } from './model-market-supplies';
import { registeredServiceUpstreams } from './service-model-mappings';
import { orderedMarketModels } from './model-market-order';
import { PROVIDER_TYPES } from './provider-management';
import audioIcon from '../../tenant-xa27/packages/tenant/src/assets/img/experience/modelAudio.svg';
import imageIcon from '../../tenant-xa27/packages/tenant/src/assets/img/experience/modelImage.svg';
import textIcon from '../../tenant-xa27/packages/tenant/src/assets/img/experience/modelText.svg';
import videoIcon from '../../tenant-xa27/packages/tenant/src/assets/img/experience/modelVideo.svg';
import arrowIcon from '../../tenant-xa27/packages/tenant/src/assets/img/experience/modelArrow.svg';
import heatIcon from '../../tenant-xa27/packages/tenant/src/assets/img/hotIcon.svg';
import './model-pricing-workspace.css';
import './model-market.css';

const filters = [
  { key: 'visibility', label: '可见性', all: '全部可见性', englishAll: 'All visibility states', options: Object.entries(marketCardStatuses) },
  { key: 'type', label: '模型类型', all: '全部模型类型', englishAll: 'All model types', options: Object.entries(MODEL_CATALOGUE_TYPES) },
];
const apiExamplesTab = 'api-call-examples';
const pageSize = 20;
const emptyMessage = '没有符合条件的模型卡片';
const saleStages = { formal: '在售', gray: '灰度在售', paused: '已停售', withdrawn: '已停售', unlisted: '未开售' };
const cardCollision = args => args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);
function scopeLabel(card, t) {
  if (marketCardStatus(card) === 'withdrawn') return '—';
  if (card.status === 'preview') return t('全部用户');
  if (card.scope.type === 'all') return t('全部用户');
  return Object.entries({ tenantIds: '组织', organizationIds: '部门', projectIds: '项目' })
    .flatMap(([key, label]) => card.scope[key]?.length ? [t(label) + '（' + card.scope[key].length + '）'] : []).join('、');
}

function CardVisibility({ card }) {
  const t = useChannelText();
  const key = marketCardStatus(card);
  return <span className="market-list-visibility" data-status={key}>{t(marketCardStatuses[key])}</span>;
}

function MarketSupplies({ groups }) {
  const translateLabel = useChannelText();
  if (!groups.length) return <Typography.Text type="tertiary">{translateLabel("待关联服务商和上游模型")}</Typography.Text>;
  return <ul className="market-supplies" aria-label={translateLabel("服务商与上游模型")}>{groups.map(({ id, name, channels }) => <li key={id || 'missing'}>
    {channels.size ? <Collapse>
      <AdminCollapsePanel itemKey={id || 'missing'} header={<span className="market-supply-row">
        <span>{name}</span><Typography.Text type="tertiary" size="small">{channels.size} 个上游模型</Typography.Text>
      </span>}>
        <ul className="market-channel-names">{[...channels].map(([channelId, label]) => <li key={channelId}>{label}</li>)}</ul>
      </AdminCollapsePanel>
    </Collapse> : <div className="market-supply-row">
      <Typography.Text>{name}</Typography.Text><Typography.Text type="tertiary" size="small">{translateLabel("待关联上游模型")}</Typography.Text>
    </div>}
  </li>)}</ul>;
}

function MarketVisibility({ model }) {
  return <AdminStatus value={model.marketVisible === false ? '隐藏' : '允许展示'}/>;
}

const modalityIcons = { 文本: textIcon, 图片: imageIcon, 音频: audioIcon, 视频: videoIcon };

function MarketModalities({ values }) {
  if (!values?.length) return '—';
  return values.map(value => modalityIcons[value]
    ? <img key={value} src={modalityIcons[value]} alt="" title={value} draggable={false}/>
    : <span key={value}>{value}</span>);
}

function MarketLogo({ src }) {
  const [failed, setFailed] = useState(false);
  return <span className="market-card-logo" aria-hidden="true">{src && !failed
    ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)}/>
    : <IconBox size="large"/>}</span>;
}

function MarketCard({ model, groups, providerTypesById, position, canReorder, savingOrder, actions, onEditOrder }) {
  const t = useChannelText();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: model.id, disabled: !canReorder || savingOrder, data: { name: model.name },
  });
  const profile = modelProfileDraft(model);
  const outputModalities = profile.outputModalities || [];
  const resultTypes = (profile.resultTypes || []).filter(value => value !== '生成文本' || !outputModalities.includes('文本'));
  const outputs = [...new Set([...outputModalities, ...resultTypes])];
  const inputs = profile.inputModalities || [];
  const context = materialContextLabel(model.capabilities?.context);
  const providers = groups.map(group => group.name).join('、') || '—';
  const providerTypes = [...new Set(groups.map(group => providerTypesById.get(group.id)).filter(Boolean))]
    .map(label => t(label)).join('、') || '—';
  const sortTip = t('拖动调整顺序，点击可编辑序列', 'Drag to reorder or click to edit the position');
  return <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} data-dragging={isDragging || undefined}>
    <Card className="market-model-card" padding={16}>
      <div className="market-card-heading">
        <div className="market-card-identity">
          <MarketLogo key={profile.logo || ''} src={profile.logo}/>
          <h3 title={model.name}>{model.name}</h3>
        </div>
        <div className="market-card-sort">
          <button type="button" className="market-order-number" onClick={onEditOrder} onPointerDown={listeners?.onPointerDown}
            aria-label={t('编辑 {name} 的序列，当前序列 {position}', 'Edit {name} position, currently {position}')
              .replace('{name}', model.name).replace('{position}', position)}
            title={t('编辑序列', 'Edit Position')} disabled={!canReorder || savingOrder}>
            {t('序列 {position}', 'Position {position}').replace('{position}', position)}
            {canReorder && <Pencil size={13} aria-hidden="true"/>}
          </button>
          {canReorder && <button type="button" className="market-order-handle" {...attributes} {...listeners}
            onClick={onEditOrder} disabled={savingOrder} aria-label={t('调整 {name} 的顺序', 'Reorder {name}').replace('{name}', model.name)}
            title={sortTip}><span aria-hidden="true"/></button>}
        </div>
      </div>
      <p className="market-card-description" title={model.description}>{model.description || '—'}</p>
      <div className="market-card-details">
        <p title={providers}>{t('模型服务商', 'Model Providers')}：{providers}</p>
        <p title={providerTypes}>{t('模型服务商类型', 'Model Provider Types')}：{providerTypes}</p>
      </div>
      <div className="market-card-capacity">
        {(inputs.length > 0 || outputs.length > 0) && <div className="market-card-modalities" role="img"
          aria-label={t('输入 {input}，输出 {output}', 'Input {input}, output {output}')
            .replace('{input}', inputs.join('、') || '—').replace('{output}', outputs.join('、') || '—')}>
          <span aria-hidden="true"><MarketModalities values={inputs}/><img src={arrowIcon} alt="" draggable={false}/></span>
          <span aria-hidden="true"><MarketModalities values={outputs}/></span>
        </div>}
        {context && <span>{t('上下文窗口', 'Context Window')}：{context}</span>}
        <span className="market-card-heat" title={model.heat == null ? t('暂无热度', 'Popularity Unavailable') : t('热度', 'Popularity')}>
          <img src={heatIcon} alt="" draggable={false}/>{model.heat ?? '—'}
        </span>
      </div>
      <footer className="market-card-footer">
        <CardVisibility card={model.card}/>
        {actions}
      </footer>
    </Card>
  </li>;
}

function MarketCardActions({ row, inList, writable, busy, hasExamples, openCard, openSupplies }) {
  const t = useChannelText();
  const trigger = useRef(null);
  const theme = inList ? 'borderless' : undefined;
  const unavailable = !writable || busy;
  const issue = t(marketCardDeleteIssue(row.card));
  const action = (key, name) => ({
    key, name, disabled: unavailable, onClick: () => openCard(key, row.cardId, trigger.current),
  });
  const remove = action('delete', t('删除'));
  const menu = [
    action('status', t('设置可见性')),
    action('link', t('关联模型服务')),
    { key: 'supplies', name: t('查看服务商与上游模型', 'View Providers and Upstream Models'),
      onClick: () => openSupplies(trigger.current, row.id) },
  ];
  if (inList && hasExamples) menu.push(action('link-example', t('关联API 调用示例', 'Link API Call Example')));
  if (inList) menu.push({ node: 'divider', key: 'remove-separator' }, {
    ...remove, disabled: unavailable || Boolean(issue), type: issue ? undefined : 'danger',
    name: issue ? <span title={issue} aria-description={issue}>{remove.name}</span> : remove.name,
  });
  return <Space spacing={inList ? 12 : 6} className={inList ? 'market-list-actions' : 'market-card-actions'}>
    <Button size="small" theme={theme} disabled={unavailable}
      onClick={event => openCard('edit', row.cardId, event.currentTarget)}>{t('编辑信息')}</Button>
    <Dropdown menu={menu}>
      <Button ref={trigger} size="small" theme={theme} iconPosition="right" icon={<IconChevronDown size={12} aria-hidden="true"/>}>
        {t('更多', 'More')}
      </Button>
    </Dropdown>
    {!inList && <Tooltip disabled={!issue} content={issue}>
      <span className="market-card-delete" tabIndex={issue ? 0 : undefined} aria-description={issue || undefined}>
        <Button size="small" disabled={unavailable || Boolean(issue)}
          onClick={event => openCard('delete', row.cardId, event.currentTarget)}>{remove.name}</Button>
      </span>
    </Tooltip>}
  </Space>;
}

export default function ModelMarket({ activeTab, onNavigate, examples, ...live }) {
  const t = useChannelText();
  const savedCards = useMemo(() => marketCardIndex(live.state, orderedMarketModels(live.state)), [live.state]);
  const [editedSamples, setEditedSamples] = useState(null);
  const showSamples = !live.conflict && !live.state.storageError && !savedCards.length;
  const currentRole = live.state.currentRole;
  const sampleState = useMemo(() => {
    if (!showSamples) return null;
    return editedSamples ? { ...editedSamples, currentRole } : marketDemoState(currentRole);
  }, [showSamples, currentRole, editedSamples]);
  const props = sampleState ? { ...live, state: sampleState, transact: action => {
    const next = commitAdminState(sampleState, action);
    setEditedSamples(next);
    return next;
  }} : live;
  const ops = useOperations({ ...props, ...serviceOperationsUi }, 'model-market');
  const { params, go } = ops;
  const showExamples = Boolean(examples) && activeTab === apiExamplesTab;
  const changeTab = tab => ops.proceed(() => {
    const next = new URLSearchParams(params);
    if (tab === apiExamplesTab) next.set('tab', apiExamplesTab);
    else next.delete('tab');
    onNavigate('model-market' + (next.size ? '?' + next : ''));
  });
  const [cardDialog, setCardDialog] = useState(null);
  const [supplyDetail, setSupplyDetail] = useState(null);
  const [orderEdit, setOrderEdit] = useState(null);
  const [drag, setDrag] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const trigger = useRef(null);
  const searchInput = useRef(null);
  const cardDragRevision = useRef(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const query = params.get('q') || '';
  const search = query.trim().toLowerCase();
  const type = params.get('type'), visibility = params.get('visibility');
  const view = params.get('view') === 'cards' ? 'cards' : 'list';
  const ordered = useMemo(() => sampleState
    ? marketCardIndex(sampleState, orderedMarketModels(sampleState)) : savedCards, [sampleState, savedCards]);
  const servicesById = useMemo(() => new Map(marketCardServices(props.state).map(service => [service.id, service])), [props.state]);
  const providerTypesById = useMemo(() => new Map(props.state.providers.map(provider =>
    [provider.id, PROVIDER_TYPES[provider.sourceType]])), [props.state.providers]);
  const showUpstreams = view === 'cards' || Boolean(supplyDetail);
  const upstreamsById = useMemo(() => new Map(showUpstreams && props.state.marketModelServices?.some(service => service.channelIds?.length)
    ? registeredServiceUpstreams(props.state).map(channel => [channel.id, channel]) : []), [props.state, showUpstreams]);
  const linkedServices = model => model.card.linked.map(id => servicesById.get(id)).filter(Boolean);
  const linkedUpstreams = model => linkedServices(model).flatMap(service => (service.channelIds || []).flatMap(id => {
    const channel = upstreamsById.get(id);
    return channel ? [{ id: JSON.stringify([service.id, id]), service, channel }] : [];
  }));
  const linkedSources = model => linkedServices(model).flatMap(service => {
    const source = service.sourceId && props.state.models.find(row => row.id === service.sourceId);
    return source ? [{ model: source, providerId: service.providerId, channelId: service.channelId, service }] : [];
  });
  const supplyGroups = (model, upstreams) => marketSupplyGroups(props.state, { sources: linkedSources(model), upstreams });
  const cardsById = new Map(ordered.map(row => [row.cardId, row]));
  const materials = useMemo(() => modelCatalogue(props.state), [props.state]);
  const openCard = (kind, cardId, button) => ops.proceed(() => {
    if (button) trigger.current = button;
    ops.setError('');
    setCardDialog({ kind, cardId });
  });
  const closeCard = (deleted = false) => {
    setCardDialog(null);
    ops.setError('');
    ops.dirty(false);
    requestAnimationFrame(() => (deleted ? searchInput.current : trigger.current)?.focus());
  };
  const cardRow = cardsById.get(cardDialog?.cardId);
  const positions = new Map(ordered.map((model, index) => [model.id, index + 1]));
  const rows = ordered.filter(model =>
    [model.name, model.description, ...model.card.linked,
      ...linkedServices(model).map(service => service.callId)].join(' ').toLowerCase().includes(search) &&
    (!type || modelCategory(model.type) === type) &&
    (!Object.hasOwn(marketCardStatuses, visibility) || marketCardStatus(model.card) === visibility));
  const currentPage = Math.min(Math.max(1, Number.parseInt(params.get('page'), 10) || 1), Math.ceil(rows.length / pageSize) || 1);
  const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const changePage = page => go({ page: page === 1 ? null : page }, { replace: true, preserveScroll: true });
  const changeFilters = patch => go({ ...patch, page: null }, { replace: true, preserveScroll: true });
  const supplyModel = supplyDetail && ordered.find(row => row.id === supplyDetail.modelId);
  const supplyUpstreams = supplyModel ? linkedUpstreams(supplyModel) : [];
  const legacySupplyRows = supplyModel ? linkedSources(supplyModel).flatMap(({ model, providerId, channelId, service }) => {
    const entry = providerId && providerOffer(model, channelId || providerId);
    return entry ? [{ model, entry, service }] : [];
  }) : [];
  const openSupplies = (button, modelId) => {
    trigger.current = button;
    setSupplyDetail({ modelId, displayCard: ordered.some(row => row.id === modelId && !row.legacy) });
  };
  const closeSupplies = () => {
    setSupplyDetail(null);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  const closeOrder = () => ops.proceed(() => {
    setOrderEdit(null);
    ops.setError('');
    requestAnimationFrame(() => trigger.current?.focus());
  });
  const saveOrder = async (modelId, position, expectedRevision) => {
    if (!ops.can || busy || position === positions.get(modelId)) return null;
    setBusy(true);
    try {
      return await ops.run('marketReorder', { position, expectedRevision }, modelId);
    } finally {
      setBusy(false);
    }
  };
  const endDrag = () => { setDrag(null); setDropTarget(null); };
  const editOrder = (row, button) => {
    trigger.current = button;
    ops.setError('');
    setOrderEdit({ id: row.id, name: row.name, position: positions.get(row.id), revision: props.state.revision });
  };
  const orderButton = row => {
    const reorderable = ops.can && !busy && ordered.length > 1;
    const dragStart = event => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', row.id);
      setDrag({ id: row.id, revision: props.state.revision });
    };
    return <div className="market-list-order">
      {ops.can && <button type="button" className="market-order-handle"
        aria-label={t('调整 {name} 的顺序', 'Reorder {name}').replace('{name}', row.name)} title={t('拖动或点击调整序列', 'Drag or Click to Reorder')}
        disabled={!reorderable} draggable={reorderable} onClick={event => editOrder(row, event.currentTarget)}
        onDragStart={dragStart} onDragEnd={endDrag}><span aria-hidden="true"/></button>}
      <button type="button" className="market-order-number"
        aria-label={t('编辑 {name} 的序列，当前序列 {position}', 'Edit {name} position, currently {position}')
          .replace('{name}', row.name).replace('{position}', positions.get(row.id))}
        disabled={!reorderable} draggable={reorderable} onClick={event => editOrder(row, event.currentTarget)}
        onDragStart={dragStart} onDragEnd={endDrag}>
        {positions.get(row.id)}{ops.can && <Pencil size={13} aria-hidden="true"/>}
      </button>
    </div>;
  };
  const orderChanged = orderEdit && orderEdit.revision !== props.state.revision;
  const position = Number(orderEdit?.position);
  const validPosition = Number.isSafeInteger(position) && position >= 1 && position <= ordered.length;
  const toggleChannelVisibility = async ({ model, entry }, button) => {
    setBusy(true);
    try {
      await ops.run('serviceProviderListing', {
        providerId: offerKey(entry), enabled: entry.marketVisible === false, expectedUpdatedAt: model.updatedAt,
      }, model.id);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => button.focus());
    }
  };
  const actions = (row, inList = false) => <MarketCardActions row={row} inList={inList} writable={ops.can}
    busy={busy} hasExamples={Boolean(examples)} openCard={openCard} openSupplies={openSupplies}/>;
  const cards = <>
      <div className="market-toolbar xa24-toolbar">
        <Space wrap spacing={4}>
          <Button theme="solid" icon={<IconPlus size={12}/>} disabled={!ops.can || busy}
            onClick={event => openCard('create', null, event.currentTarget)}>{t('新建模型卡片')}</Button>
        </Space>
        <Space wrap spacing={12} className="market-filters">
          <RadioGroup type="button" className="market-view-switch" aria-label={t("模型广场视图")}
            options={[{ value: 'list', label: t('列表视图', 'List view') }, { value: 'cards', label: t('卡片视图', 'Card view') }]} value={view}
            onChange={event => go({ view: event.target.value === 'cards' ? 'cards' : null }, { replace: true, preserveScroll: true })}/>
          <Input ref={searchInput} className="market-search" icon="search" showClear aria-label={t("搜索模型展示名称、模型服务 ID 或模型 ID")}
            placeholder={t('搜索模型展示名称、模型服务 ID 或模型 ID')} value={query} onChange={q => changeFilters({ q: q || null })}/>
          {filters.map(({ key, label, all, englishAll, options }) => <Choice key={key} className="market-select" translateOptions showClear
            label={label} value={params.get(key) || ''} options={[[ '', t(all, englishAll) ], ...options]}
            onChange={value => changeFilters({ [key]: value || null })}/>)}
          {(query || type || visibility) && <Button onClick={() => changeFilters({ q: null, type: null, visibility: null })}>{t('重置筛选')}</Button>}
        </Space>
      </div>
      {!orderEdit && !cardDialog && ops.error && <Notice error>{ops.error}</Notice>}
      {view === 'cards' ? rows.length ? <>
        <DndContext sensors={sensors} collisionDetection={cardCollision} accessibility={{
          screenReaderInstructions: { draggable: '按空格开始拖动，用方向键移动，再按空格放下，按 Esc 取消。' },
          announcements: {
            onDragStart: ({ active }) => `已拿起 ${active.data.current.name}。`,
            onDragOver: ({ over }) => over ? `移至序号 ${positions.get(over.id)}。` : undefined,
            onDragEnd: ({ over }) => over ? '已放下卡片。' : '已取消拖动。',
            onDragCancel: () => '已取消拖动。',
          },
        }} onDragStart={() => { cardDragRevision.current = props.state.revision; }}
          onDragEnd={({ active, over }) => {
            if (over && active.id !== over.id) void saveOrder(active.id, positions.get(over.id), cardDragRevision.current);
          }}>
          <SortableContext items={pageRows.map(row => row.id)} strategy={rectSortingStrategy}>
            <ul className="market-card-grid" aria-label={t("模型卡片")}>
              {pageRows.map(row => <MarketCard key={row.id} model={row} groups={supplyGroups(row, linkedUpstreams(row))}
                providerTypesById={providerTypesById} position={positions.get(row.id)}
                canReorder={ops.can && ordered.length > 1} savingOrder={busy} actions={actions(row)}
                onEditOrder={event => editOrder(row, event.currentTarget)}/>)}
            </ul>
          </SortableContext>
        </DndContext>
        <AdminPagination className="market-card-pagination" total={rows.length} pageSize={pageSize} currentPage={currentPage} onPageChange={changePage}/>
      </> : <Empty description={t(emptyMessage)}/> : <Table className="market-model-table" size="small" rowKey="id" dataSource={pageRows}
        scroll={{ x: 'max(100%, 1054px)' }} pagination={{ pageSize, currentPage, total: rows.length, onPageChange: changePage }} empty={emptyMessage}
        onRow={row => ({
          className: drag?.id === row.id ? 'market-order-dragging' : dropTarget === row.id
            ? positions.get(drag?.id) < positions.get(row.id) ? 'market-order-target-after' : 'market-order-target-before'
            : undefined,
          onDragOver: event => {
            if (!drag || drag.id === row.id) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            setDropTarget(row.id);
          },
          onDrop: event => {
            if (!drag || drag.id === row.id) return;
            event.preventDefault();
            endDrag();
            void saveOrder(drag.id, positions.get(row.id), drag.revision);
          },
        })} columns={[
        { title: '模型展示名称', width: 220, render: (_, row) => {
          const { logo, author } = modelProfileDraft(row);
          return <div className="market-list-model"><MarketLogo key={logo || ''} src={logo}/>
            <div className="market-list-identity">
              <Typography.Text strong ellipsis={{ showTooltip: true }}>{row.name}</Typography.Text>
              {author && <Typography.Text size="small" type="secondary">{author}</Typography.Text>}
            </div>
          </div>;
        } },
        { title: '可见性', width: 100, render: (_, row) => <CardVisibility card={row.card}/> },
        { title: '模型类型', width: 112, render: (_, row) => t(MODEL_CATALOGUE_TYPES[modelCategory(row.type)] || row.type) },
        { title: t('序列', 'Position'), width: 88, render: (_, row) => orderButton(row) },
        { title: '关联模型服务', width: 120, render: (_, row) => row.card.linked.length
          ? <Button size="small" theme="borderless" className="market-linked-count" onClick={event => openCard('link', row.cardId, event.currentTarget)}>{t('{count} 个', '{count}').replace('{count}', row.card.linked.length)}</Button>
          : t('未关联') },
        { title: '可见范围', width: 130, render: (_, row) => scopeLabel(row.card, t) },
        { title: '操作', width: 140, render: (_, row) => actions(row, true) },
      ]}/>}
  </>;
  return <div className="semi-services admin-page-stack">
    <ModelModuleHeading module="market" className="market-heading xa24-entry-header"/>
    <Card className="market-workspace-card xa24-page-card">
      {examples ? <Tabs type="line" activeKey={showExamples ? apiExamplesTab : 'cards'} keepDOM={false}
        onChange={changeTab} aria-label={t('模型广场')}>
        <Tabs.TabPane itemKey="cards" tab={t('模型卡片')}>{cards}</Tabs.TabPane>
        <Tabs.TabPane itemKey={apiExamplesTab} tab={t('API 调用示例')}>{examples}</Tabs.TabPane>
      </Tabs> : cards}
    </Card>
    {!showExamples && cardDialog && (cardDialog.kind === 'create' || cardRow) && (cardDialog.kind === 'link-example'
      ? <MarketCardExampleDialog key={cardDialog.cardId} row={cardRow} revision={props.state.revision} ops={ops} close={closeCard}/>
      : <MarketCardDialogs key={cardDialog.kind + ':' + cardDialog.cardId} kind={cardDialog.kind}
        row={cardRow} state={props.state} materials={materials} internal={props.internal} ops={ops} close={closeCard} open={openCard}/>)}
    {!showExamples && supplyModel && <Modal title={t("服务商与上游模型")} description={supplyModel.name} wide centered onClose={() => !busy && closeSupplies()}
      footer={<Button disabled={busy} onClick={closeSupplies}>{t("关闭")}</Button>}>
      <div className="market-supply-detail">
        <MarketSupplies groups={supplyGroups(supplyModel, supplyUpstreams)}/>
        {supplyUpstreams.length > 0 && <Table rowKey="id" dataSource={supplyUpstreams} pagination={false} columns={[
          { title: '服务商', render: (_, row) => row.channel.provider.name },
          { title: '上游模型 ID', render: (_, row) => <CopyId value={row.channel.upstreamModelId} label="上游模型 ID"/> },
          { title: '模型服务 ID', render: (_, row) => <CopyId value={modelServiceDisplayId(row.service.id)} label="模型服务 ID"/> },
          { title: '模型 ID', render: (_, row) => row.service.callId },
          { title: '售卖状态', render: (_, row) => <AdminStatus value={saleStages[row.service.saleStage] || saleStages.unlisted}/> },
        ]}/>}
        {legacySupplyRows.length > 0 && (
          <Table rowKey={row => row.service.id} dataSource={legacySupplyRows} pagination={false}
            columns={[
              { title: '连接', render: (_, { entry }) => entry.channelName || props.state.providers.find(provider => provider.id === entry.providerId)?.name || '—' },
              { title: '模型服务 ID', render: (_, { service }) => <CopyId value={modelServiceDisplayId(service.id)} label="模型服务 ID"/> },
              { title: '模型 ID', render: (_, { service }) => service.callId || '待配置' },
              { title: '售卖状态', render: (_, { model, entry }) => <Space vertical align="start" spacing={4}><AdminStatus value={entry.salesPaused ? '已停售' : saleStages[offerStage(model, entry)]}/>{entry.callsEnabled === false && entry.channelUnavailableReason && <Typography.Text type="tertiary" size="small">{entry.channelUnavailableReason}</Typography.Text>}</Space> },
              ...(!supplyDetail.displayCard ? [{ title: '广场展示', render: (_, { entry }) => <MarketVisibility model={entry}/> },
              { title: '操作', render: (_, row) => <Button theme="borderless" disabled={!ops.can} aria-disabled={busy}
                aria-label={`${row.entry.marketVisible === false ? '允许展示' : '隐藏'} ${row.service.callId || row.entry.channelName || row.entry.providerId}`}
                onClick={event => { if (!busy) void toggleChannelVisibility(row, event.currentTarget); }}>{row.entry.marketVisible === false ? '允许展示' : '隐藏'}</Button> }] : []),
            ]}/>
        )}
        {ops.error && <Notice error>{ops.error}</Notice>}
      </div>
    </Modal>}
    {!showExamples && orderEdit && <Modal title="调整序号" description={orderEdit.name} onClose={() => !busy && closeOrder()} footer={<>
      <Button theme="light" disabled={busy} onClick={closeOrder}>{t("取消")}</Button>
      <Button loading={busy} disabled={!ops.can || busy || orderChanged || !validPosition || position === positions.get(orderEdit.id)}
        onClick={async () => { if (await saveOrder(orderEdit.id, position, orderEdit.revision)) closeOrder(); }}>{t("保存")}</Button>
    </>}>
      <Field label="新序号">
        <InputNumber aria-label="新序号" autoFocus value={orderEdit.position} disabled={busy || orderChanged}
          onChange={position => { setOrderEdit({ ...orderEdit, position }); ops.dirty(true); }}/>
      </Field>
      {orderChanged && <Notice error>模型广场已有修订，请重新打开后调整。</Notice>}
      {!validPosition && <Notice error>{`序号须为 1 到 ${ordered.length} 的整数`}</Notice>}
      {ops.error && <Notice error>{ops.error}</Notice>}
    </Modal>}
    {ops.leaveDialog}
  </div>;
}
