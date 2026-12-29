/** Ready-made texts for the demo, so a judge can walk the whole flow without inventing anything.
 *  Their audits are saved in advance by scripts/audits.ts, which reads this same file. */
export interface SampleRemark { remark: string; evidenceType: "none" | "inspection_note" | "document_ref" | "photo_ref"; evidenceNote: string }
export interface SampleComplaint {
  key: string; label: string; deptCode: string; category: string; title: string; description: string; zone: string;
  weak: SampleRemark; specific: SampleRemark; second: SampleRemark;
}
export const WEAK_REMARK: SampleRemark = { remark: "Action taken. Case closed.", evidenceType: "none", evidenceNote: "" };
/** Replaced by the case number, so the same sample can be used in many cases without looking copied. */
export const REF_SLOT = "{ref}";

export const SAMPLES: readonly SampleComplaint[] = [
  {
    key: "streetlight", label: "Streetlight", deptCode: "ROA", category: "Streetlight not working", zone: "Zone C",
    title: "Streetlight on pole 4521 has been off for nine days",
    description: "The streetlight on pole 4521 in Lane 7, Canal Colony has not worked for nine days. The lane is fully dark after 7 pm and two people have already tripped near the open drain.",
    weak: WEAK_REMARK,
    specific: { remark: `${REF_SLOT}: Replaced the burnt LED driver on pole 4521, Lane 7, Canal Colony today. Covered the light sensor to test it and the lamp came on and stayed on.`, evidenceType: "photo_ref", evidenceNote: "Photo of pole 4521 with the lamp on, photo SL-4521" },
    second: { remark: `${REF_SLOT}: Second visit today. Found a loose neutral wire at the base of pole 4521, refixed and sealed it. The lamp stayed on through a 30-minute test with the sensor covered.`, evidenceType: "photo_ref", evidenceNote: "Photos of the sealed joint and the lit lamp, SL-4521-B" },
  },
  {
    key: "drain", label: "Blocked drain", deptCode: "WAT", category: "Drain overflow", zone: "Zone E",
    title: "Drain beside the school overflows onto the road",
    description: "The drain beside the school gate in Lane 3, Mill Road has been overflowing for five days. Dirty water stands on the road and children walk through it every morning.",
    weak: WEAK_REMARK,
    specific: { remark: `${REF_SLOT}: Cleared the blocked drain at the school gate, Lane 3, Mill Road today with a two-person crew and removed one tractor load of silt. Water was flowing freely when we left.`, evidenceType: "photo_ref", evidenceNote: "Before and after photos of the drain, WD-0312" },
    second: { remark: `${REF_SLOT}: Second visit today. Replaced the cracked pipe under the culvert at Lane 3, Mill Road that kept refilling the drain. The road was dry when we left.`, evidenceType: "inspection_note", evidenceNote: "Site inspection note WD-0312-B" },
  },
  {
    key: "pension", label: "Pension not credited", deptCode: "PEN", category: "Pension not credited", zone: "Zone A",
    title: "Pension for November has not reached my account",
    description: "My monthly pension for November has not been credited. The Old Market branch says no payment order came from the pension office. I submitted my life certificate on time.",
    weak: WEAK_REMARK,
    specific: { remark: `${REF_SLOT}: The November payment order had failed because of an old branch code. Code corrected and the order sent again today, payment order 7734. The branch has confirmed the credit.`, evidenceType: "document_ref", evidenceNote: "Payment order 7734 and the bank's credit confirmation" },
    second: { remark: `${REF_SLOT}: Checked again today. The credit had gone to a closed account. Reversed it and paid the current account, payment order 7791.`, evidenceType: "document_ref", evidenceNote: "Reversal note and payment order 7791" },
  },
];

export const withRef = (r: SampleRemark, refNo: string): SampleRemark => ({ ...r, remark: r.remark.replace(REF_SLOT, refNo) });
