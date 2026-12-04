import { useChannelText } from './channel-language';
import Table from './AdminTable';
import Descriptions from './AdminDescriptions';
import { Banner, Button, Checkbox, Space, Toast, Typography } from './xa24/HaloUI.jsx';
import { Steps, Upload } from './xa24/HaloUI.jsx';
import { useEffect, useRef, useState } from 'react';
import { IconDownload, IconUpload } from './xa24/HaloIcons.jsx';
import { IMPORT_REPORT_HEADERS, MODEL_IMPORT_LIMIT, downloadModelCsv } from './model-import';
import { parseDelimitedCells } from '../tabular-import.mjs';
import { materialImportHeaders, materialImportRows, previewMaterialRows, submitMaterialRows } from './material-batch-import';
import { TASK_OPTIONS, INPUT_MODALITY_OPTIONS, MODEL_SUMMARY_MAX_LENGTH, RESULT_TYPE_OPTIONS } from './model-profile';
import { MODEL_TYPES } from './model-management';
import { MODEL_TYPE_LABELS, modelTypeLabel } from '../model-types.mjs';

function ImportHelp() {
  const translateLabel = useChannelText();
  return <section className="materials-import-help" aria-labelledby="model-import-help-title">
    <Typography.Title heading={5} component="h3" id="model-import-help-title">填写提示</Typography.Title>
    <dl className="materials-import-rules">
      <div><dt>必填信息</dt><dd>模型编码、模型展示名称、模型类型。视觉模型还需填写视觉任务类型：图像或视频。其他字段未知时留空，不用填写 0 或“不支持”。</dd></div>
      <div><dt>{translateLabel("模型编码")}</dt><dd>以小写字母或数字开头，仅可使用小写字母、数字、点和中划线，最多 80 字符。已有标识不覆盖，同一批次不能重复。</dd></div>
      <div><dt>模型作者与系列</dt><dd>填写「模型作者」和「模型系列」页签中的标准名称或别名。填写系列时一并填写所属作者。</dd></div>
      <div><dt>模板与字段</dt><dd>默认 XLSX 模板列出新建模型资料的 16 个字段，附「填写说明」。红色表头为必填，橙色表头为视觉模型必填，其余为选填。可删除未用的选填列或调整列顺序，也可添加支持的扩展列。请保留列名，并替换或删除示例行。</dd></div>
      <div><dt>简介与标签</dt><dd>模型中文简介、模型英文简介各最多 {MODEL_SUMMARY_MAX_LENGTH.toLocaleString('zh-CN')} 字。模型标签用顿号分隔，最多 20 个，每个最多 50 字。</dd></div>
      <div><dt>输入与输出模态</dt><dd>多项用顿号分隔。输入模态可填 {INPUT_MODALITY_OPTIONS.join('、')}。输出模态还可填 {RESULT_TYPE_OPTIONS.join('、')}，可与普通模态填在同一格。</dd></div>
      <div><dt>日期与数值</dt><dd>日期用 YYYY-MM-DD，模型发布日期、知识截止日期也可用 YYYY-MM。所有模型类型均可填写上下文长度，按实际 Token 数填写正整数。最大输出 Token 数按适用类型填写正整数。参数量（B）填写时须大于 0。其他规格按表头单位及适用范围填写。</dd></div>
      <div><dt>图标与扩展资料</dt><dd>模型图标和资料链接填写无凭据的 HTTP 或 HTTPS 地址。扩展列中的流式响应、工具调用等能力可填「支持」或「不支持」。默认参数填 JSON 对象，参数名须在「支持的参数」中声明。</dd></div>
    </dl>
    <div className="materials-import-tasks"><Typography.Title heading={6} component="h4">模型类型与支持任务</Typography.Title><dl>{Object.entries({ ...MODEL_TYPES, other: MODEL_TYPE_LABELS.other }).map(([type, label]) => <div key={type}><dt>{label}</dt><dd>{TASK_OPTIONS[type].join('、')}</dd></div>)}</dl></div>
  </section>;
}

const importNames = { model: '模型资料', provider: '服务商资料', relation: '供应关系' };
const summaryHeaders = { model: ['模型展示名称', '模型编码', '模型类型'], provider: ['服务商名称', '服务商编码', '供给类型'], relation: materialImportHeaders.relation };
const ready = row => row.status === 'ready';
const issue = row => row.status === 'error' || row.status === 'failed';
const count = (rows, status) => rows.filter(row => row.status === status).length;

export default function ModelBatchImport({ state, ops, transact, close, kind, providerId }) {
  const translateLabel = useChannelText();
  const [step, setStep] = useState('input'), [preview, setPreview] = useState([]), [fileName, setFileName] = useState('');
  const [results, setResults] = useState({}), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [skip, setSkip] = useState(false), [onlyProblems, setOnlyProblems] = useState(false), [expandedRow, setExpandedRow] = useState(null);
  const [pagination, setPagination] = useState({ currentPage: 1, pageSize: 20 });
  const mounted = useRef(false), previewTitle = useRef(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => { if (step !== 'input') previewTitle.current?.focus(); }, [step]);

  const label = importNames[kind], headers = materialImportHeaders[kind];
  const successLabel = { model: providerId ? '已添加供应模型' : '已新建模型资料', provider: '已新建服务商', relation: '已添加供应模型' }[kind];
  const provider = providerId && state.providers.find(row => row.id === providerId);
  const validate = (rows, retry = false) => previewMaterialRows(state, kind, rows, { providerId, retry });
  const display = preview.map(row => {
    const outcome = results[row.rowNumber];
    return outcome ? { ...row, ...outcome } : row;
  });
  const available = display.filter(ready), errors = display.filter(issue);
  const problems = display.filter(row => issue(row) || kind === 'model' && row.status === 'skip');
  const failed = display.filter(row => row.status === 'failed');
  const visible = onlyProblems ? problems : display;
  const selected = display.find(row => row.rowNumber === expandedRow);
  const { pageSize } = pagination;
  const currentPage = Math.min(pagination.currentPage, Math.ceil(visible.length / pageSize) || 1);
  const download = (name, values) => {
    try { downloadModelCsv(name, values); Toast.success('已开始下载' + name.replace('.csv', '')); }
    catch { Toast.error('下载失败，请重试'); }
  };
  const reportRows = rows => [[...headers, ...IMPORT_REPORT_HEADERS], ...rows.map(row => [...row.cells, row.rowNumber, row.message])];
  const showPreview = (parsed, name) => {
    const rows = validate(parsed);
    if (!mounted.current) return;
    setPreview(rows);
    setResults({});
    setFileName(name);
    setStep('preview');
    setSkip(false);
    setOnlyProblems(false);
    setExpandedRow(null);
    setPagination(value => ({ ...value, currentPage: 1 }));
    ops.dirty(true);
  };
  const readFile = async file => {
    if (!file || busy || !ops.can) return;
    setBusy(true);
    setError('');
    try {
      if (file.size > 10 * 1024 * 1024) throw Error('文件超过 10 MB，请拆分后导入');
      let cells;
      if (/\.xlsx$/i.test(file.name)) {
        const { readSheet } = await import('read-excel-file/browser');
        cells = await readSheet(file);
      } else if (/\.csv$/i.test(file.name)) cells = parseDelimitedCells(await file.text());
      else throw Error('请选择 XLSX 或 UTF-8 CSV 文件');
      showPreview(materialImportRows(kind, cells), file.name);
    } catch (issue) {
      if (mounted.current) setError(issue.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  const accept = rows => setResults(previous => {
    const next = { ...previous };
    for (const row of rows) next[row.rowNumber] = { ...row, masterCreated: row.masterCreated || previous[row.rowNumber]?.masterCreated };
    return next;
  });
  const submit = async (selectedRows, retry = false) => {
    if (busy || !ops.can || !selectedRows.length) return;
    setBusy(true);
    setError('');
    try {
      const checked = retry ? validate(selectedRows, true) : selectedRows;
      const rows = checked.filter(ready);
      const selectedNumbers = new Set(selectedRows.map(row => row.rowNumber));
      let pending = checked.some(issue) || errors.some(row => !selectedNumbers.has(row.rowNumber));
      accept(checked.filter(row => !ready(row)).map(({ rowNumber, status, message }) => ({ rowNumber, status, message })));
      await submitMaterialRows({ state, kind, providerId, rows, transact, active: () => mounted.current, onResult: outcome => {
        pending ||= outcome.some(issue);
        accept(outcome);
      } });
      if (mounted.current) { setStep('result'); ops.dirty(pending); }
    } catch (issue) {
      if (mounted.current) setError(issue.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  const columns = [
    { title: '文件行', dataIndex: 'rowNumber', width: 85 },
    ...summaryHeaders[kind].map(title => ({ title, width: 180, render: (_, row) =>
      (title === '模型类型' && modelTypeLabel(row.data?.type)) || row.cells[headers.indexOf(title)] || '—' })),
    ...(kind === 'model' ? [
      { title: '模型作者', width: 140, render: (_, row) => row.data?.profile?.author || '—' },
      { title: '模型系列', width: 140, render: (_, row) => row.data?.profile?.family || '—' },
    ] : []),
    { title: step === 'result' ? '处理结果' : '校验结果', width: 310, render: (_, row) => <Typography.Text type={issue(row) ? 'danger' : row.status === 'done' ? 'success' : row.status === 'skip' ? 'tertiary' : undefined}>
      {row.masterCreated && providerId ? '模型资料已新建 · ' : row.modelId && providerId && row.status === 'done' ? '复用已有模型资料 · ' : ''}{row.message}
    </Typography.Text> },
    { title: '操作', width: 170, render: (_, row) => <Space>
      <Button theme="borderless" aria-label={'查看第 ' + row.rowNumber + ' 行资料'} onClick={() => setExpandedRow(expandedRow === row.rowNumber ? null : row.rowNumber)}>查看</Button>
      {row.status === 'failed' && <Button theme="borderless" aria-label={'重试第 ' + row.rowNumber + ' 行'} disabled={busy || !ops.can} onClick={() => submit([row], true)}>重试</Button>}
    </Space> },
  ];
  const startOver = () => { setStep('input'); setError(''); setPreview([]); setResults({}); ops.dirty(false); };
  return <div className="materials-import" aria-busy={busy}>
    <Steps type="basic" current={['input', 'preview', 'result'].indexOf(step)}><Steps.Step title="上传表格"/><Steps.Step title="校验预览"/><Steps.Step title="导入结果"/></Steps>
    {provider && <Typography.Text strong>{translateLabel("服务商")}{provider.name}</Typography.Text>}
    {(ops.conflict || failed.some(row => row.message.includes('提交结果待确认'))) && <Banner type="warning" description={
      <>请核对最新数据后重试。<Button theme="borderless" disabled={busy} onClick={ops.reload}>载入最新数据</Button></>}/>}
    {step === 'input' ? <>
      <div className="materials-actions">
        <Typography.Text type="secondary">每份最多 {MODEL_IMPORT_LIMIT} 条</Typography.Text>
        {kind === 'model'
          ? <Typography.Text link={{ href: import.meta.env.BASE_URL + 'templates/model-material-import.xlsx', download: '模型资料导入模板.xlsx' }}
              icon={<IconDownload aria-hidden="true"/>}>下载模板</Typography.Text>
          : <Button theme="borderless" icon={<IconDownload aria-hidden="true"/>} onClick={() => download(label + '导入模板.csv', [headers])}>下载模板</Button>}
      </div>
      <Upload accept=".xlsx,.csv" uploadTrigger="custom" fileList={[]} showUploadList={false} draggable dragIcon={<IconUpload aria-hidden="true"/>}
        dragMainText={'点击上传' + label + '表格或拖拽文件到这里'} dragSubText="支持 XLSX、UTF-8 CSV，单个文件不超过 10 MB"
        disabled={busy || !ops.can} onFileChange={files => readFile(files[0])}/>
      {kind === 'model' ? <ImportHelp/> : <Typography.Paragraph>{kind === 'provider'
        ? '填写服务商名称、服务商编码和供给类型。供给类型填写「自有模型推理服务」或「第三方模型服务」。其余字段选填。'
        : '每行填写已有服务商编码和模型编码，确认后添加一条供应模型。'}</Typography.Paragraph>}
    </> : <>
      <Typography.Title heading={6}><span ref={previewTitle} tabIndex={-1}>{fileName}</span></Typography.Title>
      <Banner type={problems.length ? 'warning' : 'success'} description={step === 'preview'
        ? `共 ${display.length} 条，可提交 ${available.length} 条，已存在或重复 ${count(display, 'skip')} 条，待修正 ${errors.length} 条`
        : `${successLabel} ${count(display, 'done')} 条，已存在或重复 ${count(display, 'skip')} 条，待修正 ${count(display, 'error')} 条，待重试 ${failed.length} 条`}/>
      <div className="materials-actions">
        <Checkbox checked={onlyProblems} onChange={event => {
          setOnlyProblems(event.target.checked); setExpandedRow(null); setPagination(value => ({ ...value, currentPage: 1 }));
        }}>只看问题记录</Checkbox>
        <Space wrap>
          <Button icon={<IconDownload aria-hidden="true"/>} onClick={() => download(label + '导入校验清单.csv', reportRows(display))}>下载校验清单</Button>
          {problems.length > 0 && <Button icon={<IconDownload aria-hidden="true"/>} onClick={() => download(label + '问题行.csv', reportRows(problems))}>下载问题行</Button>}
        </Space>
      </div>
      <div className="materials-import-preview"><Table rowKey="rowNumber" columns={columns} dataSource={visible.slice((currentPage - 1) * pageSize, currentPage * pageSize)}
        scroll={{ x: kind === 'relation' ? 925 : kind === 'model' ? 1385 : 1105 }} empty="暂无问题记录"
        pagination={{ pageSize, currentPage, total: visible.length, showSizeChanger: true, pageSizeOpts: [20, 50, 100], showTotal: true }}
        onChange={({ pagination }) => setPagination({ currentPage: pagination.currentPage, pageSize: pagination.pageSize })}/></div>
      {selected && <>
        <div className="materials-actions"><Typography.Title heading={6}>第 {selected.rowNumber} 行资料</Typography.Title>
          <Button onClick={() => setExpandedRow(null)}>收起资料</Button></div>
        <Descriptions align="left" data={headers.map((key, i) => ({ key, value: selected.cells[i] })).filter(field => field.value)}/>
      </>}
      {step === 'preview' && problems.length > 0 && available.length > 0 && <Checkbox disabled={busy} checked={skip}
        onChange={event => setSkip(event.target.checked)}>跳过 {problems.length} 条问题记录，仅提交 {available.length} 条有效记录</Checkbox>}
    </>}
    {error && <Banner type="danger" description={error}/>}
    <div className="materials-actions"><Space wrap>
      {step === 'input' ? <Button disabled={busy} onClick={() => close(false)}>{translateLabel("取消")}</Button> : <>
        <Button disabled={busy} onClick={startOver}>重新上传</Button>
        {step === 'result'
          ? <><Button disabled={busy} onClick={() => close(true)}>完成</Button>{failed.length > 1 && <Button disabled={busy || !ops.can} onClick={() => submit(failed, true)}>重试失败行</Button>}</>
          : <Button theme="solid" loading={busy} disabled={busy || !ops.can || !available.length || problems.length > 0 && !skip}
              onClick={() => submit(available)}>确认导入 {available.length} 条</Button>}
      </>}
    </Space></div>
  </div>;
}
