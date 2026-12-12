import {modelProfileDraft} from './model-profile.js';

export const modelMetadataDraft = model => ({modelId:model?.modelId || '',name:model?.name || '',maker:model?.maker?.replace(/[（(]示意[）)]/g,'').trim() || '',description:model?.description || '',type:model?.type || 'text',usageUnit:model?.usageUnit || '',profile:modelProfileDraft(model),capabilities:{streaming:null,tools:null,context:null,output:null,...model?.capabilities}});
