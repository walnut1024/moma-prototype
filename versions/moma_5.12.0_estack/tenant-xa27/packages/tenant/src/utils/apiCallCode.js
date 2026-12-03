export const curlCode = `#Stream
curl --location '<YOUR_API_URL>' \\\n--header 'Authorization: Bearer <YOUR_API_KEY>' \\\n--header 'Content-Type: application/json' \\\n--data '{
    "model": "modelname", # 替换为您所需模型的模型名称，请严格参照本文档【选择模型】章节中提供的模型列表中的 “模型名称” 字段进行选择。仅支持标准模型名称，使用非法或自定义名称将导致请求失败。
    "messages": [
        {
            "role": "user",
            "content": "你是谁"
        }
    ],
    "max_tokens": 4096,
    "stream": true,
    "temperature": 0
  }'
#Non-Stream
curl --location '<YOUR_API_URL>' \\\n--header 'Authorization: Bearer <YOUR_API_KEY>' \\\n--header 'Content-Type: application/json' \\\n--data '{
    "model": "modelname", # 替换为您所需模型的模型名称，请严格参照本文档【选择模型】章节中提供的模型列表中的 “模型名称” 字段进行选择。仅支持标准模型名称，使用非法或自定义名称将导致请求失败。
    "messages": [
        {
            "role": "user",
            "content": "你是谁"
        }
    ],
    "max_tokens": 4096,
    "stream": false,
    "temperature": 0
  }'`
export const curlAudioCode = `curl --location '<YOUR_API_URL>' \\\n--header 'Authorization: Bearer <YOUR_API_KEY>' \\\n--header 'Content-Type: multipart/form-data' \\\n-F file="@<YOUR_AUDIO_FILE_PATH>" \\\n-F model="paraformer"`
export const curlVisionCode = ``
export const pythonParamCode = `# streaming:
import requests

url = "xxxxxxxx/v1/chat/completions"
api_key = "<API_KEY>"  # 替换为你的实际 API Key

headers = {
    "Authorization": f"Bearer {api_key}",
    "Content-Type": "application/json"
}

data = {
    "model": "modelname", # 替换为您所需模型的模型名称，请严格参照本文档【选择模型】章节中提供的模型列表中的 “模型名称” 字段进行选择。仅支持标准模型名称，使用非法或自定义名称将导致请求失败。
    "messages": [
        {
            "role": "user",
            "content": "你是谁"
        },
        {
            "role": "system",
            "content": "formitem.system_prompt"
        }
    ],
    "max_tokens": formitem.max_tokens,
    "stream": True,
    "temperature": formitem.temperature,
    "top_p": formitem.top_p
}

response = requests.post(url, headers=headers, json=data)

if response.status_code == 200:
    print("请求成功！")
    response.encoding = "utf-8"
    print(response.text)
else:
    print(f"请求失败，状态码: {response.status_code}")
    print(response.text)
    
# Non-Streaming:
import requests

url = "xxxxxxxx/v1/chat/completions"
api_key = "<API_KEY>"  # 替换为你的实际 API Key

headers = {
    "Authorization": f"Bearer {api_key}",
    "Content-Type": "application/json"
}

data = {
    "model": "modelname", # 替换为您所需模型的模型名称，请严格参照本文档【选择模型】章节中提供的模型列表中的 “模型名称” 字段进行选择。仅支持标准模型名称，使用非法或自定义名称将导致请求失败。
    "messages": [
        {
            "role": "user",
            "content": "你是谁"
        },
        {
            "role": "system",
            "content": "formitem.system_prompt"
        }
    ],
    "max_tokens": formitem.max_tokens,
    "stream": False,
    "temperature": formitem.temperature,
    "top_p": formitem.top_p
}

response = requests.post(url, headers=headers, json=data)

if response.status_code == 200:
    print("请求成功！")
    print(response.json())
else:
    print(f"请求失败，状态码: {response.status_code}")
    print(response.text)`
export const javaParamCode = `// streaming:
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;
import org.json.JSONArray;  // 添加这一行

public class StreamApiRequest {
    public static void main(String[] args) {
        String apiUrl = "xxxxxxxx/v1/chat/completions";
        String apiKey = "<your API-KEY>";

        try {
            // 创建 URL 对象
            URL url = new URL(apiUrl);
            HttpURLConnection connection = (HttpURLConnection) url.openConnection();
            connection.setRequestMethod("POST");
            connection.setRequestProperty("Authorization", "Bearer " + apiKey);
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setDoOutput(true);

            // 构建请求体
            JSONObject requestBody = new JSONObject();
            requestBody.put("model", "modelname");
			
            JSONObject systemMessage = new JSONObject();
            systemMessage.put("role", "system");
            systemMessage.put("content", "formitem.system_prompt");

            JSONObject message = new JSONObject();
            message.put("role", "user");
            message.put("content", "你好");

            JSONArray messagesArray = new JSONArray();
            messagesArray.put(systemMessage); 
            messagesArray.put(message);         
            requestBody.put("messages", messagesArray);

            requestBody.put("max_tokens", formitem.max_tokens);
            requestBody.put("temperature", formitem.temperature);
            requestBody.put("stream", true);
            requestBody.put("top_p", formitem.top_p);

            // 发送请求体
            try (OutputStream os = connection.getOutputStream()) {
                byte[] input = requestBody.toString().getBytes("utf-8");
                os.write(input, 0, input.length);
            }

            // 读取响应（流式处理）
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(connection.getInputStream(), "UTF-8"));

            String line;
            while ((line = reader.readLine()) != null) {
                if (!line.isEmpty()) {
                    System.out.println(line);  // 输出每一行事件数据
                }
            }

            reader.close();

        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}

// non-streaming:
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;
import org.json.JSONArray;  // 添加这一行

public class StreamApiRequest {
    public static void main(String[] args) {
        String apiUrl = "xxxxxxxx/v1/chat/completions";
        String apiKey = "<your API-KEY>";

        try {
            // 创建 URL 对象
            URL url = new URL(apiUrl);
            HttpURLConnection connection = (HttpURLConnection) url.openConnection();
            connection.setRequestMethod("POST");
            connection.setRequestProperty("Authorization", "Bearer " + apiKey);
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setDoOutput(true);

            // 构建请求体
            JSONObject requestBody = new JSONObject();
            requestBody.put("model", "modelname");
			
            JSONObject systemMessage = new JSONObject();
            systemMessage.put("role", "system");
            systemMessage.put("content", "formitem.system_prompt");

            JSONObject message = new JSONObject();
            message.put("role", "user");
            message.put("content", "你好");

            JSONArray messagesArray = new JSONArray();
            messagesArray.put(systemMessage); 
            messagesArray.put(message);         
            requestBody.put("messages", messagesArray);

            requestBody.put("max_tokens", formitem.max_tokens);
            requestBody.put("temperature", formitem.temperature);
            requestBody.put("stream", false);
            requestBody.put("top_p", formitem.top_p);

            // 发送请求体
            try (OutputStream os = connection.getOutputStream()) {
                byte[] input = requestBody.toString().getBytes("utf-8");
                os.write(input, 0, input.length);
            }

            // 读取响应
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(connection.getInputStream(), "UTF-8"));

            String line;
            while ((line = reader.readLine()) != null) {
                if (!line.isEmpty()) {
                    System.out.println(line);  // 输出每一行事件数据
                }
            }

            reader.close();

        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
`
export const goParamCode = `// streaming:
package main

import (
	"fmt"
	"strings"
	"net/http"
	"io"
)

func main() {
	url := "xxxxxxxx/v1/chat/completions"
	// 输入你的 API Key，请将<your API-KEY>替换为你的实际 API Key
	apiKey := "<your API-KEY>"
	method := "POST"

	// 创建请求体payload，请将model-name替换为实际模型名称
	payload := strings.NewReader(\`{
		"model": "model-name",         
		"messages": [                  
			{
				"role": "user",     
				"content": "你是谁" 
			},
      {
				"role": "system",
            	"content": "formitem.system_prompt"
			}
		],
		"max_tokens": formitem.max_tokens,     
		"stream": true,    
		"temperature": formitem.temperature, 
		"top_p": formitem.top_p
	}\`)

	// 创建HTTP客户端
	client := &http.Client{}
	
	// 创建新的HTTP请求
	req, err := http.NewRequest(method, url, payload)
	if err != nil {
		fmt.Println(err)  // 如果创建请求失败，打印错误并退出
		return
	}
	
	// 添加请求头
	req.Header.Add("Authorization", "Bearer " + apiKey) 
	req.Header.Add("Content-Type", "application/json") 

	// 发送请求并获取响应
	res, err := client.Do(req)
	if err != nil {
		fmt.Println(err)  // 如果请求失败，打印错误并退出
		return
	}
	defer res.Body.Close()  // 确保响应体在函数结束时关闭

	// 读取响应体
	body, err := io.ReadAll(res.Body)
	if err != nil {
		fmt.Println(err)  // 如果读取响应体失败，打印错误并退出
		return
	}
	
	// 打印响应内容
	fmt.Println(string(body))
}

// non-streaming:
package main

import (
	"fmt"
	"strings"
	"net/http"
	"io"
)

func main() {
	url := "xxxxxxxx/v1/chat/completions"
	// 输入你的 API Key，请将<your API-KEY>替换为你的实际 API Key
	apiKey := "<your API-KEY>"
	method := "POST"

	// 创建请求体payload，请将model-name替换为实际模型名称
	payload := strings.NewReader(\`{
		"model": "model-name",         
		"messages": [                  
			{
				"role": "user",     
				"content": "你是谁" 
			},
      {
				"role": "system",
            	"content": "formitem.system_prompt"
			}
		],
		"max_tokens": formitem.max_tokens,     
		"stream": false,    
		"temperature": formitem.temperature, 
		"top_p": formitem.top_p
	}\`)

	// 创建HTTP客户端
	client := &http.Client{}
	
	// 创建新的HTTP请求
	req, err := http.NewRequest(method, url, payload)
	if err != nil {
		fmt.Println(err)  // 如果创建请求失败，打印错误并退出
		return
	}
	
	// 添加请求头
	req.Header.Add("Authorization", "Bearer " + apiKey) 
	req.Header.Add("Content-Type", "application/json") 

	// 发送请求并获取响应
	res, err := client.Do(req)
	if err != nil {
		fmt.Println(err)  // 如果请求失败，打印错误并退出
		return
	}
	defer res.Body.Close()  // 确保响应体在函数结束时关闭

	// 读取响应体
	body, err := io.ReadAll(res.Body)
	if err != nil {
		fmt.Println(err)  // 如果读取响应体失败，打印错误并退出
		return
	}
	
	// 打印响应内容
	fmt.Println(string(body))
}`
