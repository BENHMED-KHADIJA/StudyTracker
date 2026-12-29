import { useState } from 'react'
import InsightCard from '../../insights/components/InsightCard.jsx'
import { PROVIDERS, PROVIDER_LIST, callProvider } from '../../../lib/aiProviders.js'
import { maskKey } from '../../../hooks/useApiKeys.js'

const STATUS = {
  untested: { label: 'Not tested', tone: 'idle' },
  ok: { label: 'Working', tone: 'ok' },
  invalid: { label: 'Key rejected', tone: 'bad' },
  error: { label: 'Last call failed', tone: 'warn' },
}

export default function ApiKeysCard({ apiKeys }) {
  const { keys, addKey, patchKey, removeKey, makePrimary, recordResult } = apiKeys
  const [provider, setProvider] = useState('gemini')
  const [label, setLabel] = useState('')
  const [secret, setSecret] = useState('')
  const [model, setModel] = useState('')
  const [reveal, setReveal] = useState(false)
  const [formError, setFormError] = useState('')
  const [testing, setTesting] = useState(null)

  const meta = PROVIDERS[provider]

  const handleAdd = (event) => {
    event.preventDefault()
    const result = addKey({ provider, label, apiKey: secret, model })
    if (!result.ok) return setFormError(result.error)
    setFormError('')
    setLabel('')
    setSecret('')
    setModel('')
    setReveal(false)
  }

  const handleTest = async (key) => {
    setTesting(key.id)
    try {
      await callProvider(key, { system: 'Reply with the single word: ok', prompt: 'ping', json: false })
      recordResult(key.id, { ok: true })
    } catch (err) {
      recordResult(key.id, { ok: false, error: err.message, invalid: err.invalidKey })
    } finally {
      setTesting(null)
    }
  }

  const handleRemove = (key) => {
    if (window.confirm(`Remove "${key.label || PROVIDERS[key.provider].short}" (${maskKey(key.apiKey)})?`)) {
      removeKey(key.id)
    }
  }

  return (
    <InsightCard
      title="AI provider keys"
      subtitle="Add one or more keys. They are tried in order, so a spare key covers you when one hits its quota."
      className="ins-full ai-keys-card"
    >
      {keys.length > 0 && (
        <ul className="ai-key-list">
          {keys.map((key, index) => {
            const st = STATUS[key.status] || STATUS.untested
            return (
              <li key={key.id} className={`ai-key ${key.enabled ? '' : 'is-off'}`}>
                <span className={`ai-key-dot tone-${st.tone}`} title={st.label} aria-hidden="true" />
                <div className="ai-key-main">
                  <strong>
                    {key.label || PROVIDERS[key.provider].short}
                    <span className="ai-key-badge">{PROVIDERS[key.provider].short}</span>
                    {index === 0 && key.enabled && <span className="ai-key-badge primary">Primary</span>}
                  </strong>
                  <span className="ai-key-meta">
                    <code>{maskKey(key.apiKey)}</code> · {key.model || PROVIDERS[key.provider].defaultModel} · {st.label}
                  </span>
                  {key.lastError && <span className="ai-key-error">{key.lastError}</span>}
                </div>
                <div className="ai-key-actions">
                  <button type="button" onClick={() => handleTest(key)} disabled={testing === key.id}>
                    {testing === key.id ? 'Testing…' : 'Test'}
                  </button>
                  {index > 0 && (
                    <button type="button" onClick={() => makePrimary(key.id)} title="Try this key first">
                      Make primary
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => patchKey(key.id, { enabled: !key.enabled, status: key.status === 'invalid' ? 'untested' : key.status })}
                    aria-pressed={key.enabled}
                  >
                    {key.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button type="button" className="danger" onClick={() => handleRemove(key)}>
                    Remove
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <form className="ai-key-form" onSubmit={handleAdd} autoComplete="off">
        <div className="ai-key-field">
          <label htmlFor="ai-provider">Provider</label>
          <select id="ai-provider" value={provider} onChange={(e) => setProvider(e.target.value)}>
            {PROVIDER_LIST.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>
        <div className="ai-key-field">
          <label htmlFor="ai-label">Name <span>optional</span></label>
          <input id="ai-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Personal, Backup" />
        </div>
        <div className="ai-key-field grow">
          <label htmlFor="ai-secret">API key</label>
          <div className="ai-key-secret">
            <input
              id="ai-secret"
              type={reveal ? 'text' : 'password'}
              value={secret}
              onChange={(e) => { setSecret(e.target.value); setFormError('') }}
              placeholder={meta.keyHint}
              spellCheck={false}
              autoCapitalize="off"
              data-lpignore="true"
              aria-invalid={!!formError}
            />
            <button type="button" onClick={() => setReveal((v) => !v)} aria-pressed={reveal}>
              {reveal ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>
        <div className="ai-key-field">
          <label htmlFor="ai-model">Model <span>optional</span></label>
          <input id="ai-model" value={model} onChange={(e) => setModel(e.target.value)} placeholder={meta.defaultModel} spellCheck={false} />
        </div>
        <button className="add-btn ai-key-add" type="submit">Save key</button>
      </form>

      {formError && <p className="ai-key-form-error" role="alert">{formError}</p>}

      <p className="ai-key-note">
        Keys stay on this device (browser storage) and are sent only to their own provider. They are
        not included in the Google Drive backup. Use a key restricted to what you need — you can create one
        at <a href={meta.docs} target="_blank" rel="noreferrer">{new URL(meta.docs).host}</a>.
      </p>
    </InsightCard>
  )
}
