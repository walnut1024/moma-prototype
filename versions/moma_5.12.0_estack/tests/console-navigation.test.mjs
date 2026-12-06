import test from 'node:test';
import assert from 'node:assert/strict';
import {consoleNavigation,consoleActiveItem} from '../src/console-navigation.mjs';
import {tenantXa26Navigation,tenantXa26ActiveItem,tenantXa26ProjectFilter} from '../src/tenant-xa26-navigation.mjs';
import {adminMenuSections,adminSections,canAccessPage} from '../src/admin-v2/navigation.mjs';
const labels=groups=>groups.flatMap(group=>group.items || [group.label]);

test('enterprise navigation has one project entry and groups calling controls by purpose',()=>{
  const groups=consoleNavigation({personal:false,internal:false,canManage:true});
  assert.deepEqual(groups.find(row=>row.id==='experience').items,['文本生成','图片生成','视频生成','语音识别']);
  assert.deepEqual(groups.find(row=>row.id==='observation').items,['用量统计','调用日志']);
  assert(!labels(groups).includes('订购与账单'));
  assert(!labels(groups).includes('组织及成员'));
  assert(labels(groups).includes('账户管理'));
  assert(labels(groups).includes('模型订购'));
  assert.equal(new Set(labels(groups)).size,labels(groups).length);
  assert.equal(groups.find(row=>row.id==='public').label,'');
  assert.deepEqual(groups.find(row=>row.id==='public').items,['首页','模型广场','项目管理']);
  assert(!groups.some(row=>row.id==='system'));
  const organizationGroups=consoleNavigation({personal:false,internal:false,canManage:true,canManageOrganization:true});
  assert.deepEqual(organizationGroups.find(row=>row.id==='system').items,['组织及成员']);
  assert(!labels(groups).includes('项目'));
  assert(!labels(groups).includes('我的项目'));
  assert.deepEqual(groups.find(row=>row.id==='connection').items,['API 密钥','工具接入','智能路由']);
  assert.deepEqual(groups.filter(row=>row.scope==='project').map(row=>row.id),['experience','connection','observation']);
});

test('personal navigation binds the same calling entries to its only default project without enterprise management',()=>{
  const entries=labels(consoleNavigation({personal:true,internal:false,canManage:true}));
  assert.equal(entries[0],'首页');
  assert(!entries.includes('操作记录'));
  assert(entries.includes('使用设置'));
  assert(entries.includes('账户管理'));
  for(const entry of ['项目','我的项目','项目管理','组织及成员','操作记录','空间总览']) assert(!entries.includes(entry));
  for(const entry of ['文本生成','图片生成','视频生成','语音识别','API 密钥','工具接入','智能路由','用量统计','调用日志','模型订购']) assert(entries.includes(entry));
});

test('commercial member and internal navigation do not expose purchasing controls',()=>{
  for(const context of [{personal:false,internal:false,canManage:false},{personal:false,internal:true,canManage:true}]) {
    const entries=labels(consoleNavigation(context));
    assert(!entries.includes('模型订购'));
    for(const entry of ['空间总览','运行表现','订购与账单']) assert(!entries.includes(entry));
    assert(!entries.includes('组织及成员'));
    assert(entries.includes('模型广场'));
    assert(!entries.includes('项目'));
    assert(entries.includes('项目管理'));
    assert(!entries.includes('我的项目'));
  }
});

test('deep detail links highlight their original navigation entry without merging observation or experience pages',()=>{
  assert.equal(consoleActiveItem('模型详情',false),'模型广场');
  assert.equal(consoleActiveItem('模型排行',false),'模型广场');
  assert.equal(consoleActiveItem('我的项目',false),'项目管理');
  assert.equal(consoleActiveItem('项目管理',false),'项目管理');
  assert.equal(consoleActiveItem('项目概览',false),'项目管理');
  assert.equal(consoleActiveItem('项目设置',false),'项目管理');
  assert.equal(consoleActiveItem('配额管理',false),'API 密钥');
  assert.equal(consoleActiveItem('密钥操作记录',false),'API 密钥');
  assert.equal(consoleActiveItem('调用日志留存',false),'调用日志');
  assert.equal(consoleActiveItem('调用观测',false),'调用观测');
  assert.equal(consoleActiveItem('项目概览',true),'首页');
  assert.equal(consoleActiveItem('项目设置',true),'使用设置');
  for(const page of ['文本生成','图片生成','视频生成','语音识别','用量统计','调用日志','模型订购']) {
    assert.equal(consoleActiveItem(page,false),page);
  }
});

test('access control in the operations sidebar follows existing tenant and project permissions',()=>{
  const customers=adminSections.find(group=>group.id==='customers');
  assert.equal(customers.workspace,'operations');
  const visible=role=>customers.items.map(item=>item.children[0][0]).filter(page=>canAccessPage(role,page));
  assert.deepEqual(visible('平台管理员'),['tenants','enterprise-model-prices']);
  assert.deepEqual(visible('运营人员'),['tenants','enterprise-model-prices']);
  assert.deepEqual(visible('运维人员'),[]);
  assert(canAccessPage('运营人员','projects',undefined,new URLSearchParams({tenant:'customer-a'})));
  assert(canAccessPage('平台管理员','organization-members'));
  assert(!canAccessPage('运维人员','organization-members'));
});

test('the sidebar shows access control only in internal mode and commerce only in commercial mode',()=>{
  const ids=(workspace,mode)=>adminMenuSections(workspace,mode).map(group=>group.id);
  const internal=ids('operations','internal');
  const commercial=ids('operations','commercial');
  assert(internal.includes('customers'));
  assert(!internal.includes('commerce'));
  assert(commercial.includes('commerce'));
  assert(!commercial.includes('customers'));
  assert.deepEqual(internal.filter(id=>id!=='customers'),commercial.filter(id=>id!=='commerce'));
  assert.deepEqual(ids('maintenance','internal'),ids('maintenance','commercial'));
});

test('restored package and model library entries respect license and workspace restrictions',()=>{
  assert(canAccessPage('运营人员', 'package-production', { commercial: true }));
  assert(!canAccessPage('运营人员', 'package-production', { commercial: false }));
  assert(canAccessPage('运维人员', 'ops-model-library', { commercial: true }));
  assert(!canAccessPage('运营人员', 'ops-model-library', { commercial: true }));
});

test('XA 2.6 tenant navigation separates global and project views and preserves role restrictions',()=>{
  const tenant={personal:false,internal:false,canManage:true,canManageOrganization:true};
  const global=labels(tenantXa26Navigation({...tenant,projectMode:false}));
  const project=labels(tenantXa26Navigation({...tenant,projectMode:true}));
  assert.deepEqual(global.slice(0,3),['首页','项目管理','模型广场']);
  assert(!global.includes('模型体验'));
  assert(!project.includes('项目管理'));
  assert(project.includes('模型体验'));
  assert(project.includes('Token 计算器'));
  for (const page of ['文本生成','图片生成','视频生成','语音识别']) assert.equal(tenantXa26ActiveItem(page,false,true),'模型体验');
  assert.equal(tenantXa26ActiveItem('项目概览',false,true),'首页');
  const member=labels(tenantXa26Navigation({...tenant,canManage:false,canManageOrganization:false,projectMode:true}));
  const internal=labels(tenantXa26Navigation({...tenant,internal:true,projectMode:true}));
  for (const entry of ['模型订购','订购与账单']) {
    assert(!member.includes(entry));
    assert(!internal.includes(entry));
  }
  assert(!member.includes('组织及成员'));
});

test('XA 2.6 global report filters accept only IDs of available projects, with empty selection meaning all',()=>{
  const projects=[{id:'project-a'},{id:'project-b'}];
  assert.deepEqual(tenantXa26ProjectFilter(['other-space','project-a','project-a'],projects),['project-a']);
  assert.deepEqual(tenantXa26ProjectFilter(['project-a','project-b'],projects),[]);
  assert.deepEqual(tenantXa26ProjectFilter([],projects),[]);
});
