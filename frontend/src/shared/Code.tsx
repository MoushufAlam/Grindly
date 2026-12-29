/** A snippet shown with a question. React escapes it, so it is only ever text. */
export function Code({ code }: { code: string | null }) {
  return code ? <pre className="code" tabIndex={0} aria-label="Code for this question"><code>{code}</code></pre> : null;
}
