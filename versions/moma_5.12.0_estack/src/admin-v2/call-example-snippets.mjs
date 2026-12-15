import { GATEWAY_FORMATS, formatForId, versionedGatewayBase } from './api-formats.js';
import { workbenchProtocolLabel } from './workbench-protocol.js';
import { transcriptionSnippets } from './call-example-transcription-snippets.mjs';
import { anthropicMessageSnippets, gatewaySnippets, openAiChatNodeSnippet, openAiChatStreamingSnippets, openAiEmbeddingSnippets, openAiResponseSnippets } from './call-example-http-snippets.mjs';
import { arkVideoSnippets, dashScopeVideoSnippets, miniMaxVideoSnippets, openAiVideoSnippets } from './call-example-video-snippets.mjs';

export const callExampleTemplateMaxLength = 24_000;

export const chatCompletionSnippets = [
  {
    language: 'cURL',
    code: String.raw`#!/bin/sh

# Set the key in your local terminal: export MOMA_API_KEY='YOUR_API_KEY'
if [ -z "$MOMA_API_KEY" ]; then
  printf '%s\n' 'Set MOMA_API_KEY before running.' >&2
  exit 1
fi

curl --silent --show-error --fail-with-body --globoff --max-time 60 \
  --request POST '{{BASE_URL}}/chat/completions' \
  --header "Authorization: Bearer $MOMA_API_KEY" \
  --header 'Content-Type: application/json' \
  --data-binary '{"model": {{MODEL_ID}}, "messages": [{"role": "user", "content": "Hello!"}], "stream": false}'`,
  },
  {
    language: 'Python',
    code: String.raw`import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

# Set the key in your local terminal: export MOMA_API_KEY='YOUR_API_KEY'
api_key = os.environ.get("MOMA_API_KEY")
if not api_key:
    raise SystemExit("Set MOMA_API_KEY before running.")

payload = {
    "model": "{{MODEL_ID}}",
    "messages": [{"role": "user", "content": "Hello!"}],
    "stream": False,
}
request = Request(
    "{{BASE_URL}}/chat/completions",
    data=json.dumps(payload).encode("utf-8"),
    headers={"Content-Type": "application/json"},
    method="POST",
)
request.add_unredirected_header("Authorization", "Bearer " + api_key)

try:
    with urlopen(request, timeout=60) as response:
        print(response.read().decode("utf-8"))
except HTTPError as error:
    detail = error.read().decode("utf-8", errors="replace")
    raise SystemExit(f"HTTP {error.code}: {detail}")
except (URLError, TimeoutError) as error:
    raise SystemExit(f"Request failed: {error}")`,
  },
  {
    language: 'Golang',
    code: String.raw`package main

import (
    "bytes"
    "encoding/json"
    "fmt"
    "io"
    "net/http"
    "os"
    "time"
)

func run() error {
    // Set the key in your local terminal: export MOMA_API_KEY='YOUR_API_KEY'
    apiKey := os.Getenv("MOMA_API_KEY")
    if apiKey == "" {
        return fmt.Errorf("set MOMA_API_KEY before running")
    }

    payload, err := json.Marshal(map[string]any{
        "model": "{{MODEL_ID}}",
        "messages": []map[string]string{{"role": "user", "content": "Hello!"}},
        "stream": false,
    })
    if err != nil {
        return err
    }
    endpoint := "{{BASE_URL}}/chat/completions"
    request, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(payload))
    if err != nil {
        return err
    }
    request.Header.Set("Authorization", "Bearer "+apiKey)
    request.Header.Set("Content-Type", "application/json")

    client := http.Client{Timeout: 60 * time.Second}
    response, err := client.Do(request)
    if err != nil {
        return err
    }
    defer response.Body.Close()

    body, err := io.ReadAll(response.Body)
    if err != nil {
        return err
    }
    if response.StatusCode < 200 || response.StatusCode >= 300 {
        return fmt.Errorf("HTTP %d: %s", response.StatusCode, body)
    }
    fmt.Println(string(body))
    return nil
}

func main() {
    if err := run(); err != nil {
        fmt.Fprintln(os.Stderr, err)
        os.Exit(1)
    }
}`,
  },
  {
    language: 'Java',
    code: String.raw`import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

public class ChatCompletion {
    public static void main(String[] args) throws Exception {
        // Set the key in your local terminal: export MOMA_API_KEY='YOUR_API_KEY'
        String apiKey = System.getenv("MOMA_API_KEY");
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalArgumentException("Set MOMA_API_KEY before running.");
        }
        String payload = """
            {
              "model": {{MODEL_ID}},
              "messages": [{"role": "user", "content": "Hello!"}],
              "stream": false
            }
            """;
        String endpoint = "{{BASE_URL}}/chat/completions";
        HttpRequest request = HttpRequest.newBuilder(URI.create(endpoint))
            .timeout(Duration.ofSeconds(60))
            .header("Authorization", "Bearer " + apiKey)
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(payload))
            .build();

        HttpClient client = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .build();
        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            System.err.printf("HTTP %d: %s%n", response.statusCode(), response.body());
            System.exit(1);
        }
        System.out.println(response.body());
    }
}`,
  },
  openAiChatNodeSnippet(),
];

export const upstreamVideoTemplates = [
  { id: 'ark-video', protocol: 'Ark Video', mode: '视频生成', snippets: arkVideoSnippets() },
  { id: 'dashscope-video', protocol: 'DashScope Video', mode: '视频生成', snippets: dashScopeVideoSnippets() },
  { id: 'minimax-video', protocol: 'MiniMax Video', mode: '视频生成', snippets: miniMaxVideoSnippets() },
];

function gatewayExample(id, javaClass, fields) {
  const { name, group } = formatForId(id);
  return { id, protocol: name, mode: id === 'gemini' ? '普通对话' : group,
    snippets: id === 'transcription' ? transcriptionSnippets : gatewaySnippets(id, javaClass, fields) };
}

const rerankFields = {
  query: 'What is the capital of France?',
  documents: ['London is in England.', 'Paris is the capital of France.', 'Berlin is in Germany.'],
  top_n: 2,
};

export const callExampleTemplateDefinitions = [
  { id: 'anthropic-messages', protocol: 'Anthropic Messages', mode: '普通对话', snippets: anthropicMessageSnippets() },
  { id: 'anthropic-messages-stream', protocol: 'Anthropic Messages', mode: '流式对话', snippets: anthropicMessageSnippets(true) },
  { id: 'openai-chat', protocol: 'OpenAI Chat', mode: '普通对话', snippets: chatCompletionSnippets },
  { id: 'openai-chat-stream', protocol: 'OpenAI Chat', mode: '流式对话', snippets: openAiChatStreamingSnippets() },
  { id: 'openai-embeddings', protocol: 'OpenAI Embeddings', mode: '向量化', snippets: openAiEmbeddingSnippets() },
  { id: 'openai-responses', protocol: 'OpenAI Responses', mode: '普通对话', snippets: openAiResponseSnippets() },
  { id: 'openai-responses-stream', protocol: 'OpenAI Responses', mode: '流式对话', snippets: openAiResponseSnippets(true) },
  gatewayExample('gemini', 'GeminiGenerateContent', { contents: [{ role: 'user', parts: [{ text: 'Hello!' }] }] }),
  gatewayExample('cohere-rerank-v1', 'CohereRerankV1', rerankFields),
  gatewayExample('cohere-rerank-v2', 'CohereRerankV2', rerankFields),
  gatewayExample('images', 'OpenAIImages', { prompt: 'A lighthouse at sunset' }),
  gatewayExample('speech', 'OpenAISpeech', { input: 'Hello!', voice: 'alloy', response_format: 'mp3' }),
  gatewayExample('transcription'),
  { id: 'openai-video', protocol: 'OpenAI Videos', mode: '视频生成', snippets: openAiVideoSnippets() },
];

export const optionalCallExampleLanguages = ['C#（.NET）', 'PHP', 'Ruby', 'Rust', 'Swift'];
export const callExampleTemplateNameMaxLength = 80;
const templateParameters = ['{{BASE_URL}}', '{{MODEL_ID}}'];

export const normalizeCallExampleTemplateName = name => name.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();

export function validateChatCompletionTemplate(language, code, { custom = false } = {}) {
  const optional = optionalCallExampleLanguages.includes(language);
  if (!optional && !chatCompletionSnippets.some(snippet => snippet.language === language)) return 'invalid-language';
  if ((optional || custom) && code === '') return '';
  if (typeof code !== 'string' || !code.trim() || code.length > callExampleTemplateMaxLength || code.includes('\0')) {
    return 'invalid-length';
  }
  if (/\bsk-[a-z0-9_-]{20,}\b|\bBearer[ \t]+[a-z0-9._~-]{20,}\b/i.test(code)) return 'contains-key';
  const placeholders = code.match(/\{\{\s*[A-Z][A-Z0-9_]*\s*\}\}/g) || [];
  if (placeholders.some(placeholder => !templateParameters.includes(placeholder))) return 'unknown-parameter';
  if (![...templateParameters, 'YOUR_API_KEY', 'MOMA_API_KEY'].every(value => code.includes(value))) {
    return 'missing-parameters';
  }
  return '';
}

export function callExampleBaseUrl(configuredUrl) {
  if (typeof configuredUrl !== 'string') return '';
  const input = configuredUrl.trim();
  const authority = /^https?:\/\/([^/]+)/i.exec(input)?.[1];
  if (!authority || authority.includes('@') || /[\s?#\\]/.test(input)) return '';
  try {
    const url = new URL(input);
    // Percent-encode path characters that Java URI requires to be escaped.
    const path = url.pathname.replace(/%(?![\da-f]{2})|[[\]^|]/gi, encodeURIComponent).replace(/\/+$/, '');
    return url.origin + (/\/v\d+(?:beta\d*)?$/.test(path) ? path : path + '/v1');
  } catch {
    return '';
  }
}

const modelCallNamePattern = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;
const shellStringContent = value => value.replaceAll("'", "'\"'\"'");
const doubleQuotedStringContent = value => JSON.stringify(value).slice(1, -1);

export function exampleGatewayFormat(protocol) {
  const name = normalizeCallExampleTemplateName(workbenchProtocolLabel(protocol));
  return GATEWAY_FORMATS.find(format => normalizeCallExampleTemplateName(format.name) === name);
}

export function exampleGatewayBase(baseUrl, protocol) {
  const format = protocol && exampleGatewayFormat(protocol);
  return baseUrl && format ? versionedGatewayBase(baseUrl, format) : baseUrl;
}

export function renderChatCompletionSnippets(parameters, sources = chatCompletionSnippets) {
  const { baseUrl, modelId, protocol } = parameters || {};
  const url = exampleGatewayBase(callExampleBaseUrl(baseUrl), protocol);
  // Existing services can have longer call names than newly created services.
  if (!url || typeof modelId !== 'string' || modelId.trim() !== modelId || !modelCallNamePattern.test(modelId)) return [];
  const jsonModelId = JSON.stringify(modelId);
  return sources.map(({ language, code }) => {
    const values = {
      BASE_URL: language === 'cURL' ? shellStringContent(url) : doubleQuotedStringContent(url),
      MODEL_ID: language === 'cURL' ? shellStringContent(jsonModelId)
        : language === 'Java' ? jsonModelId.replaceAll('\\', '\\\\') : doubleQuotedStringContent(modelId),
    };
    return { language, code: code.replace(/\{\{(BASE_URL|MODEL_ID)\}\}/g, (placeholder, name, offset) => {
      if (name === 'MODEL_ID') {
        const before = code.slice(0, offset);
        if (before.endsWith('/models/') && code.startsWith(':generateContent', offset + placeholder.length)) return encodeURIComponent(modelId);
        if (language === 'cURL' && before.endsWith("--form-string 'model=")) return modelId;
      }
      return values[name];
    }) };
  });
}
