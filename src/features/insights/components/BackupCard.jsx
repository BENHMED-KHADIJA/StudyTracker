export default function BackupCard({
  configured,
  backupMode,
  setBackupMode,
  onBackup,
  message,
}) {
  return (
    <section className="backup-card">
      <div>
        <h2>Google Drive backup</h2>
        <p>
          {configured
            ? 'Use automatic backup after every change, once a day while the app is open, or choose a manual backup.'
            : 'Add your Firebase configuration to enable secure Google sign-in and private Drive backup.'}
        </p>
      </div>
      <div className="backup-controls">
        <select
          value={backupMode}
          onChange={(event) => setBackupMode(event.target.value)}
        >
          <option value="automatic">Automatic on every change</option>
          <option value="daily">Once a day while open</option>
          <option value="manual">Manual only</option>
        </select>
        <button className="add-btn" onClick={onBackup}>
          Back up now
        </button>
      </div>
      {message && <p className="backup-message">{message}</p>}
    </section>
  )
}
