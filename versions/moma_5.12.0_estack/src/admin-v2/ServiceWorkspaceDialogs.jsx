import { useChannelText } from './channel-language';
import { providerOffer } from '../service-access.mjs';
import Table from './AdminTable';
import { useState } from 'react';
import { Button, Input, Typography } from './xa24/HaloUI.jsx';
import { IconPlus, IconDelete } from './xa24/HaloIcons.jsx';
import { Choice, Notice } from './ServiceUI';
import { tariffOptions, tariffScenarioUnit, tariffScenarioUnits } from './tariff-dictionary';
import { retailItems } from './service-commercial';
import { servicePriceIdentity, commercialPriceBase, activeModelSalePrice, unifiedBillingDraft, activeProviderPrice } from './service-workspace';
import { priceItems } from './model-management';
import { itemMoney } from './SupplyPriceEditor';

export function RetailPriceFields({state,rows,setRows,ops,prefix,readOnly=false,onEdit,identity,pricingOnly=false}) {
  const translateLabel = useChannelText();
  const update=(index,patch)=>setRows(current=>current.map((item,i)=>i===index?{...item,...patch}:item));
  const options=(available,value)=>[['unselected','请选择'],...available.map(name=>[name,name]),...(value && !available.includes(value)?[[value,value+'（已保存）']]:[])];
  const text=value=>value==null || value===''?'—':value;
  return <div className="ss-body"><div className="ss-section-bar">{readOnly?<Button disabled={!ops.can} onClick={onEdit}>{translateLabel("编辑模型刊例价")}</Button>:<Button icon={<IconPlus aria-hidden="true"/>} disabled={!ops.can || rows.length>=100} onClick={()=>setRows(current=>[...current,{name:'',condition:'',unit:'',currency:'CNY',amount:''}])}>添加计费项</Button>}</div>
    <Table size="small" rowKey="index" pagination={false} scroll={{x:identity?1060:820}}
      empty={readOnly ? '尚未配置模型刊例价。' : pricingOnly
        ? translateLabel('请添加计费项，0 表示免费，金额必填。', 'Add a billing item. Enter 0 for free usage. An amount is required.')
        : '请添加对外计费项，0 表示免费，金额必填。'}
      dataSource={rows.map((item,index)=>({...item,index}))} columns={[
      ...(identity?[{title:'服务商',width:140,render:(_,item)=>({children:identity.supplierName,props:{rowSpan:item.index===0?rows.length:0}})},{title:'模型 ID',width:200,render:(_,item)=>({children:identity.callId || '待配置',props:{rowSpan:item.index===0?rows.length:0}})}]:[]),
      {title:'计费项',width:210,render:(_,item)=>readOnly?<div>{text(item.name)}{item.condition && <Typography.Paragraph type="tertiary">{item.condition}</Typography.Paragraph>}</div>:<div className="ss-field-stack"><Choice transfer label={`${prefix}第 ${item.index+1} 项计费项`} filter value={item.name || 'unselected'} disabled={!ops.can} options={options(tariffOptions(state,'scenario'),item.name)} onChange={name=>update(item.index,{name:name==='unselected'?'':name,unit:tariffScenarioUnit(state,name)})}/>{item.condition && <Typography.Paragraph type="tertiary">{item.condition}</Typography.Paragraph>}</div>},
      {title:'模型刊例价',width:170,align:'right',render:(_,item)=>readOnly?text(item.amount):<Input aria-label={`${prefix}第 ${item.index+1} 项金额`} inputMode="decimal" placeholder="必填；0 为免费" value={item.amount} disabled={!ops.can} onChange={amount=>update(item.index,{amount})}/>},
      {title:'计费单位',width:180,render:(_,item)=>readOnly?text(item.unit):<Choice transfer label={`${prefix}第 ${item.index+1} 项单位`} filter value={item.unit || 'unselected'} options={options(tariffScenarioUnits(state,item.name),item.unit)} disabled={!ops.can || !item.name} onChange={unit=>update(item.index,{unit:unit==='unselected'?'':unit})}/>},
      {title:'货币',width:130,render:(_,item)=>readOnly?text(item.currency):<Choice transfer label={`${prefix}第 ${item.index+1} 项货币`} filter value={item.currency} options={options(tariffOptions(state,'currency'),item.currency)} disabled={!ops.can} onChange={currency=>update(item.index,{currency:currency==='unselected'?'':currency})}/>},
      ...(!readOnly?[{title:'操作',width:90,render:(_,item)=><Button size="small" theme="borderless" type="danger" icon={<IconDelete aria-hidden="true"/>} aria-label={`移除${prefix}第 ${item.index+1} 项`} disabled={!ops.can} onClick={()=>setRows(current=>current.filter((_,i)=>i!==item.index))}/>}]:[]),
    ]}/>
  </div>;
}
export function CommercialDialog({state,model,ops,close,providerId='',readOnly=false,onEdit}) {
  const translateLabel = useChannelText();
  const initial=()=>({
    callId:providerId?providerOffer(model,providerId)?.callId || '':model.modelId,
    items:providerId?priceItems(activeProviderPrice(state,model.id,providerId),model).map(({name,condition,unit,currency,amount})=>({
      name,condition:condition || '',unit,currency,amount:amount==null?'':String(amount/1000000),
    })):unifiedBillingDraft(state,model),
  });
  const [value,setValue]=useState(()=>structuredClone(initial())),[base,setBase]=useState(()=>commercialPriceBase(state,model,providerId));
  const [preview,setPreview]=useState(false),[publishing,setPublishing]=useState(false);
  const current=providerId?activeProviderPrice(state,model.id,providerId):activeModelSalePrice(state,model.id);
  const change=update=>{if(publishing)return;setValue(row=>({...row,items:update(row.items)}));setPreview(false);ops.dirty(true);ops.setError('');};
  const publish=async()=>{if(publishing)return;setPublishing(true);try{if(await ops.run('commercialPublish',{kind:'price',providerId,value,expectedBase:base,confirmed:true},model.id)){setPreview(false);ops.dirty(false);close();}}finally{setPublishing(false);}};
  return <section className="ss-body" aria-label={providerId?'模型刊例价':'模型刊例价'}>
    {ops.conflict && <Notice error>其他页面的数据已变化，当前输入保留。载入后请重新打开配置核对。<Button onClick={ops.reload}>载入最新数据</Button></Notice>}
    {base!==commercialPriceBase(state,model,providerId) && <Notice error>配置已变化，当前输入保留。<Button theme="borderless" disabled={!ops.can} onClick={()=>{setBase(commercialPriceBase(state,model,providerId));setPreview(false);ops.dirty(true);}}>按当前配置重新核对</Button></Notice>}
    <RetailPriceFields state={state} identity={servicePriceIdentity(state,model,providerId)} readOnly={readOnly} onEdit={onEdit} rows={readOnly?initial().items:value.items} setRows={change} ops={{...ops,can:ops.can && !publishing}} prefix="模型刊例价"/>
    {preview && <Notice><Typography.Title heading={5}>模型刊例价变更预览</Typography.Title><Typography.Paragraph>当前模型刊例价{current?' v'+current.version:'未配置'}：</Typography.Paragraph>{priceItems(current,model).map((row,index)=><Typography.Paragraph key={index}>{row.name}：{itemMoney(row)} / {row.unit}</Typography.Paragraph>)}<Typography.Paragraph>发布后模型刊例价：</Typography.Paragraph>{value.items.map((row,index)=><Typography.Paragraph key={index}>{row.name}：{row.currency} {row.amount==='' || row.amount==null?'未填写':row.amount} / {row.unit}</Typography.Paragraph>)}<Typography.Paragraph>发布成功后立即用于后续新请求，含已有订购组织；已开始请求及历史保持原价。仅发布本次模型刊例价，其他配置保持不变。</Typography.Paragraph></Notice>}
    {ops.error && <Notice error>{ops.error}</Notice>}
    {!readOnly && <div className="ss-footer">
      {preview ? <>
        <Button type="tertiary" disabled={publishing} onClick={() => setPreview(false)}>取消预览</Button>
        <Button theme="solid" disabled={!ops.can || publishing} loading={publishing} onClick={publish}>确认发布模型刊例价</Button>
      </> : <>
        <Button type="tertiary" disabled={publishing} onClick={close}>{translateLabel("取消")}</Button>
        <Button theme="solid" disabled={!ops.can || publishing} onClick={() => {
          try { retailItems(state, value.items, current?.items); ops.setError(''); setPreview(true); }
          catch (issue) { setPreview(false); ops.setError(issue.message); }
        }}>预览变更</Button>
      </>}
    </div>}
  </section>;
}
