import { useId, useRef, useState } from 'react';
import { Button } from '@douyinfe/semi-ui';
import './tenant-xa26-trend-picker.css';

const LIMIT = 5;

export function selectXa26TrendModels(models, selectedIds) {
  return (selectedIds === null ? models : models.filter(model => selectedIds.includes(model.id))).slice(0, LIMIT);
}

export default function TenantXa26TrendPicker({ models, selectedIds, onChange }) {
  const dialog = useRef(null);
  const searchInput = useRef(null);
  const titleId = useId();
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState([]);
  const selected = selectXa26TrendModels(models, selectedIds);
  const matches = models.filter(model => model.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const atLimit = draft.length >= LIMIT;

  function openPicker() {
    setDraft(selected.map(model => model.id));
    setSearch('');
    dialog.current.showModal();
    searchInput.current.focus();
  }

  function applySelection() {
    const next = selectXa26TrendModels(models, draft).map(model => model.id);
    if (next.length !== selected.length || next.some((id, index) => id !== selected[index].id)) onChange(next);
    dialog.current.close();
  }

  return <div className="xa26-trend-picker">
    {selected.length > 0 && <span className="xa26-trend-count">已选 {selected.length} 个</span>}
    <button className="xa26-trend-link" type="button" aria-haspopup="dialog" disabled={!models.length} onClick={openPicker}>选择模型</button>
    <dialog ref={dialog} className="xa26-trend-dialog" aria-labelledby={titleId}>
      <div className="xa26-trend-header">
        <h2 id={titleId}>选择模型</h2>
        <input ref={searchInput} type="search" value={search} placeholder="搜索模型名" aria-label="搜索模型名"
          autoComplete="off" onChange={event => setSearch(event.target.value)} />
      </div>
      <div className="xa26-trend-list">
        {matches.map(model => <label key={model.id} className="xa26-trend-option">
          <input type="checkbox" checked={draft.includes(model.id)} disabled={atLimit && !draft.includes(model.id)}
            onChange={event => setDraft(event.target.checked ? [...draft, model.id] : draft.filter(id => id !== model.id))} />
          <i style={{ backgroundColor:model.color }} aria-hidden="true" /><span>{model.name}</span>
        </label>)}
        {!matches.length && <p>暂无匹配的模型</p>}
      </div>
      <footer className="xa26-trend-footer">
        <div>
          <span className="xa26-trend-count" aria-live="polite">已选 {draft.length} / {LIMIT}</span>
          <div className="xa26-trend-bulk">
            {atLimit && models.length > LIMIT && <span className="xa26-trend-count">请先取消一项，再选其他模型</span>}
            <button className="xa26-trend-link" type="button" disabled={!draft.length} onClick={() => setDraft([])}>清空</button>
          </div>
        </div>
        <div className="xa26-trend-actions">
          <Button type="tertiary" theme="outline" onClick={() => dialog.current.close()}>取消</Button>
          <Button theme="solid" onClick={applySelection}>应用</Button>
        </div>
      </footer>
    </dialog>
  </div>;
}
