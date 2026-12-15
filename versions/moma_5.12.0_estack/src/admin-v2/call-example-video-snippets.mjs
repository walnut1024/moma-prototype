const prompt = 'A paper boat floats down a quiet stream.';
const modelParameter = '{{MODEL_ID}}';
const setApiKey = "Set the service API key locally with export MOMA_API_KEY='YOUR_API_KEY'";
// The proxy returns a Base64 video ID, including any trailing padding.
const taskIdPattern = '[A-Za-z0-9_+=-]+';
const fileIdPattern = '[0-9]+';

const openAiVideo = {
  javaClass: 'OpenAiVideo',
  baseUrl: 'https://api.example.com/v1',
  createPath: '/videos',
  taskPath: '/videos/',
  fields: { prompt },
  results: ['Use the returned id as TASK_ID to check the status of the video.'],
};

const arkVideo = {
  javaClass: 'ArkVideo',
  baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
  createPath: '/contents/generations/tasks',
  taskPath: '/contents/generations/tasks/',
  fields: { content: [{ type: 'text', text: prompt }] },
  results: ['The create response returns id.', 'When status is succeeded, read content.video_url.'],
};

const dashScopeVideo = {
  javaClass: 'DashScopeVideo',
  baseUrl: 'https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com/api/v1',
  createPath: '/services/aigc/video-generation/video-synthesis',
  taskPath: '/tasks/',
  createHeader: ['X-DashScope-Async', 'enable'],
  fields: { input: { prompt } },
  results: [
    'The create response returns output.task_id.',
    'When output.task_status is SUCCEEDED, read output.video_url.',
    'Use a text-to-video model and the Base URL for your DashScope workspace and region.',
  ],
};

const miniMaxVideo = {
  javaClass: 'MiniMaxVideo',
  baseUrl: 'https://api.minimax.io/v1',
  createPath: '/video_generation',
  taskPath: '/query/video_generation?task_id=',
  filePath: '/files/retrieve?file_id=',
  fields: { prompt },
  results: [
    'Use a V1 model, for example MiniMax-Hailuo-2.3. The create response returns task_id.',
    'When status is Success, use file_id to retrieve file.download_url.',
    'Check base_resp.status_code in the JSON response (0 means success).',
  ],
};

function usageComments(format, command, comment) {
  const lines = [
    'Set {{BASE_URL}} to the service address including its version prefix.',
    'Example Base URL is ' + format.baseUrl,
    setApiKey,
    'Submit with ' + command,
    'Query with ' + command + ' TASK_ID',
    ...(format.filePath ? ['Get the download URL with ' + command + ' file FILE_ID'] : []),
    ...format.results,
  ];
  return lines.map(line => comment + ' ' + line).join('\n');
}

function requestBody(format, options = {}) {
  const json = JSON.stringify({ model: modelParameter, ...format.fields }, null, options.indent);
  // The renderer supplies both JSON quotes in raw cURL and Java request bodies.
  return options.rawModel ? json.replace(JSON.stringify(modelParameter), modelParameter) : json;
}

function shellSnippet(format) {
  const fileBranch = format.filePath ? `  2)
    if [ "$1" != file ]; then
      printf '%s\\n' 'Pass a task ID, or file FILE_ID.' >&2
      exit 1
    fi
    case "$2" in
      ''|*[!0-9]*) printf '%s\\n' 'Invalid file ID.' >&2; exit 1 ;;
    esac
    url="$base_url${format.filePath}$2"
    ;;
` : '';
  const creationHeaders = format.createHeader ? `      --header '${format.createHeader.join(': ')}' \\\n` : '';
  return `#!/bin/sh

${usageComments(format, 'sh video.sh', '#')}
if [ -z "$MOMA_API_KEY" ]; then
  printf '%s\\n' 'Set MOMA_API_KEY before running.' >&2
  exit 1
fi

base_url='{{BASE_URL}}'
case "$#" in
  0)
    exec curl --silent --show-error --fail-with-body --globoff --max-time 60 \\
      --request POST "$base_url${format.createPath}" \\
      --header "Authorization: Bearer $MOMA_API_KEY" \\
      --header 'Content-Type: application/json' \\
${creationHeaders}      --data-binary '${requestBody(format, { rawModel: true })}'
    ;;
  1)
    case "$1" in
      ''|*[!A-Za-z0-9_+=-]*) printf '%s\\n' 'Invalid task ID.' >&2; exit 1 ;;
    esac
    url="$base_url${format.taskPath}$1"
    ;;
${fileBranch}  *) printf '%s\\n' 'Invalid arguments.' >&2; exit 1 ;;
esac

exec curl --silent --show-error --fail-with-body --globoff --max-time 60 \\
  --request GET "$url" --header "Authorization: Bearer $MOMA_API_KEY"`;
}

function pythonSnippet(format) {
  const fileBranch = format.filePath ? `elif len(args) == 2 and args[0] == "file" and re.fullmatch("${fileIdPattern}", args[1]):
    request = Request(base_url + "${format.filePath}" + args[1], method="GET")
` : '';
  const creationHeader = format.createHeader ? `, "${format.createHeader[0]}": "${format.createHeader[1]}"` : '';
  return `import json
import os
import re
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

${usageComments(format, 'python3 video.py', '#')}
api_key = os.environ.get("MOMA_API_KEY")
if not api_key:
    raise SystemExit("Set MOMA_API_KEY before running.")

base_url = "{{BASE_URL}}"
args = sys.argv[1:]
if not args:
    payload = ${requestBody(format, { indent: 4 }).replaceAll('\n', '\n    ')}
    request = Request(
        base_url + "${format.createPath}",
        method="POST",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"${creationHeader}},
    )
elif len(args) == 1 and re.fullmatch("${taskIdPattern}", args[0]):
    request = Request(base_url + "${format.taskPath}" + args[0], method="GET")
${fileBranch}else:
    raise SystemExit("Invalid task or file arguments.")

request.add_unredirected_header("Authorization", "Bearer " + api_key)
try:
    with urlopen(request, timeout=60) as response:
        print(response.read().decode("utf-8"))
except HTTPError as error:
    detail = error.read().decode("utf-8", errors="replace")
    raise SystemExit(f"HTTP {error.code}: {detail}")
except (URLError, TimeoutError) as error:
    raise SystemExit(f"Request failed: {error}")`;
}

function goSnippet(format) {
  const fileBranch = format.filePath ? `    case len(args) == 2 && args[0] == "file" &&
        regexp.MustCompile("^${fileIdPattern}$").MatchString(args[1]):
        endpoint = baseURL + "${format.filePath}" + args[1]
` : '';
  const creationHeader = format.createHeader ? `\n        request.Header.Set("${format.createHeader[0]}", "${format.createHeader[1]}")` : '';
  const rawLiteral = String.fromCharCode(96);
  return `package main

import (
    "fmt"
    "io"
    "net/http"
    "os"
    "regexp"
    "strings"
    "time"
)

${usageComments(format, 'go run video.go', '//')}
func run() error {
    apiKey := os.Getenv("MOMA_API_KEY")
    if apiKey == "" {
        return fmt.Errorf("set MOMA_API_KEY before running")
    }

    baseURL := "{{BASE_URL}}"
    args := os.Args[1:]
    method := http.MethodGet
    var endpoint string
    var body io.Reader
    switch {
    case len(args) == 0:
        method = http.MethodPost
        endpoint = baseURL + "${format.createPath}"
        body = strings.NewReader(${rawLiteral}${requestBody(format, { indent: 4 })}${rawLiteral})
    case len(args) == 1 && regexp.MustCompile("^${taskIdPattern}$").MatchString(args[0]):
        endpoint = baseURL + "${format.taskPath}" + args[0]
${fileBranch}    default:
        return fmt.Errorf("invalid task or file arguments")
    }

    request, err := http.NewRequest(method, endpoint, body)
    if err != nil {
        return err
    }
    request.Header.Set("Authorization", "Bearer " + apiKey)
    if method == http.MethodPost {
        request.Header.Set("Content-Type", "application/json")${creationHeader}
    }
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
    result, err := io.ReadAll(response.Body)
    if err != nil {
        return err
    }
    if response.StatusCode < 200 || response.StatusCode >= 300 {
        return fmt.Errorf("HTTP %d: %s", response.StatusCode, result)
    }
    fmt.Println(string(result))
    return nil
}

func main() {
    if err := run(); err != nil {
        fmt.Fprintln(os.Stderr, err)
        os.Exit(1)
    }
}`;
}

function javaSnippet(format) {
  const fileBranch = format.filePath ? `        } else if (args.length == 2 && args[0].equals("file") && args[1].matches("${fileIdPattern}")) {
            request.uri(URI.create(baseUrl + "${format.filePath}" + args[1])).GET();
` : '';
  const creationHeader = format.createHeader ? `\n                .header("${format.createHeader[0]}", "${format.createHeader[1]}")` : '';
  const jsonBody = requestBody(format, { indent: 4, rawModel: true })
    .split('\n').map(line => '                ' + line).join('\n');
  return `import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

${usageComments(format, 'java ' + format.javaClass + '.java', '//')}
public class ${format.javaClass} {
    public static void main(String[] args) throws Exception {
        String apiKey = System.getenv("MOMA_API_KEY");
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalArgumentException("Set MOMA_API_KEY before running.");
        }

        String baseUrl = "{{BASE_URL}}";
        HttpRequest.Builder request = HttpRequest.newBuilder()
            .timeout(Duration.ofSeconds(60))
            .header("Authorization", "Bearer " + apiKey);

        if (args.length == 0) {
            String payload = """
${jsonBody}
                """;
            request.uri(URI.create(baseUrl + "${format.createPath}"))
                .header("Content-Type", "application/json")${creationHeader}
                .POST(HttpRequest.BodyPublishers.ofString(payload));
        } else if (args.length == 1 && args[0].matches("${taskIdPattern}")) {
            request.uri(URI.create(baseUrl + "${format.taskPath}" + args[0])).GET();
${fileBranch}        } else {
            throw new IllegalArgumentException("Invalid task or file arguments.");
        }

        HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .version(HttpClient.Version.HTTP_1_1)
            .build();
        HttpResponse<String> response = client.send(request.build(), HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            System.err.printf("HTTP %d: %s%n", response.statusCode(), response.body());
            System.exit(1);
        }
        System.out.println(response.body());
    }
}`;
}

function nodeSnippet(format) {
  const fileBranch = format.filePath ? [
    '  } else if (args.length === 2 && args[0] === "file" && /^' + fileIdPattern + '$/.test(args[1])) {',
    '    path = "' + format.filePath + '" + args[1];',
    '',
  ].join('\n') : '';
  const creationHeader = format.createHeader
    ? '\n    headers["' + format.createHeader[0] + '"] = "' + format.createHeader[1] + '";'
    : '';
  const applicationStatus = format === miniMaxVideo ? [
    '  const status = JSON.parse(result)?.base_resp;',
    '  if (status?.status_code !== undefined && status.status_code !== 0) {',
    '    throw new Error("MiniMax API " + status.status_code + ": " + status.status_msg);',
    '  }',
    '',
  ].join('\n') : '';
  return `// Save as video.mjs and run with Node.js 22 or later.
${usageComments(format, 'node video.mjs', '//')}
async function main() {
  const apiKey = process.env.MOMA_API_KEY?.trim();
  if (!apiKey || apiKey === "YOUR_API_KEY") {
    throw new Error("Set MOMA_API_KEY before running.");
  }

  const baseUrl = "{{BASE_URL}}";
  const args = process.argv.slice(2);
  const headers = { Authorization: "Bearer " + apiKey };
  let method = "GET";
  let path;
  let body;

  if (args.length === 0) {
    method = "POST";
    path = "${format.createPath}";
    headers["Content-Type"] = "application/json";${creationHeader}
    body = JSON.stringify(${requestBody(format, { indent: 2 }).replaceAll('\n', '\n    ')});
  } else if (args.length === 1 && /^${taskIdPattern}$/.test(args[0])) {
    path = "${format.taskPath}" + args[0];
${fileBranch}  } else {
    throw new Error("Invalid task or file arguments.");
  }

  const response = await fetch(baseUrl + path, {
    method,
    headers,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(60_000),
  });
  const result = await response.text();
  if (!response.ok) {
    throw new Error("HTTP " + response.status + ": " + result);
  }
${applicationStatus}  console.log(result);
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}`;
}

function videoSnippets(format) {
  return [
    { language: 'cURL', code: shellSnippet(format) },
    { language: 'Python', code: pythonSnippet(format) },
    { language: 'Golang', code: goSnippet(format) },
    { language: 'Java', code: javaSnippet(format) },
    { language: 'Node.js', code: nodeSnippet(format) },
  ];
}

export function openAiVideoSnippets() {
  return videoSnippets(openAiVideo);
}

export function arkVideoSnippets() {
  return videoSnippets(arkVideo);
}

export function dashScopeVideoSnippets() {
  return videoSnippets(dashScopeVideo);
}

export function miniMaxVideoSnippets() {
  return videoSnippets(miniMaxVideo);
}
