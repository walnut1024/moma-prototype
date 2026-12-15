import { formatForId } from './api-formats.js';

const modelParameter = '{{MODEL_ID}}';
const setApiKey = "Set the key in your local terminal: export MOMA_API_KEY='YOUR_API_KEY'";

const anthropicMessages = {
  path: '/messages',
  javaClass: 'AnthropicMessages',
  authHeader: 'x-api-key',
  authPrefix: '',
  headers: { 'anthropic-version': '2023-06-01' },
  fields: { max_tokens: 256, messages: [{ role: 'user', content: 'Hello!' }] },
};

const openAiChat = {
  path: '/chat/completions',
  javaClass: 'OpenAIChat',
  authHeader: 'Authorization',
  authPrefix: 'Bearer ',
  headers: {},
  fields: { messages: [{ role: 'user', content: 'Hello!' }] },
};

const openAiResponses = {
  path: '/responses',
  javaClass: 'OpenAIResponses',
  authHeader: 'Authorization',
  authPrefix: 'Bearer ',
  headers: {},
  fields: { input: 'Hello!', store: false },
};

const openAiEmbeddings = {
  path: '/embeddings',
  javaClass: 'OpenAIEmbeddings',
  authHeader: 'Authorization',
  authPrefix: 'Bearer ',
  headers: {},
  fields: { input: 'Represent this sentence as an embedding.' },
};

// cURL and Java place the model in raw JSON. The renderer supplies its JSON quotes.
function jsonRequestTemplate(payload, indent) {
  return JSON.stringify(payload, null, indent).replace(JSON.stringify(modelParameter), modelParameter);
}

function curlSnippet({ path, audio, authHeader, authPrefix }, headers, payload) {
  const command = [
    'curl --silent --show-error --fail-with-body --globoff --max-time 60' + (payload.stream ? ' --no-buffer' : ''),
    `--request POST '{{BASE_URL}}${path}'`,
    `--header "${authHeader}: ${authPrefix}$MOMA_API_KEY"`,
    ...(audio ? ["--output 'speech.mp3'"] : []),
    ...Object.entries(headers).map(([name, value]) => `--header '${name}: ${value}'`),
    `--data-binary '${jsonRequestTemplate(payload)}'`,
  ].join(' \\\n  ');

  return String.raw`#!/bin/sh

# ${setApiKey}
if [ -z "$MOMA_API_KEY" ]; then
  printf '%s\n' 'Set MOMA_API_KEY before running.' >&2
  exit 1
fi

${command}`;
}

function pythonSnippet({ path, audio, authHeader, authPrefix }, headers, payload) {
  const fields = Object.entries(payload).map(([key, value]) => {
    const literal = typeof value === 'boolean' ? (value ? 'True' : 'False') : JSON.stringify(value);
    return `    "${key}": ${literal},`;
  }).join('\n');
  const requestHeaders = Object.entries(headers).map(([name, value]) => `        "${name}": "${value}",`).join('\n');
  const apiKey = authPrefix ? `"${authPrefix}" + api_key` : 'api_key';
  const printBody = audio ? `        with open("speech.mp3", "wb") as file:
            file.write(response.read())` : payload.stream ? `        # Print each server-sent event line as it arrives.
        for line in response:
            sys.stdout.buffer.write(line)
            sys.stdout.buffer.flush()` : '        print(response.read().decode("utf-8"))';

  return `import json
import os
${payload.stream ? 'import sys\n' : ''}from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

# ${setApiKey}
api_key = os.environ.get("MOMA_API_KEY")
if not api_key:
    raise SystemExit("Set MOMA_API_KEY before running.")

payload = {
${fields}
}
request = Request(
    "{{BASE_URL}}${path}",
    data=json.dumps(payload).encode("utf-8"),
    headers={
${requestHeaders}
    },
    method="POST",
)
request.add_unredirected_header("${authHeader}", ${apiKey})

try:
    with urlopen(request, timeout=60) as response:
${printBody}
except HTTPError as error:
    detail = error.read().decode("utf-8", errors="replace")
    raise SystemExit(f"HTTP {error.code}: {detail}")
except (URLError, TimeoutError) as error:
    raise SystemExit(f"Request failed: {error}")`;
}

function goLiteral(value) {
  if (Array.isArray(value)) return `[]any{${value.map(goLiteral).join(', ')}}`;
  if (value && typeof value === 'object') {
    const fields = Object.entries(value).map(([name, field]) => `"${name}": ${goLiteral(field)}`);
    return `map[string]any{${fields.join(', ')}}`;
  }
  return JSON.stringify(value);
}

function goSnippet({ path, audio, authHeader, authPrefix }, headers, payload) {
  const fields = Object.entries(payload).map(([key, value]) => {
    return `        "${key}": ${goLiteral(value)},`;
  }).join('\n');
  const requestHeaders = Object.entries(headers).map(([name, value]) => `    request.Header.Set("${name}", "${value}")`).join('\n');
  const apiKey = authPrefix ? `"${authPrefix}" + apiKey` : 'apiKey';
  const printBody = payload.stream ? `    // Copy server-sent events to stdout as they arrive.
    _, err = io.Copy(os.Stdout, response.Body)
    return err` : `    body, err := io.ReadAll(response.Body)
    if err != nil {
        return err
    }
    ${audio ? 'return os.WriteFile("speech.mp3", body, 0600)' : 'fmt.Println(string(body))\n    return nil'}`;

  return `package main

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
    // ${setApiKey}
    apiKey := os.Getenv("MOMA_API_KEY")
    if apiKey == "" {
        return fmt.Errorf("set MOMA_API_KEY before running")
    }

    payload, err := json.Marshal(map[string]any{
${fields}
    })
    if err != nil {
        return err
    }
    endpoint := "{{BASE_URL}}${path}"
    request, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(payload))
    if err != nil {
        return err
    }
    request.Header.Set("${authHeader}", ${apiKey})
${requestHeaders}

    client := http.Client{
        Timeout: 60 * time.Second,
        CheckRedirect: func(*http.Request, []*http.Request) error {
            return http.ErrUseLastResponse
        },
    }
    response, err := client.Do(request)
    if err != nil {
        return err
    }
    defer response.Body.Close()
    if response.StatusCode < 200 || response.StatusCode >= 300 {
        detail, err := io.ReadAll(response.Body)
        if err != nil {
            return fmt.Errorf("HTTP %d: %w", response.StatusCode, err)
        }
        return fmt.Errorf("HTTP %d: %s", response.StatusCode, detail)
    }

${printBody}
}

func main() {
    if err := run(); err != nil {
        fmt.Fprintln(os.Stderr, err)
        os.Exit(1)
    }
}`;
}

function javaSnippet({ path, audio, javaClass, authHeader, authPrefix }, headers, payload) {
  const requestBody = jsonRequestTemplate(payload, 2).split('\n').map(line => '            ' + line).join('\n');
  const requestHeaders = Object.entries(headers).map(([name, value]) => `            .header("${name}", "${value}")`).join('\n');
  const apiKey = authPrefix ? `"${authPrefix}" + apiKey` : 'apiKey';
  const printBody = audio ? `        HttpResponse<byte[]> response = client.send(request, HttpResponse.BodyHandlers.ofByteArray());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalStateException("HTTP " + response.statusCode());
        }
        java.nio.file.Files.write(java.nio.file.Path.of("speech.mp3"), response.body());` : payload.stream ? String.raw`        HttpResponse<InputStream> response = client.send(request, HttpResponse.BodyHandlers.ofInputStream());
        try (InputStream body = response.body()) {
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                String detail = new String(body.readAllBytes(), StandardCharsets.UTF_8);
                System.err.printf("HTTP %d: %s%n", response.statusCode(), detail);
                System.exit(1);
            }
            // Print server-sent events as they arrive.
            body.transferTo(System.out);
        }` : String.raw`        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            System.err.printf("HTTP %d: %s%n", response.statusCode(), response.body());
            System.exit(1);
        }
        System.out.println(response.body());`;

  return `${payload.stream ? 'import java.io.InputStream;\n' : ''}import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
${payload.stream ? 'import java.nio.charset.StandardCharsets;\n' : ''}import java.time.Duration;

public class ${javaClass} {
    public static void main(String[] args) throws Exception {
        // ${setApiKey}
        String apiKey = System.getenv("MOMA_API_KEY");
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalArgumentException("Set MOMA_API_KEY before running.");
        }

        String payload = """
${requestBody}
            """;
        String endpoint = "{{BASE_URL}}${path}";
        HttpRequest request = HttpRequest.newBuilder(URI.create(endpoint))
            .timeout(Duration.ofSeconds(60))
            .header("${authHeader}", ${apiKey})
${requestHeaders}
            .POST(HttpRequest.BodyPublishers.ofString(payload))
            .build();

        HttpClient client = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .build();
${printBody}
    }
}`;
}

function nodeSnippet({ path, audio, authHeader, authPrefix }, headers, payload) {
  const apiKey = authPrefix ? `${JSON.stringify(authPrefix)} + apiKey` : 'apiKey';
  const requestHeaders = Object.entries(headers).map(([name, value]) =>
    `    ${JSON.stringify(name)}: ${JSON.stringify(value)},`).join('\n');
  const requestBody = JSON.stringify(payload, null, 2).replaceAll('\n', '\n  ');
  const streamImport = payload.stream ? 'import { pipeline } from "node:stream/promises";\n\n' : '';
  const printBody = audio ? 'await writeFile("speech.mp3", new Uint8Array(await response.arrayBuffer()));' : payload.stream
    ? '// Write server-sent events as they arrive.\nawait pipeline(response.body, process.stdout, { end: false });'
    : 'console.log(await response.text());';

  return `// Save as example.mjs and run: node example.mjs
${audio ? 'import { writeFile } from "node:fs/promises";\n' : streamImport}// ${setApiKey}
const apiKey = process.env.MOMA_API_KEY;
if (!apiKey || apiKey === "YOUR_API_KEY") {
  throw new Error("Set MOMA_API_KEY before running.");
}

const response = await fetch("{{BASE_URL}}${path}", {
  method: "POST",
  headers: {
    ${JSON.stringify(authHeader)}: ${apiKey},
${requestHeaders}
  },
  body: JSON.stringify(${requestBody}),
  redirect: "error",
  signal: AbortSignal.timeout(60_000),
});

if (!response.ok) {
  throw new Error(\`HTTP \${response.status}: \${await response.text()}\`);
}

${printBody}`;
}

function httpRequest(format, stream) {
  const payload = format.path.includes(modelParameter) ? { ...format.fields } : { model: modelParameter, ...format.fields };
  if (stream !== undefined) payload.stream = stream;
  const headers = { 'Content-Type': 'application/json', ...format.headers };
  if (stream) headers.Accept = 'text/event-stream';
  return { headers, payload };
}

function httpSnippets(format, stream) {
  const { headers, payload } = httpRequest(format, stream);
  return [
    { language: 'cURL', code: curlSnippet(format, headers, payload) },
    { language: 'Python', code: pythonSnippet(format, headers, payload) },
    { language: 'Golang', code: goSnippet(format, headers, payload) },
    { language: 'Java', code: javaSnippet(format, headers, payload) },
    { language: 'Node.js', code: nodeSnippet(format, headers, payload) },
  ];
}

export function gatewaySnippets(id, javaClass, fields) {
  const path = formatForId(id).paths[0].replace('{model}', modelParameter);
  return httpSnippets({ path, javaClass, fields, audio: id === 'speech', authHeader: 'Authorization', authPrefix: 'Bearer ' });
}

export function anthropicMessageSnippets(stream = false) {
  return httpSnippets(anthropicMessages, stream);
}

export function openAiChatStreamingSnippets() {
  return httpSnippets(openAiChat, true);
}

export function openAiChatNodeSnippet() {
  const { headers, payload } = httpRequest(openAiChat, false);
  return { language: 'Node.js', code: nodeSnippet(openAiChat, headers, payload) };
}

export function openAiResponseSnippets(stream = false) {
  return httpSnippets(openAiResponses, stream);
}

export function openAiEmbeddingSnippets() {
  return httpSnippets(openAiEmbeddings);
}
