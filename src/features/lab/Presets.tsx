import { PRESETS, presetById, sameExample, toExample } from '../../domain/scenario.ts'
import { useText } from '../../i18n/language.tsx'
import type { ScenarioControls } from '../../state/useScenario.ts'
import { openCloser } from '../../ui/Closer.tsx'
import styles from './Presets.module.css'

const QUICK = (['overnight', 'both', 'one-minute'] as const).map(presetById)

/** Three runs worth trying first, and the way to the rest. */
export function Presets({ scenario: { outcome, load } }: { scenario: ScenarioControls }) {
  const { lab, presets } = useText()
  return (
    <div className={styles.presets}>
      <span id="presets">{lab.try}</span>
      <ul aria-labelledby="presets">
        {QUICK.map((preset) => (
          <li key={preset.id}>
            <button
              type="button"
              aria-pressed={outcome !== null && sameExample(outcome.example, preset)}
              onClick={() => load(toExample(preset))}
            >
              {presets[preset.id]}
            </button>
          </li>
        ))}
        <li>
          <a href="#cases" onClick={() => openCloser('cases')}>
            {lab.allCases(PRESETS.length)}
          </a>
        </li>
      </ul>
    </div>
  )
}
