import { useText } from '../../i18n/language.tsx'
import styles from './Words.module.css'

/** The few words on this page that not everyone knows. */
export function Words() {
  const { words } = useText()
  return (
    <dl className={styles.words}>
      {words.map(([word, meaning]) => (
        <div key={word}>
          <dt>{word}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  )
}
