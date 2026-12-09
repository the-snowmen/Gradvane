/** Text in which a part between ** marks is bold. */
export function Rich({ text }: { text: string }) {
  return text.split('**').map((part, i) => (i % 2 === 1 ? <b key={i}>{part}</b> : part))
}
