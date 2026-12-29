/**
 * Thin browser clients for the AI providers the coach can use.
 * Every call goes straight from the browser to the provider with the key the
 * person saved — nothing passes through a server of ours.
 */

export const PROVIDERS = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    short: 'Gemini',
    defaultModel: 'gemini-2.5-flash',
    keyHint: 'AIza…',
    docs: 'https://aistudio.google.com/apikey',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    short: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    keyHint: 'sk-…',
    docs: 'https://platform.openai.com/api-keys',
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic Claude',
    short: 'Claude',
    defaultModel: 'claude-haiku-5-5',
    keyHint: 'sk-ant-…',
    docs: 'https://console.anthropic.com/settings/keys',
  },
}

export const PROVIDER_LIST = Object.values(PROVIDERS)

/** Error that carries whether trying a different key could help. */
export class AiError extends Error {
  constructor(message, { status = 0, retryable = false, invalidKey = false } = {}) {
    super(message)
    this.name = 'AiError'
    this.status = status
    this.retryable = retryable // quota / overload / network → try the next key
    this.invalidKey = invalidKey // 401 / 403 → this key is bad
  }
}

const errorFrom = async (res) => {
  let detail = ''
  try {
    const body = await res.json()
    detail = body?.error?.message || body?.message || ''
  } catch {
    /* body was not JSON */
  }
  const status = res.status
  const invalidKey = status === 401 || status === 403 || (status === 400 && /api key/i.test(detail))
  const retryable = status === 429 || status >= 500
  const base = invalidKey
    ? 'The provider rejected this key.'
    : status === 429
      ? 'Rate limit or quota reached for this key.'
      : `Request failed (${status}).`
  return new AiError(detail ? `${base} ${detail}` : base, { status, retryable, invalidKey })
}

const post = async (url, headers, body) => {
  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
  } catch {
    throw new AiError('Network error — check your connection.', { retryable: true })
  }
  if (!res.ok) throw await errorFrom(res)
  return res.json()
}

/* ── One request to one key → plain text ── */
async function callGemini({ apiKey, model }, { system, prompt, json }) {
  const data = await post(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { 'x-goog-api-key': apiKey }, // header, never the URL
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        ...(json ? { responseMimeType: 'application/json' } : {}),
      },
    }
  )
  const parts = data?.candidates?.[0]?.content?.parts || []
  const text = parts.map((p) => p.text || '').join('')
  if (!text) throw new AiError('The model returned an empty answer.')
  return text
}

async function callOpenAI({ apiKey, model }, { system, prompt, json }) {
  const data = await post(
    'https://api.openai.com/v1/chat/completions',
    { Authorization: `Bearer ${apiKey}` },
    {
      model,
      temperature: 0.4,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }
  )
  const text = data?.choices?.[0]?.message?.content
  if (!text) throw new AiError('The model returned an empty answer.')
  return text
}

async function callAnthropic({ apiKey, model }, { system, prompt }) {
  const data = await post(
    'https://api.anthropic.com/v1/messages',
    {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true', // required for browser calls
    },
    {
      model,
      max_tokens: 2000,
      system,
      messages: [{ role: 'user', content: prompt }],
    }
  )
  const text = (data?.content || []).map((b) => b.text || '').join('')
  if (!text) throw new AiError('The model returned an empty answer.')
  return text
}

const CALLERS = { gemini: callGemini, openai: callOpenAI, anthropic: callAnthropic }

export const callProvider = (key, request) => {
  const caller = CALLERS[key.provider]
  if (!caller) throw new AiError(`Unknown provider "${key.provider}".`)
  return caller(
    { apiKey: key.apiKey, model: key.model || PROVIDERS[key.provider].defaultModel },
    request
  )
}

/**
 * Tries each key in order (the list order is the priority). A quota/overload/
 * network problem moves on to the next key; a rejected key is reported and also
 * skipped. `onKeyResult(id, { ok, error })` lets the UI show each key's status.
 */
export async function runWithKeys(keys, request, onKeyResult = () => {}) {
  if (!keys.length) throw new AiError('Add and enable an API key first.')
  const failures = []
  for (const key of keys) {
    try {
      const text = await callProvider(key, request)
      onKeyResult(key.id, { ok: true })
      return { text, key }
    } catch (err) {
      const error = err instanceof AiError ? err : new AiError(err?.message || 'Unknown error')
      onKeyResult(key.id, { ok: false, error: error.message, invalid: error.invalidKey })
      failures.push(`${key.label || PROVIDERS[key.provider].short}: ${error.message}`)
      // A model/request problem (400/404) won't be fixed by another key of the same kind,
      // but a different provider might work — so we keep going through the list.
    }
  }
  throw new AiError(`Every saved key failed. ${failures.join(' · ')}`)
}
