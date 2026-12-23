import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react'
import styles from './Button.module.css'

type Look = 'solid' | 'outline' | 'quiet' | 'danger'
const classes = (look: Look, extra = '') => `${styles.button} ${styles[look]} ${extra}`.trim()

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look }

export function Button({ look = 'outline', className, ...rest }: ButtonProps) {
  return <button type="button" className={classes(look, className)} {...rest} />
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { look?: Look }

export function LinkButton({ look = 'outline', className, children, ...rest }: LinkProps) {
  return (
    <a className={classes(look, className)} {...rest}>
      {children}
    </a>
  )
}
