/** Words fade in one by one out of a blur (React Bits "Blur Text"). Pure CSS; static when effects are off. */
export default function BlurText({ text, className = '', step = 90, as: Tag = 'span' }) {
  const words = String(text).split(' ')
  return (
    <Tag className={`fx-blur-text ${className}`} aria-label={text}>
      {words.map((word, i) => (
        <span key={`${word}-${i}`} aria-hidden="true" className="fx-blur-word" style={{ '--d': `${i * step}ms` }}>
          {word}{i < words.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </Tag>
  )
}
