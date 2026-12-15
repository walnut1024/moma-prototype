import { formatForId } from './api-formats.js';

const url = '{{BASE_URL}}' + formatForId('transcription').paths[0];
const setup = "Place audio.wav in this directory and run: export MOMA_API_KEY='YOUR_API_KEY'";

export const transcriptionSnippets = [
  {
    language: 'cURL',
    code: String.raw`#!/bin/sh
# ${setup}
set -eu
[ -n "$MOMA_API_KEY" ] || { echo 'Set MOMA_API_KEY before running.' >&2; exit 1; }
curl --silent --show-error --fail-with-body --globoff --max-time 60 \
  --request POST '${url}' \
  --header "Authorization: Bearer $MOMA_API_KEY" \
  --form-string 'model={{MODEL_ID}}' \
  --form 'file=@audio.wav;type=audio/wav'`,
  },
  {
    language: 'Python',
    code: String.raw`import os
from pathlib import Path
from urllib.request import Request, urlopen
from uuid import uuid4

# ${setup}
boundary = uuid4().hex
body = (
    f'--{boundary}\r\nContent-Disposition: form-data; name="model"\r\n\r\n{{MODEL_ID}}\r\n'
    f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="audio.wav"\r\n'
    'Content-Type: audio/wav\r\n\r\n'
).encode() + Path("audio.wav").read_bytes() + f'\r\n--{boundary}--\r\n'.encode()
request = Request("${url}", data=body, headers={"Content-Type": "multipart/form-data; boundary=" + boundary})
request.add_unredirected_header("Authorization", "Bearer " + os.environ["MOMA_API_KEY"])
with urlopen(request, timeout=60) as response:
    print(response.read().decode("utf-8"))`,
  },
  {
    language: 'Golang',
    code: `package main

import (
    "bytes"
    "io"
    "mime/multipart"
    "net/http"
    "os"
    "time"
)

func check(err error) {
    if err != nil {
        panic(err)
    }
}

func main() {
    // ${setup}
    key := os.Getenv("MOMA_API_KEY")
    if key == "" {
        panic("Set MOMA_API_KEY before running.")
    }
    file, err := os.Open("audio.wav")
    check(err)
    defer file.Close()
    var body bytes.Buffer
    form := multipart.NewWriter(&body)
    check(form.WriteField("model", "{{MODEL_ID}}"))
    part, err := form.CreateFormFile("file", "audio.wav")
    check(err)
    _, err = io.Copy(part, file)
    check(err)
    check(form.Close())

    request, err := http.NewRequest(http.MethodPost, "${url}", &body)
    check(err)
    request.Header.Set("Authorization", "Bearer "+key)
    request.Header.Set("Content-Type", form.FormDataContentType())
    client := http.Client{Timeout: 60 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error {
        return http.ErrUseLastResponse
    }}
    response, err := client.Do(request)
    check(err)
    defer response.Body.Close()
    if response.StatusCode < 200 || response.StatusCode >= 300 {
        panic(response.Status)
    }
    _, err = io.Copy(os.Stdout, response.Body)
    check(err)
}`,
  },
  {
    language: 'Java',
    code: String.raw`import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Duration;
import java.util.UUID;

public class OpenAITranscriptions {
    public static void main(String[] args) throws Exception {
        // ${setup}
        String key = System.getenv("MOMA_API_KEY");
        if (key == null || key.isBlank()) throw new IllegalArgumentException("Set MOMA_API_KEY before running.");
        String boundary = UUID.randomUUID().toString();
        String header = "--" + boundary + "\r\nContent-Disposition: form-data; name=\"model\"\r\n\r\n"
            + {{MODEL_ID}} + "\r\n--" + boundary
            + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"audio.wav\"\r\n"
            + "Content-Type: audio/wav\r\n\r\n";
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        body.write(header.getBytes(StandardCharsets.UTF_8));
        Files.copy(Path.of("audio.wav"), body);
        body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        HttpRequest request = HttpRequest.newBuilder(URI.create("${url}"))
            .timeout(Duration.ofSeconds(60))
            .header("Authorization", "Bearer " + key)
            .header("Content-Type", "multipart/form-data; boundary=" + boundary)
            .POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()))
            .build();
        HttpResponse<String> response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalStateException("HTTP " + response.statusCode() + ": " + response.body());
        }
        System.out.println(response.body());
    }
}`,
  },
  {
    language: 'Node.js',
    code: `// Save as example.mjs and run: node example.mjs
import { readFile } from "node:fs/promises";

// ${setup}
const key = process.env.MOMA_API_KEY;
if (!key) throw new Error("Set MOMA_API_KEY before running.");
const form = new FormData();
form.set("model", "{{MODEL_ID}}");
form.set("file", new Blob([await readFile("audio.wav")], { type: "audio/wav" }), "audio.wav");
const response = await fetch("${url}", {
  method: "POST",
  headers: { Authorization: "Bearer " + key },
  body: form,
  redirect: "error",
  signal: AbortSignal.timeout(60_000),
});
if (!response.ok) throw new Error("HTTP " + response.status + ": " + await response.text());
console.log(await response.text());`,
  },
];
