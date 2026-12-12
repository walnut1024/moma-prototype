const images = import.meta.glob('./assets/backend-logos/*.png', { eager: true, import: 'default' })

// Source URLs identify the official artwork. Related engines may share their upstream brand.
const brands = [
  // https://raw.githubusercontent.com/vllm-project/vllm/HEAD/docs/assets/logos/vllm-logo-only-light.png
  ['vllm', 'vLLM', ['vllm', 'vllm-ascend']],
  // https://raw.githubusercontent.com/sgl-project/sglang/HEAD/assets/logo_square.svg
  ['sglang', 'SGLang', ['sglang']],
  // https://github.com/Ascend.png?size=128
  ['mindie', '昇腾 Ascend', ['mindie']],
  // https://github.com/gpustack.png?size=128
  ['voxbox', 'GPUStack', ['voxbox']],
  // https://raw.githubusercontent.com/ggml-org/llama-brand/HEAD/logo/svg/icon/icon-light.svg
  ['llamacpp', 'llama.cpp', ['llama.cpp']],
  // https://inference.readthedocs.io/en/latest/_static/xinference-favicon.png
  ['xinference', 'Xinference', ['xinference']],
  // https://huggingface.co/front/assets/huggingface_logo-noborder.svg
  ['huggingface', 'Hugging Face', ['tgi', 'text-generation-inference', 'tei']],
  // https://storage.openvinotoolkit.org/assets/branding/openvino-logo-transparent-white-outline.svg
  ['openvino', 'OpenVINO', ['openvino']],
  // https://raw.githubusercontent.com/triton-inference-server/server/HEAD/deploy/gke-marketplace-app/server-deployer/chart/triton/logo.png
  ['trtllm', 'NVIDIA', ['tensorrt-llm', 'triton']],
  // https://ollama.com/public/ollama-nav.png
  ['ollama', 'Ollama', ['ollama']],
  // https://raw.githubusercontent.com/mudler/LocalAI/HEAD/core/http/static/favicon.svg
  ['localai', 'LocalAI', ['localai']],
  // https://raw.githubusercontent.com/deepspeedai/DeepSpeed-MII/HEAD/docs/images/mii-white.svg
  ['mii', 'DeepSpeed MII', ['deepspeed-mii']],
  // https://docs.ray.io/en/latest/_static/favicon.ico
  ['ray', 'Ray', ['ray serve']],
  // https://www.mindspore.cn/favicon.ico
  ['mindspore', 'MindSpore', ['mindspore serving']],
  // https://raw.githubusercontent.com/PaddlePaddle/Serving/HEAD/doc/images/serving_logo.png
  ['paddle', 'Paddle Serving', ['paddle serving']],
  // https://github.com/lm-sys.png?size=128
  ['fastchat', 'LMSYS', ['fastchat']],
  // https://raw.githubusercontent.com/InternLM/lmdeploy/HEAD/docs/en/_static/image/lmdeploy-logo.svg
  ['lmdeploy', 'LMDeploy', ['lmdeploy']],
  // https://raw.githubusercontent.com/remsky/Kokoro-FastAPI/HEAD/web/favicon.svg
  ['kokoro', 'Kokoro-FastAPI', ['kokoro-fastapi']],
  // https://raw.githubusercontent.com/OHF-Voice/piper1-gpl/HEAD/etc/logo.svg
  ['piper', 'Piper', ['piper tts']],
  // https://github.com/ggml-org
  ['ggml', 'ggml', ['whisper.cpp']],
  // https://github.com/SYSTRAN.png?size=128
  ['faster-whisper', 'SYSTRAN', ['faster-whisper']],
  // https://github.com/FlagOpen
  ['flagopen', 'FlagOpen', ['flagembedding']],
  // https://www.trychroma.com/favicon.ico
  ['chroma', 'Chroma', ['chroma']],
  // https://qdrant.tech/favicon/apple-touch-icon.png
  ['qdrant', 'Qdrant', ['qdrant']],
  // https://milvus.io/favicon-32x32.png
  ['milvus', 'Milvus', ['milvus']],
  // https://huggingface.co/BAAI
  ['baai', '智源研究院 BAAI', ['bge-m3']],
  // https://docling-project.github.io/docling/assets/logo.png
  ['docling', 'Docling', ['docling']],
  // https://raw.githubusercontent.com/opendatalab/MinerU/HEAD/docs/images/MinerU-logo.png
  ['mineru', 'MinerU', ['mineru']],
  // https://raw.githubusercontent.com/datalab-to/marker/HEAD/data/images/datalab-logo.png
  ['datalab', 'Datalab', ['marker', 'surya']],
]

const logos = new Map()
for (const [file, brand, names] of brands) {
  const logo = { src: images[`./assets/backend-logos/${file}.png`], brand }
  for (const name of names) logos.set(name, logo)
}

export function backendLogo(name) {
  return logos.get(name.toLowerCase())
}
