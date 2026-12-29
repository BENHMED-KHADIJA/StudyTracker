import { useEffect, useState } from 'react'

const QUOTES = [
  { text: 'Small disciplines repeated with consistency lead to great achievements.', author: 'John C. Maxwell' },
  { text: 'An investment in knowledge pays the best interest.', author: 'Benjamin Franklin' },
  { text: 'Education is not the filling of a pail, but the lighting of a fire.', author: 'W.B. Yeats' },
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'It does not matter how slowly you go as long as you do not stop.', author: 'Confucius' },
  { text: 'The beautiful thing about learning is that no one can take it away from you.', author: 'B.B. King' },
  { text: 'Study while others are sleeping.', author: 'William Arthur Ward' },
  { text: 'Learning is not attained by chance — it must be sought with ardor.', author: 'Abigail Adams' },
]

/** Quiet rotating quote at the bottom of every page (was a sidebar card). */
export default function QuoteFooter() {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * QUOTES.length))

  useEffect(() => {
    const id = setInterval(() => setIndex((p) => (p + 1) % QUOTES.length), 60_000)
    return () => clearInterval(id)
  }, [])

  const quote = QUOTES[index]
  return (
    <footer className="quote-footer">
      <p>“{quote.text}”</p>
      <span>— {quote.author}</span>
    </footer>
  )
}
