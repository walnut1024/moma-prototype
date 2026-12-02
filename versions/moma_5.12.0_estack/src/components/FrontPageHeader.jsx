import { useContext } from 'react';
import { Typography } from '@douyinfe/semi-ui';
import { appBase } from '../prototype-ui.mjs';
import { TenantXa26Context } from '../tenant-xa26-context.mjs';

const moduleArtwork = {
  'API 密钥': 'apiKeyManage',
  'API Key 管理': 'apiKeyManage',
  '用量统计': 'statisticsList',
  '空间用量': 'statisticsList',
  '调用观测': 'statisticsList',
  '模型订购': 'orderManageList',
  '订购与账单': 'orderManageList',
  '智能路由': 'smartRouteList',
  '项目分流': 'smartRouteList',
  'Token 计算器': 'tokenCalculator',
};

const moduleTitles = {
  'API 密钥': 'API 密钥管理',
  '模型订购': '订购模型管理',
  'Token 计算器': 'Token计算器',
};

export default function FrontPageHeader({ title, description, icon: Icon, actions, className = '' }) {
  const xa26 = useContext(TenantXa26Context);
  const artwork = xa26 && typeof title === 'string' && (title.endsWith('调用日志') ? 'callLog' : moduleArtwork[title]);
  const heading = (xa26 && moduleTitles[title]) || title;
  const headingContent = xa26 && title === '模型排行榜' ? <>模型 <span className="front-page-header-accent">排行榜</span></> : heading;
  return <section className={`front-page-header ${className}`.trim()} aria-label={`${heading}页面标题`} data-module-art={artwork || undefined}>
    <div className="front-page-header-copy"><Typography.Title component="h1" heading={3}>
      {Icon && <Icon className="front-page-header-icon" aria-hidden="true" />}{headingContent}
    </Typography.Title>{description && <Typography.Paragraph type="secondary">{description}</Typography.Paragraph>}</div>
    {actions && <div className="front-page-header-actions">{actions}</div>}
    {artwork && <img className="front-page-header-art" src={`${appBase}assets/tenant-xa26/modules/${artwork}.png`}
      alt="" width={80} height={80} decoding="async" />}
  </section>;
}
