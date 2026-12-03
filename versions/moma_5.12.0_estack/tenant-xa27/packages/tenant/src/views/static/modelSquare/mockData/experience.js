/**
 * Mock API - experience
 * 模拟 src/api/experience.js 中的接口返回
 */

/**
 * 查询是否启用 API 调用
 * GET /inference-web/enable-infer-apikey
 */
export function queryIsEnableApiCall() {
  return Promise.resolve({ result: true })
}

/**
 * 查询 Token 剩余量
 * GET /experience-center/base-model/remain
 */
export function queryTokenRemain() {
  return Promise.resolve({ result: 0 })
}

/**
 * 查询体验状态
 * GET /experience-center/exp-status
 */
export function queryExperienceStatus() {
  return Promise.resolve({
    result: {
      init: true,
      approval: true,
      message: null,
      expEnd: true,
      expireTime: '1970.01.01',
      forbiddenReason: 2,
      reminded: null,
      isCustomer: null,
      isNew: false
    }
  })
}

/**
 * 查询音频体验状态
 * GET /experience-center/audio/exp-status
 */
export function queryAudioExperienceStatus() {
  return Promise.resolve({
    result: [
      {
        init: true,
        approval: true,
        expEnd: true,
        expireTime: '1970.01.01',
        forbiddenReason: 2,
        isNew: false,
        expType: 'ASR',
        remainDuration: 0,
        remainCharacters: 0
      },
      {
        init: true,
        approval: true,
        expEnd: true,
        expireTime: '1970.01.01',
        forbiddenReason: 2,
        isNew: false,
        expType: 'TTS',
        remainDuration: 0,
        remainCharacters: 0
      }
    ]
  })
}

/**
 * 查询热门模型
 * POST /model-square/query-hot?poolId={poolId}
 */
export function queryHotModel(poolId, data) {
  return Promise.resolve({
    totalSize: 4,
    dataRows: [
      {
        modelName: 'DeepSeek-V4-Pro',
        modelDesc:
          '旗舰级 MoE 大模型，总参1.6T、激活 49B，原生支持百万级超长上下文。依托海量高质量训练数据，具备顶尖数学逻辑、复杂推理、专业代码与长文本深度解析能力，适配高阶科研、复杂办公、深度智能代理等高难度场景。',
        domainType: 'TEXT',
        subTypes: ['TEXT'],
        modelProtocol: 'OpenAI',
        apiExample:
          ' curl -X POST https://calcloud.jsdata.com/estack/moma/infer/gateway/v1/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer <API_KEY>" \\\n  -d \'{\n    "model": "TokenHub/DeepSeek-V4-Pro",\n    "messages": [\n      {\n        "role": "user",\n        "content": "你好，请介绍一下自己"\n      }\n    ],\n    "temperature": 0.7,\n    "stream": true\n  }\' ',
        apiExamplePython:
          '# <API_ENDPOINT> 替换为实际的 API 地址, 例如: http://10.46.149.104:30666/v1/chat/completions\n# <API_KEY> 替换为已创建的 API Key\n# stream: True 流式输出 / False 非流式输出\nimport requests\n\nurl = "http://10.46.149.104:30666/v1/chat/completions"\napi_key = "<API_KEY>"\n\nheaders = {\n    "Authorization": f"Bearer {api_key}",\n    "Content-Type": "application/json"\n}\n\ndata = {\n    "model": "<服务商/模型名称>",\n    "messages": [\n        {\n            "role": "user",\n            "content": "你好，请介绍一下你自己"\n        },\n        {\n            "role": "system",\n            "content": "你好，请介绍一下你自己"\n        }\n    ],\n    "max_tokens": 4096,\n    "stream": False\n}\n\nresponse = requests.post(url, headers=headers, json=data, stream=data["stream"])\n\nif response.status_code == 200:\n    if data["stream"]:\n        # 流式：逐行读取 SSE\n        for line in response.iter_lines():\n            if line:\n                print(line.decode("utf-8"))\n    else:\n        # 非流式：直接解析 JSON\n        print(response.json())\nelse:\n    print(f"请求失败，状态码: {response.status_code}")\n    print(response.text)',
        apiExampleJava:
          '// <API_ENDPOINT> 替换为实际的 API 地址, 例如: http://10.46.149.104:30666/v1/chat/completions\n// <API_KEY> 替换为已创建的 API Key\n// stream: true 流式输出 / false 非流式输出\nimport java.io.*;\nimport java.net.HttpURLConnection;\nimport java.net.URL;\nimport org.json.JSONObject;\nimport org.json.JSONArray;\n\npublic class ApiRequest {\n    public static void main(String[] args) {\n        String apiUrl = "http://10.46.149.104:30666/v1/chat/completions";\n        String apiKey = "<API_KEY>";\n\n        try {\n            URL url = new URL(apiUrl);\n            HttpURLConnection connection = (HttpURLConnection) url.openConnection();\n            connection.setRequestMethod("POST");\n            connection.setRequestProperty("Authorization", "Bearer " + apiKey);\n            connection.setRequestProperty("Content-Type", "application/json");\n            connection.setDoOutput(true);\n\n            JSONObject requestBody = new JSONObject();\n            requestBody.put("model", "qwen/deepseek-v4-pro");\n\n            JSONObject systemMessage = new JSONObject();\n            systemMessage.put("role", "system");\n            systemMessage.put("content", "");\n\n            JSONObject message = new JSONObject();\n            message.put("role", "user");\n            message.put("content", "你好，请介绍一下你自己");\n\n            JSONArray messagesArray = new JSONArray();\n            messagesArray.put(systemMessage);\n            messagesArray.put(message);\n            requestBody.put("messages", messagesArray);\n\n            requestBody.put("max_tokens", 131072);\n            requestBody.put("stream", true);\n\n            try (OutputStream os = connection.getOutputStream()) {\n                byte[] input = requestBody.toString().getBytes("utf-8");\n                os.write(input, 0, input.length);\n            }\n\n            BufferedReader reader = new BufferedReader(\n                    new InputStreamReader(connection.getInputStream(), "UTF-8"));\n\n            String line;\n            while ((line = reader.readLine()) != null) {\n                if (!line.isEmpty()) {\n                    System.out.println(line);\n                }\n            }\n\n            reader.close();\n\n        } catch (Exception e) {\n            e.printStackTrace();\n        }\n    }\n}',
        apiExampleGolang:
          '// <API_ENDPOINT> 替换为实际的 API 地址, 例如: http://10.46.149.104:30666/v1/chat/completions\n// <API_KEY> 替换为已创建的 API Key\n// stream: true 流式输出 / false 非流式输出\npackage main\n\nimport (\n "fmt"\n "strings"\n "net/http"\n "io"\n)\n\nfunc main() {\n url := "http://10.46.149.104:30666/v1/chat/completions"\n apiKey := "<API_KEY>"\n method := "POST"\n\n payload := strings.NewReader(`{\n  "model":"<服务商/模型名称>",\n  "messages": [\n   {\n    "role": "user",\n    "content": "你好，请介绍一下你自己"\n   },\n   {\n    "role": "system",\n    "content": "你好，请介绍一下你自己"\n   }\n  ],\n  "max_tokens": 131072,\n  "stream": true\n }`)\n\n client := &http.Client{}\n\n req, err := http.NewRequest(method, url, payload)\n if err != nil {\n  fmt.Println(err)\n  return\n }\n\n req.Header.Add("Authorization", "Bearer " + apiKey)\n req.Header.Add("Content-Type", "application/json")\n\n res, err := client.Do(req)\n if err != nil {\n  fmt.Println(err)\n  return\n }\n defer res.Body.Close()\n\n body, err := io.ReadAll(res.Body)\n if err != nil {\n  fmt.Println(err)\n  return\n }\n\n fmt.Println(string(body))\n}',
        apiExampleCurl:
          ' curl -X POST https://calcloud.jsdata.com/estack/moma/infer/gateway/v1/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer <API_KEY>" \\\n  -d \'{\n    "model": "TokenHub/DeepSeek-V4-Pro",\n    "messages": [\n      {\n        "role": "user",\n        "content": "你好，请介绍一下自己"\n      }\n    ],\n    "temperature": 0.7,\n    "stream": true\n  }\' ',
        modelSize: null,
        modelAccuracy: 'bf16',
        modelParams: '1.6T',
        contextSize: '1048576',
        modelPublisher: '深度求索',
        modelFamily: 'DeepSeek',
        modelDate: '2026-08-16 17:03:37',
        updatedDate: '2026-08-16 17:03:39',
        heat: 270,
        hot: true,
        subscribeRequired: true,
        inputPrice: null,
        outputPrice: null,
        outputPriceThinking: null,
        subscribed: false,
        modelLabels: ['文本', '文本生成'],
        tunePoolIds: [],
        tuneReady: false,
        tuneSupported: false,
        deployPoolIds: [],
        deployReady: false,
        deploySupported: false,
        modelIds: [],
        inferenceIds: [],
        expSupported: false,
        apiSupported: true,
        agentSupported: false,
        smartRoutingEnabled: false,
        attachmentSupported: false,
        functionCallSupported: true,
        structuredOutputSupported: false,
        webSearchSupported: true,
        thinkingModeSwitchSupported: false,
        allowDisableThinking: false,
        usageDeclaration: null,
        contextWindow: null,
        maxInputTokens: null,
        maxOutputTokens: null,
        tpmLimit: null,
        rpmLimit: null,
        inputFormats: null,
        outputFormats: null,
        vendorTypes: ['SELF']
      },
      {
        modelName: 'Kimi-K3',
        modelDesc:
          'Kimi K3 是 Kimi 迄今能力最强的旗舰模型，拥有 2.8 万亿参数，基于 KDA 混合线性注意力机制（Kimi Delta Attention）和注意力残差（Attention Residuals）技术构建，并拥有 100 万 token 上下文窗口。它是全球首个开源的 3 万亿级别模型，面向长程编程、知识工作和推理等前沿智能场景而设计。\n',
        domainType: 'MULTIMODEL',
        subTypes: ['TEXT'],
        modelProtocol: 'OpenAI',
        apiExample:
          ' curl -X POST https://calcloud.jsdata.com/estack/moma/infer/gateway/v1/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer <API_KEY>" \\\n  -d \'{\n    "model": "CMSS/Kimi-K3",\n    "messages": [\n      {\n        "role": "user",\n        "content": "你好，请介绍一下自己"\n      }\n    ],\n    "temperature": 1,\n    "stream": true\n  }\' ',
        apiExamplePython:
          '# <API_ENDPOINT> 替换为实际的 API 地址, 例如: http://10.46.149.104:30666/v1/chat/completions\n# <API_KEY> 替换为已创建的 API Key\n# stream: True 流式输出 / False 非流式输出\nimport requests\n\nurl = "http://10.46.149.104:30666/v1/chat/completions"\napi_key = "<API_KEY>"\n\nheaders = {\n    "Authorization": f"Bearer {api_key}",\n    "Content-Type": "application/json"\n}\n\ndata = {\n    "model": "<服务商/模型名称>",\n    "messages": [\n        {\n            "role": "user",\n            "content": "你好，请介绍一下你自己"\n        },\n        {\n            "role": "system",\n            "content": "你好，请介绍一下你自己"\n        }\n    ],\n    "max_tokens": 4096,\n    "stream": False\n}\n\nresponse = requests.post(url, headers=headers, json=data, stream=data["stream"])\n\nif response.status_code == 200:\n    if data["stream"]:\n        # 流式：逐行读取 SSE\n        for line in response.iter_lines():\n            if line:\n                print(line.decode("utf-8"))\n    else:\n        # 非流式：直接解析 JSON\n        print(response.json())\nelse:\n    print(f"请求失败，状态码: {response.status_code}")\n    print(response.text)\n',
        apiExampleJava:
          '// <API_ENDPOINT> 替换为实际的 API 地址, 例如: http://10.46.149.104:30666/v1/chat/completions\n// <API_KEY> 替换为已创建的 API Key\n// stream: true 流式输出 / false 非流式输出\nimport java.io.*;\nimport java.net.HttpURLConnection;\nimport java.net.URL;\nimport org.json.JSONObject;\nimport org.json.JSONArray;\n\npublic class ApiRequest {\n    public static void main(String[] args) {\n        String apiUrl = "http://10.46.149.104:30666/v1/chat/completions";\n        String apiKey = "<API_KEY>";\n\n        try {\n            URL url = new URL(apiUrl);\n            HttpURLConnection connection = (HttpURLConnection) url.openConnection();\n            connection.setRequestMethod("POST");\n            connection.setRequestProperty("Authorization", "Bearer " + apiKey);\n            connection.setRequestProperty("Content-Type", "application/json");\n            connection.setDoOutput(true);\n\n            JSONObject requestBody = new JSONObject();\n            requestBody.put("model", "kimi/kimi-k3");\n\n            JSONObject systemMessage = new JSONObject();\n            systemMessage.put("role", "system");\n            systemMessage.put("content", "");\n\n            JSONObject message = new JSONObject();\n            message.put("role", "user");\n            message.put("content", "你好，请介绍一下你自己");\n\n            JSONArray messagesArray = new JSONArray();\n            messagesArray.put(systemMessage);\n            messagesArray.put(message);\n            requestBody.put("messages", messagesArray);\n\n            requestBody.put("max_tokens", 131072);\n            requestBody.put("stream", true);\n\n            try (OutputStream os = connection.getOutputStream()) {\n                byte[] input = requestBody.toString().getBytes("utf-8");\n                os.write(input, 0, input.length);\n            }\n\n            BufferedReader reader = new BufferedReader(\n                    new InputStreamReader(connection.getInputStream(), "UTF-8"));\n\n            String line;\n            while ((line = reader.readLine()) != null) {\n                if (!line.isEmpty()) {\n                    System.out.println(line);\n                }\n            }\n\n            reader.close();\n\n        } catch (Exception e) {\n            e.printStackTrace();\n        }\n    }\n}\n',
        apiExampleGolang:
          '// <API_ENDPOINT> 替换为实际的 API 地址, 例如: http://10.46.149.104:30666/v1/chat/completions\n// <API_KEY> 替换为已创建的 API Key\n// stream: true 流式输出 / false 非流式输出\npackage main\n\nimport (\n\t"fmt"\n\t"strings"\n\t"net/http"\n\t"io"\n)\n\nfunc main() {\n\turl := "http://10.46.149.104:30666/v1/chat/completions"\n\tapiKey := "<API_KEY>"\n\tmethod := "POST"\n\n\tpayload := strings.NewReader(`{\n\t\t"model":"<服务商/模型名称>",\n\t\t"messages": [\n\t\t\t{\n\t\t\t\t"role": "user",\n\t\t\t\t"content": "你好，请介绍一下你自己"\n\t\t\t},\n\t\t\t{\n\t\t\t\t"role": "system",\n\t\t\t\t"content": "你好，请介绍一下你自己"\n\t\t\t}\n\t\t],\n\t\t"max_tokens": 131072,\n\t\t"stream": true\n\t}`)\n\n\tclient := &http.Client{}\n\n\treq, err := http.NewRequest(method, url, payload)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\n\treq.Header.Add("Authorization", "Bearer " + apiKey)\n\treq.Header.Add("Content-Type", "application/json")\n\n\tres, err := client.Do(req)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tdefer res.Body.Close()\n\n\tbody, err := io.ReadAll(res.Body)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\n\tfmt.Println(string(body))\n}\n',
        apiExampleCurl:
          ' curl -X POST https://calcloud.jsdata.com/estack/moma/infer/gateway/v1/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer <API_KEY>" \\\n  -d \'{\n    "model": "CMSS/Kimi-K3",\n    "messages": [\n      {\n        "role": "user",\n        "content": "你好，请介绍一下自己"\n      }\n    ],\n    "temperature": 1,\n    "stream": true\n  }\' ',
        modelSize: null,
        modelAccuracy: 'bf16',
        modelParams: '2.8万亿',
        contextSize: '1048576',
        modelPublisher: 'Moonshot',
        modelFamily: 'Kimi',
        modelDate: '2026-08-16 17:03:40',
        updatedDate: '2026-08-16 17:03:40',
        heat: 214,
        hot: true,
        subscribeRequired: true,
        inputPrice: null,
        outputPrice: null,
        outputPriceThinking: null,
        subscribed: false,
        modelLabels: ['文本生成', '图片理解'],
        tunePoolIds: [],
        tuneReady: false,
        tuneSupported: false,
        deployPoolIds: [],
        deployReady: false,
        deploySupported: false,
        modelIds: [],
        inferenceIds: [],
        expSupported: false,
        apiSupported: true,
        agentSupported: false,
        smartRoutingEnabled: false,
        attachmentSupported: false,
        functionCallSupported: true,
        structuredOutputSupported: false,
        webSearchSupported: false,
        thinkingModeSwitchSupported: false,
        allowDisableThinking: false,
        usageDeclaration: null,
        contextWindow: null,
        maxInputTokens: null,
        maxOutputTokens: null,
        tpmLimit: null,
        rpmLimit: null,
        inputFormats: null,
        outputFormats: null,
        vendorTypes: ['SELF']
      },
      {
        modelName: 'GLM-5.2',
        modelDesc: '智谱新一代旗舰模型，专为长程任务能力而生，支持 1M 无损上下文，一次任务即可完成“从需求到多端可部署产物”的完整开发链路。',
        domainType: 'TEXT',
        subTypes: ['TEXT'],
        modelProtocol: 'OpenAI',
        apiExample:
          ' curl -X POST https://calcloud.jsdata.com/estack/moma/infer/gateway/v1/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer <API_KEY>" \\\n  -d \'{\n    "model": "CMSS/GLM-5.2",\n    "messages": [\n      {\n        "role": "user",\n        "content": "你好，请介绍一下自己"\n      }\n    ],\n    "temperature": 1,\n    "stream": true\n  }\' ',
        apiExamplePython:
          '# <API_KEY> 替换为已创建的 API Key\n# Streaming\nimport requests\n\nurl = "http://10.46.149.104:30666/v1/chat/completions"\napi_key = "<API_KEY>"\n\nheaders = {\n    "Authorization": f"Bearer {api_key}",\n    "Content-Type": "application/json"\n}\n\ndata = {\n    "model": "<服务商/模型名称>",\n    "messages": [\n        {\n            "role": "user",\n            "content": "你好，请介绍一下你自己"\n        },\n        {\n            "role": "system",\n            "content": ""\n        }\n    ],\n    "max_tokens": 4096,\n    "stream": True,\n    "temperature": 0.7,\n    "top_p": 0.9\n}\n\nresponse = requests.post(url, headers=headers, json=data)\n\nif response.status_code == 200:\n    print("请求成功！")\n    response.encoding = "utf-8"\n    print(response.text)\nelse:\n    print(f"请求失败，状态码: {response.status_code}")\n    print(response.text)\n\n# Non-Streaming\nimport requests\n\nurl = "http://10.46.149.104:30666/v1/chat/completions"\napi_key = "<API_KEY>"\n\nheaders = {\n    "Authorization": f"Bearer {api_key}",\n    "Content-Type": "application/json"\n}\n\ndata = {\n    "model": "<服务商/模型名称>",\n    "messages": [\n        {\n            "role": "user",\n            "content": "你好，请介绍一下你自己"\n        },\n        {\n            "role": "system",\n            "content": ""\n        }\n    ],\n    "max_tokens": 4096,\n    "stream": False,\n    "temperature": 0.7,\n    "top_p": 0.9\n}\n\nresponse = requests.post(url, headers=headers, json=data)\n\nif response.status_code == 200:\n    print("请求成功！")\n    print(response.json())\nelse:\n    print(f"请求失败，状态码: {response.status_code}")\n    print(response.text)',
        apiExampleJava:
          '// <API_KEY> 替换为已创建的 API Key\n// Streaming\nimport java.io.*;\nimport java.net.HttpURLConnection;\nimport java.net.URL;\nimport org.json.JSONObject;\nimport org.json.JSONArray;\n\npublic class StreamApiRequest {\n    public static void main(String[] args) {\n        String apiUrl = "http://10.46.149.104:30666/v1/chat/completions";\n        String apiKey = "<API_KEY>";\n\n        try {\n            URL url = new URL(apiUrl);\n            HttpURLConnection connection = (HttpURLConnection) url.openConnection();\n            connection.setRequestMethod("POST");\n            connection.setRequestProperty("Authorization", "Bearer " + apiKey);\n            connection.setRequestProperty("Content-Type", "application/json");\n            connection.setDoOutput(true);\n\n            JSONObject requestBody = new JSONObject();\n            requestBody.put("model", "ZHIPU/GLM-5.2");\n\n            JSONObject systemMessage = new JSONObject();\n            systemMessage.put("role", "system");\n            systemMessage.put("content", "");\n\n            JSONObject message = new JSONObject();\n            message.put("role", "user");\n            message.put("content", "你好，请介绍一下你自己");\n\n            JSONArray messagesArray = new JSONArray();\n            messagesArray.put(systemMessage);\n            messagesArray.put(message);\n            requestBody.put("messages", messagesArray);\n\n            requestBody.put("max_tokens", 4096);\n            requestBody.put("temperature", 0.7);\n            requestBody.put("stream", true);\n            requestBody.put("top_p", 0.9);\n\n            try (OutputStream os = connection.getOutputStream()) {\n                byte[] input = requestBody.toString().getBytes("utf-8");\n                os.write(input, 0, input.length);\n            }\n\n            BufferedReader reader = new BufferedReader(\n                    new InputStreamReader(connection.getInputStream(), "UTF-8"));\n\n            String line;\n            while ((line = reader.readLine()) != null) {\n                if (!line.isEmpty()) {\n                    System.out.println(line);\n                }\n            }\n\n            reader.close();\n\n        } catch (Exception e) {\n            e.printStackTrace();\n        }\n    }\n}\n\n// Non-Streaming\nimport java.io.*;\nimport java.net.HttpURLConnection;\nimport java.net.URL;\nimport org.json.JSONObject;\nimport org.json.JSONArray;\n\npublic class NonStreamApiRequest {\n    public static void main(String[] args) {\n        String apiUrl = "http://10.46.149.104:30666/v1/chat/completions";\n        String apiKey = "<API_KEY>";\n\n        try {\n            URL url = new URL(apiUrl);\n            HttpURLConnection connection = (HttpURLConnection) url.openConnection();\n            connection.setRequestMethod("POST");\n            connection.setRequestProperty("Authorization", "Bearer " + apiKey);\n            connection.setRequestProperty("Content-Type", "application/json");\n            connection.setDoOutput(true);\n\n            JSONObject requestBody = new JSONObject();\n            requestBody.put("model", "ZHIPU/GLM-5.2");\n\n            JSONObject systemMessage = new JSONObject();\n            systemMessage.put("role", "system");\n            systemMessage.put("content", "");\n\n            JSONObject message = new JSONObject();\n            message.put("role", "user");\n            message.put("content", "你好，请介绍一下你自己");\n\n            JSONArray messagesArray = new JSONArray();\n            messagesArray.put(systemMessage);\n            messagesArray.put(message);\n            requestBody.put("messages", messagesArray);\n\n            requestBody.put("max_tokens", 4096);\n            requestBody.put("temperature", 0.7);\n            requestBody.put("stream", false);\n            requestBody.put("top_p", 0.9);\n\n            try (OutputStream os = connection.getOutputStream()) {\n                byte[] input = requestBody.toString().getBytes("utf-8");\n                os.write(input, 0, input.length);\n            }\n\n            BufferedReader reader = new BufferedReader(\n                    new InputStreamReader(connection.getInputStream(), "UTF-8"));\n\n            String line;\n            while ((line = reader.readLine()) != null) {\n                if (!line.isEmpty()) {\n                    System.out.println(line);\n                }\n            }\n\n            reader.close();\n\n        } catch (Exception e) {\n            e.printStackTrace();\n        }\n    }\n}',
        apiExampleGolang:
          '// <API_KEY> 替换为已创建的 API Key\n// Streaming\npackage main\n\nimport (\n\t"fmt"\n\t"strings"\n\t"net/http"\n\t"io"\n)\n\nfunc main() {\n\turl := "http://10.46.149.104:30666/v1/chat/completions"\n\tapiKey := "<API_KEY>"\n\tmethod := "POST"\n\n\tpayload := strings.NewReader(`{\n\t\t"model":"<服务商/模型名称>",\n\t\t"messages": [\n\t\t\t{\n\t\t\t\t"role": "user",\n\t\t\t\t"content": "你好，请介绍一下你自己"\n\t\t\t},\n\t\t\t{\n\t\t\t\t"role": "system",\n\t\t\t\t"content": ""\n\t\t\t}\n\t\t],\n\t\t"max_tokens": 4096,\n\t\t"stream": true,\n\t\t"temperature": 0.7,\n\t\t"top_p": 0.9\n\t}`)\n\n\tclient := &http.Client{}\n\n\treq, err := http.NewRequest(method, url, payload)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\n\treq.Header.Add("Authorization", "Bearer " + apiKey)\n\treq.Header.Add("Content-Type", "application/json")\n\n\tres, err := client.Do(req)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tdefer res.Body.Close()\n\n\tbody, err := io.ReadAll(res.Body)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\n\tfmt.Println(string(body))\n}\n\n// Non-Streaming\npackage main\n\nimport (\n\t"fmt"\n\t"strings"\n\t"net/http"\n\t"io"\n)\n\nfunc main() {\n\turl := "http://10.46.149.104:30666/v1/chat/completions"\n\tapiKey := "<API_KEY>"\n\tmethod := "POST"\n\n\tpayload := strings.NewReader(`{\n\t\t"model":"<服务商/模型名称>",\n\t\t"messages": [\n\t\t\t{\n\t\t\t\t"role": "user",\n\t\t\t\t"content": "你好，请介绍一下你自己"\n\t\t\t},\n\t\t\t{\n\t\t\t\t"role": "system",\n\t\t\t\t"content": ""\n\t\t\t}\n\t\t],\n\t\t"max_tokens": 4096,\n\t\t"stream": false,\n\t\t"temperature": 0.7,\n\t\t"top_p": 0.9\n\t}`)\n\n\tclient := &http.Client{}\n\n\treq, err := http.NewRequest(method, url, payload)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\n\treq.Header.Add("Authorization", "Bearer " + apiKey)\n\treq.Header.Add("Content-Type", "application/json")\n\n\tres, err := client.Do(req)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tdefer res.Body.Close()\n\n\tbody, err := io.ReadAll(res.Body)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\n\tfmt.Println(string(body))\n}',
        apiExampleCurl:
          ' curl -X POST https://calcloud.jsdata.com/estack/moma/infer/gateway/v1/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer <API_KEY>" \\\n  -d \'{\n    "model": "CMSS/GLM-5.2",\n    "messages": [\n      {\n        "role": "user",\n        "content": "你好，请介绍一下自己"\n      }\n    ],\n    "temperature": 1,\n    "stream": true\n  }\' ',
        modelSize: null,
        modelAccuracy: 'bf16',
        modelParams: '官方未公开',
        contextSize: '1048576',
        modelPublisher: '智谱AI',
        modelFamily: 'GLM',
        modelDate: '2026-08-16 17:03:36',
        updatedDate: '2026-08-16 17:03:39',
        heat: 192,
        hot: true,
        subscribeRequired: true,
        inputPrice: null,
        outputPrice: null,
        outputPriceThinking: null,
        subscribed: false,
        modelLabels: ['文本生成', '文本'],
        tunePoolIds: [],
        tuneReady: false,
        tuneSupported: false,
        deployPoolIds: [],
        deployReady: false,
        deploySupported: false,
        modelIds: ['mod-1786958000000000004'],
        inferenceIds: [
          {
            inferenceId: 'inf-1786958000000000005',
            poolId: 'CIDC-ESTACK-039',
            apiUrl: '',
            plan: '26081509360001',
            planSubscribed: false,
            creditSubscribed: false,
            subscribeRequired: null,
            subscribed: null,
            inputPrice: null,
            outputPrice: null,
            outputPriceThinking: null,
            pricingType: null,
            singlePrice: null,
            priceUnit: null
          }
        ],
        expSupported: true,
        apiSupported: true,
        agentSupported: true,
        smartRoutingEnabled: false,
        attachmentSupported: true,
        functionCallSupported: true,
        structuredOutputSupported: true,
        webSearchSupported: false,
        thinkingModeSwitchSupported: true,
        allowDisableThinking: true,
        usageDeclaration: null,
        contextWindow: null,
        maxInputTokens: null,
        maxOutputTokens: null,
        tpmLimit: null,
        rpmLimit: null,
        inputFormats: null,
        outputFormats: null,
        vendorTypes: ['SELF']
      },
      {
        modelName: 'Qwen3.7-Max',
        modelDesc:
          'qwen3.7系列中规模最大、综合能力最强的Max模型，当前开放纯文本模型能力供体验。qwen3.7是面向智能体时代的新一代旗舰模型，核心优势在于智能体能力的广度与深度：在编程、办公与生产力、长周期自主执行方面均能出色胜任各项任务。',
        domainType: 'TEXT',
        subTypes: ['TEXT'],
        modelProtocol: 'OpenAI',
        apiExample:
          ' curl -X POST https://calcloud.jsdata.com/estack/moma/infer/gateway/v1/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer <API_KEY>" \\\n  -d \'{\n    "model": "CMSS/Qwen3.7-Max",\n    "messages": [\n      {\n        "role": "user",\n        "content": "你好，请介绍一下自己"\n      }\n    ],\n    "temperature": 1,\n    "stream": true\n  }\' ',
        apiExamplePython:
          '# <API_KEY> 替换为已创建的 API Key\n# Streaming\nimport requests\n\nurl = "http://10.46.149.104:30666/v1/chat/completions"\napi_key = "<API_KEY>"\n\nheaders = {\n    "Authorization": f"Bearer {api_key}",\n    "Content-Type": "application/json"\n}\n\ndata = {\n    "model": "<服务商/模型名称>",\n    "messages": [\n        {\n            "role": "user",\n            "content": "你好，请介绍一下你自己"\n        },\n        {\n            "role": "system",\n            "content": ""\n        }\n    ],\n    "max_tokens": 4096,\n    "stream": True,\n    "temperature": 0.7,\n    "top_p": 0.9\n}\n\nresponse = requests.post(url, headers=headers, json=data)\n\nif response.status_code == 200:\n    print("请求成功！")\n    response.encoding = "utf-8"\n    print(response.text)\nelse:\n    print(f"请求失败，状态码: {response.status_code}")\n    print(response.text)\n\n# Non-Streaming\nimport requests\n\nurl = "http://10.46.149.104:30666/v1/chat/completions"\napi_key = "<API_KEY>"\n\nheaders = {\n    "Authorization": f"Bearer {api_key}",\n    "Content-Type": "application/json"\n}\n\ndata = {\n    "model": "<服务商/模型名称>",\n    "messages": [\n        {\n            "role": "user",\n            "content": "你好，请介绍一下你自己"\n        },\n        {\n            "role": "system",\n            "content": ""\n        }\n    ],\n    "max_tokens": 4096,\n    "stream": False,\n    "temperature": 0.7,\n    "top_p": 0.9\n}\n\nresponse = requests.post(url, headers=headers, json=data)\n\nif response.status_code == 200:\n    print("请求成功！")\n    print(response.json())\nelse:\n    print(f"请求失败，状态码: {response.status_code}")\n    print(response.text)',
        apiExampleJava:
          '// <API_KEY> 替换为已创建的 API Key\n// Streaming\nimport java.io.*;\nimport java.net.HttpURLConnection;\nimport java.net.URL;\nimport org.json.JSONObject;\nimport org.json.JSONArray;\n\npublic class StreamApiRequest {\n    public static void main(String[] args) {\n        String apiUrl = "http://10.46.149.104:30666/v1/chat/completions";\n        String apiKey = "<API_KEY>";\n\n        try {\n            URL url = new URL(apiUrl);\n            HttpURLConnection connection = (HttpURLConnection) url.openConnection();\n            connection.setRequestMethod("POST");\n            connection.setRequestProperty("Authorization", "Bearer " + apiKey);\n            connection.setRequestProperty("Content-Type", "application/json");\n            connection.setDoOutput(true);\n\n            JSONObject requestBody = new JSONObject();\n            requestBody.put("model", "qwen/qwen3.7-max");\n\n            JSONObject systemMessage = new JSONObject();\n            systemMessage.put("role", "system");\n            systemMessage.put("content", "");\n\n            JSONObject message = new JSONObject();\n            message.put("role", "user");\n            message.put("content", "你好，请介绍一下你自己");\n\n            JSONArray messagesArray = new JSONArray();\n            messagesArray.put(systemMessage);\n            messagesArray.put(message);\n            requestBody.put("messages", messagesArray);\n\n            requestBody.put("max_tokens", 4096);\n            requestBody.put("temperature", 0.7);\n            requestBody.put("stream", true);\n            requestBody.put("top_p", 0.9);\n\n            try (OutputStream os = connection.getOutputStream()) {\n                byte[] input = requestBody.toString().getBytes("utf-8");\n                os.write(input, 0, input.length);\n            }\n\n            BufferedReader reader = new BufferedReader(\n                    new InputStreamReader(connection.getInputStream(), "UTF-8"));\n\n            String line;\n            while ((line = reader.readLine()) != null) {\n                if (!line.isEmpty()) {\n                    System.out.println(line);\n                }\n            }\n\n            reader.close();\n\n        } catch (Exception e) {\n            e.printStackTrace();\n        }\n    }\n}\n\n// Non-Streaming\nimport java.io.*;\nimport java.net.HttpURLConnection;\nimport java.net.URL;\nimport org.json.JSONObject;\nimport org.json.JSONArray;\n\npublic class NonStreamApiRequest {\n    public static void main(String[] args) {\n        String apiUrl = "http://10.46.149.104:30666/v1/chat/completions";\n        String apiKey = "<API_KEY>";\n\n        try {\n            URL url = new URL(apiUrl);\n            HttpURLConnection connection = (HttpURLConnection) url.openConnection();\n            connection.setRequestMethod("POST");\n            connection.setRequestProperty("Authorization", "Bearer " + apiKey);\n            connection.setRequestProperty("Content-Type", "application/json");\n            connection.setDoOutput(true);\n\n            JSONObject requestBody = new JSONObject();\n            requestBody.put("model", "qwen/qwen3.7-max");\n\n            JSONObject systemMessage = new JSONObject();\n            systemMessage.put("role", "system");\n            systemMessage.put("content", "");\n\n            JSONObject message = new JSONObject();\n            message.put("role", "user");\n            message.put("content", "你好，请介绍一下你自己");\n\n            JSONArray messagesArray = new JSONArray();\n            messagesArray.put(systemMessage);\n            messagesArray.put(message);\n            requestBody.put("messages", messagesArray);\n\n            requestBody.put("max_tokens", 4096);\n            requestBody.put("temperature", 0.7);\n            requestBody.put("stream", false);\n            requestBody.put("top_p", 0.9);\n\n            try (OutputStream os = connection.getOutputStream()) {\n                byte[] input = requestBody.toString().getBytes("utf-8");\n                os.write(input, 0, input.length);\n            }\n\n            BufferedReader reader = new BufferedReader(\n                    new InputStreamReader(connection.getInputStream(), "UTF-8"));\n\n            String line;\n            while ((line = reader.readLine()) != null) {\n                if (!line.isEmpty()) {\n                    System.out.println(line);\n                }\n            }\n\n            reader.close();\n\n        } catch (Exception e) {\n            e.printStackTrace();\n        }\n    }\n}',
        apiExampleGolang:
          '// <API_KEY> 替换为已创建的 API Key\n// Streaming\npackage main\n\nimport (\n\t"fmt"\n\t"strings"\n\t"net/http"\n\t"io"\n)\n\nfunc main() {\n\turl := "http://10.46.149.104:30666/v1/chat/completions"\n\tapiKey := "<API_KEY>"\n\tmethod := "POST"\n\n\tpayload := strings.NewReader(`{\n\t\t"model":"<服务商/模型名称>",\n\t\t"messages": [\n\t\t\t{\n\t\t\t\t"role": "user",\n\t\t\t\t"content": "你好，请介绍一下你自己"\n\t\t\t},\n\t\t\t{\n\t\t\t\t"role": "system",\n\t\t\t\t"content": ""\n\t\t\t}\n\t\t],\n\t\t"max_tokens": 4096,\n\t\t"stream": true,\n\t\t"temperature": 0.7,\n\t\t"top_p": 0.9\n\t}`)\n\n\tclient := &http.Client{}\n\n\treq, err := http.NewRequest(method, url, payload)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\n\treq.Header.Add("Authorization", "Bearer " + apiKey)\n\treq.Header.Add("Content-Type", "application/json")\n\n\tres, err := client.Do(req)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tdefer res.Body.Close()\n\n\tbody, err := io.ReadAll(res.Body)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\n\tfmt.Println(string(body))\n}\n\n// Non-Streaming\npackage main\n\nimport (\n\t"fmt"\n\t"strings"\n\t"net/http"\n\t"io"\n)\n\nfunc main() {\n\turl := "http://10.46.149.104:30666/v1/chat/completions"\n\tapiKey := "<API_KEY>"\n\tmethod := "POST"\n\n\tpayload := strings.NewReader(`{\n\t\t"model":"<服务商/模型名称>",\n\t\t"messages": [\n\t\t\t{\n\t\t\t\t"role": "user",\n\t\t\t\t"content": "你好，请介绍一下你自己"\n\t\t\t},\n\t\t\t{\n\t\t\t\t"role": "system",\n\t\t\t\t"content": ""\n\t\t\t}\n\t\t],\n\t\t"max_tokens": 4096,\n\t\t"stream": false,\n\t\t"temperature": 0.7,\n\t\t"top_p": 0.9\n\t}`)\n\n\tclient := &http.Client{}\n\n\treq, err := http.NewRequest(method, url, payload)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\n\treq.Header.Add("Authorization", "Bearer " + apiKey)\n\treq.Header.Add("Content-Type", "application/json")\n\n\tres, err := client.Do(req)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tdefer res.Body.Close()\n\n\tbody, err := io.ReadAll(res.Body)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\n\tfmt.Println(string(body))\n}',
        apiExampleCurl:
          ' curl -X POST https://calcloud.jsdata.com/estack/moma/infer/gateway/v1/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer <API_KEY>" \\\n  -d \'{\n    "model": "CMSS/Qwen3.7-Max",\n    "messages": [\n      {\n        "role": "user",\n        "content": "你好，请介绍一下自己"\n      }\n    ],\n    "temperature": 1,\n    "stream": true\n  }\' ',
        modelSize: null,
        modelAccuracy: 'bf16',
        modelParams: '官方未公开',
        contextSize: '1048576',
        modelPublisher: '阿里云',
        modelFamily: 'Qwen',
        modelDate: '2026-08-16 17:03:21',
        updatedDate: '2026-08-16 17:03:39',
        heat: 176,
        hot: true,
        subscribeRequired: true,
        inputPrice: null,
        outputPrice: null,
        outputPriceThinking: null,
        subscribed: false,
        modelLabels: ['文本', '文本生成'],
        tunePoolIds: [],
        tuneReady: false,
        tuneSupported: false,
        deployPoolIds: [],
        deployReady: false,
        deploySupported: false,
        modelIds: ['mod-1786958000000000003'],
        inferenceIds: [
          {
            inferenceId: 'inf-1786958000000000004',
            poolId: 'CIDC-ESTACK-039',
            apiUrl: '',
            plan: '26081509360001',
            planSubscribed: false,
            creditSubscribed: false,
            subscribeRequired: null,
            subscribed: null,
            inputPrice: null,
            outputPrice: null,
            outputPriceThinking: null,
            pricingType: null,
            singlePrice: null,
            priceUnit: null
          }
        ],
        expSupported: true,
        apiSupported: true,
        agentSupported: false,
        smartRoutingEnabled: false,
        attachmentSupported: false,
        functionCallSupported: true,
        structuredOutputSupported: false,
        webSearchSupported: false,
        thinkingModeSwitchSupported: false,
        allowDisableThinking: false,
        usageDeclaration: null,
        contextWindow: null,
        maxInputTokens: null,
        maxOutputTokens: null,
        tpmLimit: null,
        rpmLimit: null,
        inputFormats: null,
        outputFormats: null,
        vendorTypes: ['SELF']
      }
    ]
  })
}
