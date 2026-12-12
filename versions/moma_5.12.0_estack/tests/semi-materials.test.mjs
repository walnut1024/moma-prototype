import test from 'node:test';
import assert from 'node:assert/strict';
import { displayAdminBusinessCopy, displayBusinessCopy, displayPresetDescription } from '../src/display-copy.mjs';
import { modelMetadataDraft } from '../src/admin-v2/model-metadata-draft.js';

test('shared material form drafts preserve manual metadata, explicit values and unknown capabilities',()=>{
  const model={name:'Manual',modelId:'manual-model',type:'text',profile:{author:'手工作者',releaseDate:'2026-10',supportedParameters:['temperature'],defaultParameters:{temperature:0}},capabilities:{context:null,tools:false,output:0}};
  const before=structuredClone(model),draft=modelMetadataDraft(model);
  assert.equal(draft.profile.author,'手工作者');assert.equal(draft.profile.releaseDate,'2026-10');
  assert.deepEqual(draft.profile.defaultParameters,{temperature:0});assert.equal(draft.capabilities.context,null);assert.equal(draft.capabilities.tools,false);assert.equal(draft.capabilities.output,0);
  assert.deepEqual(model,before);assert.deepEqual(modelMetadataDraft().capabilities,{streaming:null,tools:null,context:null,output:null});
});

test('format known samples without editing fragments of names, answers or audit notes', () => {
  assert.match(displayBusinessCopy('识别结果为演示内容。'), /示例/);
  assert.equal(displayAdminBusinessCopy('供应商'), '服务商');
  for (const value of ['交付演示环境维护组', '供应商说明：模拟连接测试', '我的备注：识别结果为演示内容。', null, 0]) {
    assert.equal(displayBusinessCopy(value), value);
    assert.equal(displayAdminBusinessCopy(value), value);
  }
});

test('only the original preset descriptions are formatted and unrelated edits preserve stored text', () => {
  const deepseek = { id:'model-1', modelId:'deepseek-v4-pro', description:'用于原型模拟' };
  const provider = { id:'preset-supplier-aliyun', onboardingPresetId:'prototype-linkage', description:'原型模拟服务商' };
  for (const [record, expected] of [
    [deepseek, '对话、文本生成'],
    [{ ...deepseek, id:'preset-deepseek-v4-pro' }, '对话、文本生成'],
    [{ ...deepseek, id:'preset-seedance-2.5', modelId:'seedance-2.5' }, '文生视频'],
    [provider, '预置服务商'],
    [{ id:'supplier-template-DeepSeek-V4-Flash-0731', modelId:'deepseek-v4-flash-0731', name:'DeepSeek-V4-Flash-0731',
      description:'DeepSeek-V4-Flash-0731 的模型资料演示记录，具体能力规格待核对。' }, '具体能力规格待核对。'],
  ]) {
    const draft = record.modelId ? modelMetadataDraft(record) : { ...record };
    draft.name = '新名称';
    assert.equal(displayPresetDescription(record, draft.description), expected);
    assert.equal(draft.description, record.description);
    assert.equal(displayPresetDescription(record, '自定义说明'), '自定义说明');
    assert.equal(displayPresetDescription({ ...record, id:'custom' }), record.description);
    const custom = { ...record, description:'供应商说明：' + record.description };
    assert.equal(displayPresetDescription(custom), custom.description);
    if (record.modelId) assert.equal(modelMetadataDraft(custom).description, custom.description);
  }
  assert.equal(displayPresetDescription({ ...deepseek, modelId:'other' }), deepseek.description);
  assert.equal(displayPresetDescription({ ...provider, onboardingPresetId:'other' }), provider.description);
});
