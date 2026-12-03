export const getCurlCode = (t) => `# streaming: ${t('smartRoute.apiCallDrawer.streamingExample')}
# ${t('smartRoute.apiCallDrawer.replaceApiEndpoint')}
curl --location '<API_ENDPOINT>' \\
# ${t('smartRoute.apiCallDrawer.replaceApiKey')}
--header 'Authorization: Bearer <API_KEY>' \\
--header 'Content-Type: application/json' \\
--data '{
    "model": "<MODEL_NAME>",
    "messages": [
        {
            "role": "user",
            "content": "${t('smartRoute.apiCallDrawer.exampleContent')}"
        }
    ],
    "max_tokens": 4096,
    "stream": true,
    "temperature": 0.7,
    "top_p": 0.9
}'

# non-streaming: ${t('smartRoute.apiCallDrawer.nonStreamingExample')}
# ${t('smartRoute.apiCallDrawer.replaceApiEndpoint')}
curl --location '<API_ENDPOINT>' \\
# ${t('smartRoute.apiCallDrawer.replaceApiKey')}
--header 'Authorization: Bearer <API_KEY>' \\
--header 'Content-Type: application/json' \\
--data '{
    "model": "<MODEL_NAME>",
    "messages": [
        {
            "role": "user",
            "content": "${t('smartRoute.apiCallDrawer.exampleContent')}"
        }
    ],
    "max_tokens": 4096,
    "stream": false,
    "temperature": 0.7,
    "top_p": 0.9
}'
`

export const getRuleMatchCurlCode = (t) => `# streaming: ${t('smartRoute.apiCallDrawer.streamingExample')}
# ${t('smartRoute.apiCallDrawer.replaceApiEndpoint')}
curl --location '<API_ENDPOINT>' \\
# ${t('smartRoute.apiCallDrawer.replaceApiKey')}
--header 'Authorization: Bearer <API_KEY>' \\
--header 'Content-Type: application/json' \\
--data '{
    "model": "<MODEL_NAME>",
    "messages": [
        {
            "role": "user",
            "content": "${t('smartRoute.apiCallDrawer.exampleContent')}"
        }
    ],
    "stream": true
}'

# non-streaming: ${t('smartRoute.apiCallDrawer.nonStreamingExample')}
# ${t('smartRoute.apiCallDrawer.replaceApiEndpoint')}
curl --location '<API_ENDPOINT>' \\
# ${t('smartRoute.apiCallDrawer.replaceApiKey')}
--header 'Authorization: Bearer <API_KEY>' \\
--header 'Content-Type: application/json' \\
--data '{
    "model": "<MODEL_NAME>",
    "messages": [
        {
            "role": "user",
            "content": "${t('smartRoute.apiCallDrawer.exampleContent')}"
        }
    ],
    "stream": false
}'
`
