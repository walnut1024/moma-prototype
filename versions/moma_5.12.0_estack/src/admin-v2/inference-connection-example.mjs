import { demoConnectionDeploymentId } from './inference-demo-data.js';

const id = 'connection-demo-bge-m3';

export const inferenceConnectionExample = {
  id,
  name: '内置模型推理 - 文本向量化 - 南京 BGE-M3',
  provider: { id: 'provider-internal-inference', name: '内置模型推理' },
  endpoint: {
    id,
    channelSourceType: 'selfHosted',
    interfaceType: 'openai',
    modelProtocol: 'openai-embeddings',
    endpointPath: '/embeddings',
    baseUrl: 'https://inference.demo.invalid/deploy-bge-m3-nj/v1',
    authMode: 'none',
    directoryNote: '南京推理集群的 BGE-M3 向量检索服务。',
  },
  credentials: [],
  status: '待验证',
  modelCount: 1,
  models: [{
    key: 'bge-m3',
    modelName: 'BGE-M3',
    master: { type: 'embedding' },
    association: { upstreamModelId: 'bge-m3' },
  }],
};

const arkProvider = { id: 'provider-ark-official', name: '火山方舟', sourceType: 'thirdParty' };
const arkBaseUrl = 'https://beijing.ark.example.invalid/api/v3';
const arkTextExample = {
  id: 'supplier-review-CH-201',
  name: '火山方舟 - 文本对话 - 北京',
  provider: arkProvider,
  endpoint: {
    id: 'supplier-review-CH-201', channelSourceType: 'thirdParty', interfaceType: 'openai',
    endpointPath: '/chat/completions', baseUrl: arkBaseUrl, authMode: 'none',
    directoryNote: '北京接入点，用于文本对话。',
  },
  credentials: [],
  status: '待验证',
  modelCount: 1,
  models: [{ key: 'doubao-pro', modelName: 'Doubao-Pro', master: { type: 'text' },
    association: { upstreamModelId: 'doubao-pro' } }],
};

const arkVideoExample = {
  id: 'supplier-review-CH-204',
  name: '火山方舟 - 视频生成 - 北京',
  provider: arkProvider,
  endpoint: {
    id: 'supplier-review-CH-204', channelSourceType: 'thirdParty', interfaceType: 'custom',
    modelProtocol: 'ark-video', endpointPath: '/contents/generations/tasks', baseUrl: arkBaseUrl, authMode: 'none',
    directoryNote: '北京接入点，用于 Seedance 视频生成。',
  },
  credentials: [],
  status: '待验证',
  modelCount: 1,
  models: [{ key: 'seedance-2-0', modelName: 'Seedance 2.0', master: { type: 'video' },
    association: { upstreamModelId: 'doubao-seedance-2-0-260128' } }],
};

export function connectionExamplesFor(endpoints) {
  const ids = new Set(endpoints.map(row => row.id));
  const hasBge = endpoints.some(row => row.inferenceSource?.deploymentId === demoConnectionDeploymentId);
  return [inferenceConnectionExample, arkTextExample, arkVideoExample].filter(row =>
    !ids.has(row.id) && (row !== inferenceConnectionExample || !hasBge));
}

// Apply labels to unchanged built-in examples, preserving any operator-edited name.
const oldFixtureNames = new Map([
  ["service-review-endpoint-deepseek-deepseek-1", ["DeepSeek 官方主连接", "DeepSeek 官方 - 文本对话 - 专线"]],
  ["service-review-endpoint-deepseek-siliconflow-1", ["硅基流动主连接", "硅基流动 - 文本对话 - DeepSeek 资源池"]],
  ["service-review-endpoint-deepseek-aggregate-1", ["云端聚合主连接", "云端聚合 - 文本对话 - DeepSeek 资源池"]],
  ["service-review-endpoint-qwen-aliyun-1", ["阿里云百炼主连接", "阿里云百炼 - 文本对话 - 主用"]],
  ["service-review-endpoint-qwen-aliyun-2", ["阿里云百炼备用连接 2", "阿里云百炼 - 文本对话 - 备用"]],
  ["service-review-endpoint-qwen-siliconflow-1", ["硅基流动主连接", "硅基流动 - 文本对话 - 通用主用池"]],
  ["service-review-endpoint-qwen-siliconflow-2", ["硅基流动备用连接 2", "硅基流动 - 文本对话 - 通用备用池 1"]],
  ["service-review-endpoint-qwen-siliconflow-3", ["硅基流动备用连接 3", "硅基流动 - 文本对话 - 通用备用池 2"]],
  ["service-review-endpoint-qwen-aggregate-1", ["云端聚合主连接", "云端聚合 - 文本对话 - 通用池"]],
  ["service-review-endpoint-image-aliyun-1", ["阿里云百炼主连接", "阿里云百炼 - 图像生成"]],
  ["service-review-endpoint-image-siliconflow-1", ["硅基流动主连接", "硅基流动 - 图像生成"]],
  ["service-review-endpoint-video-aliyun-1", ["阿里云百炼主连接", "阿里云百炼 - 视频生成 - 主用"]],
  ["service-review-endpoint-video-baidu-1", ["百度智能云千帆主连接", "百度智能云千帆 - 视频生成"]],
  ["service-review-endpoint-video-stepfun-1", ["阶跃星辰主连接", "阶跃星辰 - 视频生成"]],
  ["service-review-endpoint-video-tencent-1", ["腾讯云主连接", "腾讯云 - 视频生成"]],
  ["service-review-endpoint-video-iflytek-1", ["讯飞星火主连接", "讯飞星火 - 视频生成"]],
  ["service-review-endpoint-video-aliyun-2", ["阿里云百炼备用连接 2", "阿里云百炼 - 视频生成 - 备用"]],
  ["service-review-endpoint-audio-aliyun-1", ["阿里云百炼主连接", "阿里云百炼 - 语音合成"]],
  ["service-review-endpoint-audio-iflytek-1", ["讯飞星火主连接", "讯飞星火 - 语音合成"]],
  ["supplier-review-CH-101", ["官方连接", "DeepSeek - 文本对话 - 直连"]],
  ["supplier-review-CH-201", ["北京连接", "火山方舟 - 文本对话 - 北京"]],
  ["supplier-review-CH-202", ["上海连接", "火山方舟 - 文本对话 - 上海"]],
  ["supplier-review-CH-203", ["海外连接", "火山方舟 - 文本对话 - 海外"]],
  ["supplier-review-CH-301", ["默认连接", "月之暗面 Kimi - 文本对话"]],
  ["showcase-channel-moma-self", ["自营连接", "移动云 MoMA - 文本对话 - 自营"]],
  ["showcase-channel-moma-resale", ["转售连接", "移动云 MoMA - 文本对话 - 转售"]],
  ["showcase-channel-zhipu-official", ["原厂连接", "智谱 - 文本对话 - 原厂直连"]],
  ["showcase-channel-deepseek-official", ["原厂连接", "DeepSeek - 文本对话 - 标准接入"]],
  ["preset-connection-mobile-direct", ["自营", "移动云 - 文本对话 - 自营"]],
  ["preset-connection-mobile-resale", ["原厂转售", "移动云 - 文本对话 - 转售"]],
  ["preset-connection-aliyun-direct", ["自营", "阿里云 - 文本对话 - 直连"]],
  ["preset-connection-aliyun-resale", ["原厂转售", "阿里云 - 视频生成 - 转售"]],
  ["preset-connection-deepseek-direct", ["自营", "深度求索 - 文本对话 - 直连"]],
  ["preset-connection-zhipu-direct", ["自营", "智谱 - 文本对话 - 直连"]],
]);

export function connectionDisplayName(endpoint) {
  const current = endpoint.name || endpoint.id;
  if (endpoint.inferenceSource?.deploymentId === demoConnectionDeploymentId && current === 'BGE-M3 内置推理') {
    return inferenceConnectionExample.name;
  }
  const original = oldFixtureNames.get(endpoint.id);
  return original?.[0] === current ? original[1] : current;
}
