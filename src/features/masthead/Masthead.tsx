import styles from './Masthead.module.css'

export function Masthead() {
  return (
    <header className={`dark no-print ${styles.masthead}`}>
      <div className={`wrap ${styles.bar}`}>
        <a className={styles.brand} href="#lab">
          5K Rubric Lab
        </a>
        <nav aria-label="Page sections">
          <a href="#compare">
            <span>
              Compare<span className={styles.more}> rubrics</span>
            </span>
          </a>
          <a href="#review">
            <span>
              Review<span className={styles.more}> a plan</span>
            </span>
          </a>
        </nav>
      </div>
    </header>
  )
}
