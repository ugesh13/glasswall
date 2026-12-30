import { FALLBACK_TEXT } from "@/lib/directory/offices";
import { formatDate } from "@/lib/format";
import { toMs } from "@/lib/clock";
import type { CaseDetail } from "@/lib/services/reads";

/** 18002666868 reads as 1800 266 6868. */
const spaced = (phone: string): string => phone.replace(/^(1800)(\d{3})(\d+)$/, "$1 $2 $3");
const Call = ({ phone }: { phone: string }) => <a href={`tel:${phone}`} className="link num whitespace-nowrap">{spaced(phone)}</a>;

/** Who answers for this case in the real city. The contacts are real and public; the case is not. */
export function OfficeSection({ c }: { c: CaseDetail }) {
  const o = c.office;
  return (
    <section aria-labelledby="office" className="grid gap-3">
      <h2 id="office" className="text-lg">Responsible office</h2>
      <div className="grid gap-1">
        <p className="font-medium">{o.name}</p>
        {o.phone && <p>Public number: <Call phone={o.phone} /></p>}
        {o.fallback && <p>{FALLBACK_TEXT[o.fallback]}{o.helpline && <> {o.helpline.name}: <Call phone={o.helpline.phone} /></>}</p>}
        {o.note && <p className="text-muted">{o.note}</p>}
        <p className="text-muted">Ward: {c.ward ?? "not known"}{c.locality && !c.ward ? <>. The citizen wrote: “{c.locality}”</> : null}</p>
      </div>
      <p className="prose-width text-sm text-muted">{o.sourceUrl && o.checkedOn && <>From the <a href={o.sourceUrl} className="link">official page</a>, checked on {formatDate(toMs(`${o.checkedOn}T00:00:00Z`))}. </>}The office is real, this demo case is not. Please do not call about it.</p>
    </section>
  );
}
