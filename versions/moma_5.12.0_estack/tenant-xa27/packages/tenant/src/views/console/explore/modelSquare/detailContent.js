import { scenarios } from './discovery'

// Include a prompt only for an advertised task or a matching pair of modalities.
export function exampleKeys(model) {
  const keys = scenarios(model)
  const input = model.inputFormats
  const output = model.outputFormats
  if (input.includes('IMAGE') && output.includes('TEXT') && keys.every(key => key !== 'speech')) keys.push('chart')
  if (model.tasks.includes('语音合成')) keys.push('synthesis')
  if (model.kind === 'embedding' && (input.includes('TEXT') || model.tasks.includes('文本向量化'))) keys.push('embedding')
  if (model.kind === 'rerank' && (input.includes('TEXT') || model.tasks.includes('文档重排'))) keys.push('rerank')
  if (!keys.length && model.tasks.some(task => ['对话', '文本生成', '文本理解与提取'].includes(task))) keys.push('text')
  return keys
}

export const detailContent = {
  'zh-CN': {
    capabilities: '核心能力', examples: '场景示例', specs: '技术规格', prices: '服务与价格', related: '相关模型',
    languages: '支持语言', maxOutput: '最大输出', docs: '模型文档', more: '更多规格',
    prompt: '示例输入', expected: '预期输出', copy: '复制输入', copyId: '复制模型 ID',
    document: {
      title: '对比两版文档',
      guide: '把两版原文放在一起，指定需要对比的字段，便于核对变动和影响范围。',
      prompt: '只列出交付条款中有变动的项目。\n旧版：提交后 5 个工作日内交付，含 2 次修改。\n新版：提交后 3 个工作日内交付，含 2 次修改。',
      expected: '交付周期从 5 个工作日缩短至 3 个工作日，提前 2 个工作日。'
    },
    code: {
      title: '生成业务校验代码',
      guide: '用明确的边界条件描述规则，并让模型同时给出通过与不通过的用例。',
      prompt: '用 JavaScript 判断购买数量是否为 1 到 99 之间的整数，包含两端。给出两个边界用例。',
      expected: 'const valid = n => Number.isInteger(n) && n >= 1 && n <= 99\n\nvalid(99)   // true\nvalid(100)  // false'
    },
    chart: {
      title: '解读业务图表',
      guide: '附上带有数据标注的图表，要求回答时保留原始数值和计算过程。',
      prompt: '附图为季度订单量柱状图，第一季度 120 单，第二季度 150 单。请计算环比增幅。',
      expected: '第二季度增加 30 单。环比增幅为 (150 − 120) ÷ 120 = 25%。'
    },
    speech: {
      title: '整理会议录音',
      guide: '上传录音，分别提取发言内容、负责人和截止时间。',
      prompt: '录音片段\n甲：周五之前能给出新方案吗？\n乙：可以，我周四下班前发给你。\n请整理为一条待办。',
      expected: '待办：发送新方案\n负责人：乙\n截止时间：周四下班前'
    },
    picture: {
      title: '制作产品主图',
      guide: '描述商品、背景、光线和构图，给后续排版预留空间。',
      prompt: '为白色陶瓷茶杯制作一张横版主图。清晨侧光，浅木桌面，杯子放在画面右侧，左侧留白，不要文字。',
      expected: '一张横向静物图。杯身和投影位于右侧，左侧保留干净的桌面，可排入标题。'
    },
    movie: {
      title: '设计短片镜头',
      guide: '按时间顺序说明主体动作和镜头变化，保持场景连贯。',
      prompt: '拍摄一段清晨的茶园。镜头从带露珠的茶叶缓慢后移，逐渐露出远处的茶山。全程保持同一方向的柔光。',
      expected: '一段连续后移的镜头，从叶片特写过渡到茶园全景，远山逐渐清晰。'
    },
    text: {
      title: '提取工作事项',
      guide: '给出原文，指定需要提取的字段及排列顺序。',
      prompt: '将通知整理为「时间、地点、事项」三项。通知：周五 14 点到 3 号会议室讨论上线计划。',
      expected: '时间：周五 14:00\n地点：3 号会议室\n事项：讨论上线计划'
    },
    synthesis: {
      title: '录制服务提示', guide: '提供完整播报内容和停顿要求。',
      prompt: '朗读“欢迎来电，请稍候。”，在逗号处稍作停顿。', expected: '一段在“欢迎来电”后短暂停顿的语音。'
    },
    embedding: {
      title: '文档检索', guide: '将问题和文档分别转为向量，供检索系统比较相似度。',
      prompt: '问题：如何修改收货地址？\n文档：订单发货前可在订单详情中编辑地址。', expected: '问题和文档各对应一个向量，可用于相似度检索。'
    },
    rerank: {
      title: '重排检索结果', guide: '传入问题和候选段落，按相关性排序。',
      prompt: '问题：如何修改收货地址？\n甲：支持七天退货。\n乙：发货前可在订单详情中编辑地址。', expected: '乙排在甲之前，优先展示地址修改方法。'
    }
  },
  'zh-HK': {
    capabilities: '核心能力', examples: '場景示例', specs: '技術規格', prices: '服務與價格', related: '相關模型',
    languages: '支援語言', maxOutput: '最大輸出', docs: '模型文件', more: '更多規格',
    prompt: '示例輸入', expected: '預期輸出', copy: '複製輸入', copyId: '複製模型 ID',
    document: {
      title: '對比兩版文件', guide: '放入兩版原文並指定要對比的欄位，方便核對變動和影響範圍。',
      prompt: '只列出交付條款中有變動的項目。\n舊版：提交後 5 個工作日內交付，含 2 次修改。\n新版：提交後 3 個工作日內交付，含 2 次修改。',
      expected: '交付週期從 5 個工作日縮短至 3 個工作日，提前 2 個工作日。'
    },
    code: {
      title: '產生業務驗證程式碼', guide: '用明確的邊界條件描述規則，並要求同時給出通過與不通過的測試案例。',
      prompt: '用 JavaScript 判斷購買數量是否為 1 至 99 之間的整數，包含兩端。給出兩個邊界案例。',
      expected: 'const valid = n => Number.isInteger(n) && n >= 1 && n <= 99\n\nvalid(99)   // true\nvalid(100)  // false'
    },
    chart: {
      title: '解讀業務圖表', guide: '附上標有數據的圖表，要求保留原始數值和計算過程。',
      prompt: '附圖為季度訂單量柱狀圖，第一季 120 單，第二季 150 單。請計算按季增幅。',
      expected: '第二季增加 30 單。按季增幅為 (150 − 120) ÷ 120 = 25%。'
    },
    speech: {
      title: '整理會議錄音', guide: '上載錄音，分別提取發言內容、負責人和截止時間。',
      prompt: '錄音片段\n甲：星期五前可以交新方案嗎？\n乙：可以，我星期四下班前發給你。\n請整理為一項待辦事項。',
      expected: '待辦：發送新方案\n負責人：乙\n截止時間：星期四下班前'
    },
    picture: {
      title: '製作產品主圖', guide: '描述商品、背景、光線和構圖，為後續排版預留空間。',
      prompt: '為白色陶瓷茶杯製作一張橫版主圖。清晨側光，淺木桌面，杯子放在畫面右側，左側留白，無文字。',
      expected: '一張橫向靜物圖。杯身和投影位於右側，左側保留乾淨的桌面，可排入標題。'
    },
    movie: {
      title: '設計短片鏡頭', guide: '按時間順序說明主體動作和鏡頭變化，保持場景連貫。',
      prompt: '拍攝一段清晨的茶園。鏡頭從帶露珠的茶葉緩慢後移，逐漸露出遠處的茶山。全程保持同一方向的柔光。',
      expected: '一段連續後移的鏡頭，從葉片特寫過渡到茶園全景，遠山逐漸清晰。'
    },
    text: {
      title: '提取工作事項', guide: '給出原文，指定要提取的欄位和排列順序。',
      prompt: '將通知整理為「時間、地點、事項」三項。通知：星期五下午 2 時到 3 號會議室討論上線計劃。',
      expected: '時間：星期五 14:00\n地點：3 號會議室\n事項：討論上線計劃'
    },
    synthesis: {
      title: '錄製服務提示', guide: '提供完整播報內容和停頓要求。',
      prompt: '朗讀「歡迎來電，請稍候。」，在逗號處稍作停頓。', expected: '一段在「歡迎來電」後短暫停頓的語音。'
    },
    embedding: {
      title: '文件檢索', guide: '將問題和文件分別轉為向量，供檢索系統比較相似度。',
      prompt: '問題：如何修改收貨地址？\n文件：訂單發貨前可在訂單詳情中編輯地址。', expected: '問題和文件各對應一個向量，可用於相似度檢索。'
    },
    rerank: {
      title: '重排檢索結果', guide: '傳入問題和候選段落，按相關性排序。',
      prompt: '問題：如何修改收貨地址？\n甲：支援七天退貨。\n乙：發貨前可在訂單詳情中編輯地址。', expected: '乙排在甲之前，優先展示地址修改方法。'
    }
  },
  'en-US': {
    capabilities: 'Core capabilities', examples: 'Use cases', specs: 'Specifications', prices: 'Services and pricing', related: 'Related models',
    languages: 'Languages', maxOutput: 'Maximum output', docs: 'Documentation', more: 'More specifications',
    prompt: 'Example input', expected: 'Expected output', copy: 'Copy input', copyId: 'Copy model ID',
    document: {
      title: 'Compare document versions', guide: 'Provide both versions and name the fields that matter to your review.',
      prompt: 'List only changes to the delivery terms.\nOriginal terms include delivery in 5 working days with 2 revisions.\nRevised terms include delivery in 3 working days with 2 revisions.',
      expected: 'The delivery time decreased from 5 to 3 working days, a reduction of 2 working days.'
    },
    code: {
      title: 'Generate validation code', guide: 'Specify the boundaries and ask for a passing and failing test.',
      prompt: 'Write JavaScript to check whether an order quantity is an integer from 1 through 99 inclusive. Show two boundary tests.',
      expected: 'const valid = n => Number.isInteger(n) && n >= 1 && n <= 99\n\nvalid(99)   // true\nvalid(100)  // false'
    },
    chart: {
      title: 'Read a business chart', guide: 'Attach a labeled chart and ask the model to show its figures and calculations.',
      prompt: 'A bar chart shows 120 orders in Q1 and 150 orders in Q2. Find the quarter-over-quarter growth rate.',
      expected: 'Q2 had 30 more orders than Q1. The growth rate was (150 − 120) ÷ 120 = 25%.'
    },
    speech: {
      title: 'Summarize a meeting', guide: 'Upload a recording and ask for the task, owner and deadline.',
      prompt: 'Audio excerpt\nAlex asks for the new proposal before Friday.\nSam agrees to send it by the end of Thursday.\nExtract one action item.',
      expected: 'Send the new proposal. Sam will deliver it by the end of Thursday.'
    },
    picture: {
      title: 'Create a product image', guide: 'Describe the product, background, lighting and space for copy.',
      prompt: 'Create a landscape image of a white ceramic cup on light wood in morning light. Leave the left side empty. Keep the cup on the right. Omit text.',
      expected: 'A still life with the cup and its shadow on the right and a clear tabletop on the left for a headline.'
    },
    movie: {
      title: 'Plan a video shot', guide: 'Describe the action and camera movement in order for a continuous scene.',
      prompt: 'Film a tea garden at dawn. Pull back slowly from a dewy leaf to reveal the hillside. Keep soft light coming from one side.',
      expected: 'A continuous pullback from a close-up of a leaf to a wide shot of the tea garden with the hills in focus.'
    },
    text: {
      title: 'Extract action items', guide: 'Provide the source and specify which fields to extract and in what order.',
      prompt: 'Return the time, place and topic from this notice. Meet in room 3 on Friday at 2 PM to discuss the launch plan.',
      expected: 'Friday at 2 PM\nRoom 3\nLaunch plan discussion'
    },
    synthesis: {
      title: 'Record a voice prompt', guide: 'Specify the script and desired pauses.',
      prompt: 'Read “Thanks for calling, please hold.” Pause briefly at the comma.', expected: 'A recording with a short pause after “Thanks for calling”.'
    },
    embedding: {
      title: 'Search documents', guide: 'Convert a question and a document into vectors to compare their similarity.',
      prompt: 'How do I change a delivery address?\nCustomers can edit addresses in order details before shipping.', expected: 'Two vectors, one for the query and one for the document, ready for similarity search.'
    },
    rerank: {
      title: 'Rank search results', guide: 'Provide a question and a list of candidate passages to rank by relevance.',
      prompt: 'How do I change a delivery address?\nA. Returns are accepted within seven days.\nB. Edit the address in order details before shipping.', expected: 'B ranks above A because it explains how to change an address.'
    }
  }
}
