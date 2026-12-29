import { Icon } from "./icon";

export function RefSearch({ value, error }: { value?: string | undefined; error?: string | undefined }) {
  return (
    <form action="/case" className="field w-full max-w-md" role="search">
      <label htmlFor="ref">Find a case by its number</label>
      <div className="flex flex-wrap gap-2">
        <input id="ref" name="ref" className="input num min-w-56 flex-1" defaultValue={value} placeholder="GW/2026/ROA/001272" autoComplete="off" spellCheck={false} maxLength={30} required aria-invalid={error ? true : undefined} aria-describedby={error ? "ref-error" : undefined} />
        <button type="submit" className="btn"><Icon name="search" />Open</button>
      </div>
      {error && <p id="ref-error" className="field-error"><Icon name="alert" size={14} />{error}</p>}
    </form>
  );
}
