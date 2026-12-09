import { Card, Tabs } from './xa24/HaloUI.jsx';
import AdminPageHeading from './AdminPageHeading';
import Table from './AdminTable';
import operatingModes from '../../OPERATING_MODES.html?raw';

const operatingModesDocument = operatingModes.replace('<head>', '<head><base href="about:srcdoc">');

export default function GuideGlossary({ section, english }) {
  const [table] = section.blocks;
  const chineseColumns = table.headings.slice(0, 3).map((title, index) => ({
    title, key: title, render: (_, row) => row[index],
  }));
  const englishColumns = [
    { title: 'Field', key: 'field', render: (_, row) => row[1] },
    { title: 'Definition', key: 'definition', render: (_, row) => row[3] },
  ];
  return <article className="admin-page-stack" lang={english ? 'en' : 'zh-CN'}>
    <AdminPageHeading title={english ? 'Platform Glossary' : '平台术语'}/>
    <Card><Tabs type="line" defaultActiveKey="fields" keepDOM={false}>
      <Tabs.TabPane itemKey="fields" tab={english ? 'Key Concepts and Fields' : section.title}>
        <Table columns={english ? englishColumns : chineseColumns} dataSource={table.rows} rowKey={row => row[0]} pagination={false}/>
      </Tabs.TabPane>
      <Tabs.TabPane itemKey="operating-modes" tab={english ? 'Operating Modes' : '运营模式'}>
        <iframe
          title={english ? 'Operating Modes Comparison' : '运营模式对照'}
          sandbox=""
          srcDoc={operatingModesDocument}
          style={{ display: 'block', width: '100%', height: 'max(24rem, calc(100dvh - 15rem))', border: 0 }}
        />
      </Tabs.TabPane>
    </Tabs></Card>
  </article>;
}
