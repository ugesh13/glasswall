"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { PRIORITY } from "@/lib/labels";
import { refSlug } from "@/lib/format";
import { SAMPLES } from "@/lib/samples";
import type { DepartmentOption } from "@/lib/services/reads";
import { PRIORITIES, ZONES } from "@/lib/validation/schemas";
import { Icon } from "../icon";
import { Notice } from "../page-head";
import { Field, FormError } from "./fields";
import { useApi, useFocusInvalid } from "./use-api";

const EMPTY = { departmentId: "", categoryId: "", title: "", description: "", zone: "", locality: "", priority: "normal", urgentReason: "" };
const LIMIT_TEXT = { low: "10 days", normal: "5 days", urgent: "2 days" } as const;

export function FileForm({ departments, wards }: { departments: DepartmentOption[]; wards: string[] }) {
  const router = useRouter();
  const { send, failure, busy } = useApi();
  const [v, setV] = useState(EMPTY);
  const [privacy, setPrivacy] = useState(false);
  const [terms, setTerms] = useState(false);
  const [filed, setFiled] = useState(false);
  const [joined, setJoined] = useState<{ refNo: string; people: number } | null>(null);
  const form = useFocusInvalid(failure);
  const twin = useRef<HTMLDivElement>(null);
  const existing = failure?.code === "POSSIBLE_DUPLICATE" ? failure.existing : undefined;
  const reported = failure?.code === "SAME_PROBLEM" ? failure.reported : undefined;
  useEffect(() => { if (existing || reported || joined) twin.current?.focus(); }, [existing, reported, joined]);

  const set = (patch: Partial<typeof EMPTY>) => setV((old) => ({ ...old, ...patch }));
  const errors = failure?.fields ?? {};
  const categories = departments.find((d) => d.id === v.departmentId)?.categories ?? [];
  const ready = privacy && terms && !busy && !filed;

  const fill = (key: string) => {
    const s = SAMPLES.find((x) => x.key === key);
    const d = departments.find((x) => x.code === s?.deptCode);
    if (s && d) set({ departmentId: d.id, categoryId: d.categories.find((c) => c.name === s.category)?.id ?? "", title: s.title, description: s.description, zone: s.zone, locality: "", priority: "normal", urgentReason: "" });
  };

  const submit = async (choice: { fileAnyway?: true; join?: true } = {}) => {
    const { urgentReason, locality, ...rest } = v;
    const done = await send<{ id: string } | { joined: true; refNo: string; people: number }>("/api/complaints", { ...rest, ...(locality.trim() ? { locality } : {}), ...(v.priority === "urgent" ? { urgentReason } : {}), consent: { privacy, terms }, ...choice }, { refresh: false });
    if (done && "joined" in done) { setFiled(true); setJoined(done); }
    else if (done) { setFiled(true); router.push(`/citizen/${done.id}`); }
  };

  return (
    <form ref={form} noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); if (ready) void submit(); }} className="grid gap-7">
      <fieldset className="grid gap-2">
        <legend className="field-label mb-2">Fill in an example</legend>
        <div className="flex flex-wrap gap-2">{SAMPLES.map((s) => <button key={s.key} type="button" className="btn btn-small" onClick={() => fill(s.key)}>{s.label}</button>)}</div>
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Department" error={errors.departmentId}>
          {(p) => <select {...p} className="input" value={v.departmentId} onChange={(e) => set({ departmentId: e.target.value, categoryId: "" })}><option value="">Choose a department</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}
        </Field>
        <Field label="Category" error={errors.categoryId}>
          {(p) => <select {...p} className="input disabled:opacity-60" value={v.categoryId} disabled={!v.departmentId} onChange={(e) => set({ categoryId: e.target.value })}><option value="">{v.departmentId ? "Choose a category" : "Choose a department first"}</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
        </Field>
      </div>

      <Field label="Title" error={errors.title}>
        {(p) => <input {...p} className="input" value={v.title} maxLength={120} autoComplete="off" onChange={(e) => set({ title: e.target.value })} />}
      </Field>
      <Field label="What is wrong?" error={errors.description} hint={`Say what, where and since when. ${v.description.length} of 1500 characters.`}>
        {(p) => <textarea {...p} className="input min-h-36" value={v.description} maxLength={1500} onChange={(e) => set({ description: e.target.value })} />}
      </Field>

      <Field label="Ward or area in Bengaluru (optional)" error={errors.locality} hint="For example Indiranagar. It tells us which office is responsible. The public never sees it.">
        {(p) => <><input {...p} className="input" list="wards" value={v.locality} maxLength={120} autoComplete="off" onChange={(e) => set({ locality: e.target.value })} /><datalist id="wards">{wards.map((w) => <option key={w} value={w} />)}</datalist></>}
      </Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Zone" error={errors.zone}>
          {(p) => <select {...p} className="input" value={v.zone} onChange={(e) => set({ zone: e.target.value })}><option value="">Choose a zone</option>{ZONES.map((z) => <option key={z}>{z}</option>)}</select>}
        </Field>
        <fieldset>
          <legend className="field-label mb-1.5">How urgent is it?</legend>
          <div className="grid grid-cols-3 overflow-hidden rounded-md border border-[#7c8da3]">
            {PRIORITIES.map((p) => (
              <label key={p} className="relative grid min-h-11 cursor-pointer place-items-center border-[#7c8da3] px-2 text-center not-first:border-l has-checked:bg-text has-checked:font-medium has-checked:text-bg has-focus-visible:outline-2 has-focus-visible:-outline-offset-4 has-focus-visible:outline-current">
                <input type="radio" name="priority" value={p} checked={v.priority === p} onChange={() => set({ priority: p })} className="sr-only" />{PRIORITY[p]}
              </label>
            ))}
          </div>
          <p className="hint mt-1.5" aria-live="polite">The department gets {LIMIT_TEXT[v.priority as keyof typeof LIMIT_TEXT]} to fix it.</p>
        </fieldset>
      </div>
      {v.priority === "urgent" && (
        <Field label="Why is it urgent?" hint="One line, at least 10 characters." error={errors.urgentReason}>
          {(p) => <input {...p} className="input" value={v.urgentReason} maxLength={200} autoComplete="off" onChange={(e) => set({ urgentReason: e.target.value })} />}
        </Field>
      )}

      <Notice tone="unproven" icon={<Icon name="alert" />}><p>This is a demo. Please do not enter real names, phone numbers, addresses or ID numbers.</p></Notice>

      <div className="grid gap-1">
        <Consent checked={privacy} onChange={setPrivacy}>I have read the <Link href="/privacy" target="_blank" className="link">privacy notice</Link> and agree that my text is stored for this demo.</Consent>
        <Consent checked={terms} onChange={setTerms}>I accept the <Link href="/terms" target="_blank" className="link">terms</Link>.</Consent>
      </div>

      {existing ? (
        <div ref={twin} tabIndex={-1}>
          <Notice tone="unproven" role="alert" icon={<Icon name="copy" />}>
            <p className="font-medium">You already filed something very similar: <span className="num">{existing.refNo}</span></p>
            <p>A second complaint about the same problem starts a second clock. It does not speed up the first.</p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link href={`/citizen/${existing.id}`} className="btn btn-small">Open that one</Link>
              <button type="button" className="btn btn-small" disabled={!ready} onClick={() => void submit({ fileAnyway: true })}>File anyway</button>
            </div>
          </Notice>
        </div>
      ) : joined ? (
        <div ref={twin} tabIndex={-1}>
          <Notice tone="proven" role="status" icon={<Icon name="check" />}>
            <p className="font-medium">You are counted. {joined.people} people have reported this problem.</p>
            <p>Your text was not saved. You can follow the case on its public page. Only the person who filed it can say that it is fixed.</p>
            <div className="pt-2"><Link href={`/case/${refSlug(joined.refNo)}`} className="btn btn-small">Follow <span className="num">{joined.refNo}</span></Link></div>
          </Notice>
        </div>
      ) : reported ? (
        <div ref={twin} tabIndex={-1}>
          <Notice tone="unproven" role="alert" icon={<Icon name="crowd" />}>
            <p className="font-medium">Somebody in this ward may have reported this already: <span className="num">{reported.refNo}</span></p>
            <p>Is it the same problem? Then we add you to that case, so the department sees that it affects more people. You do not see their text, and they do not see yours.</p>
            <div className="flex flex-wrap gap-2 pt-2">
              <button type="button" className="btn btn-small" disabled={!ready} onClick={() => void submit({ join: true })}>Add me to that case</button>
              <button type="button" className="btn btn-small" disabled={!ready} onClick={() => void submit({ fileAnyway: true })}>Mine is different, file it</button>
            </div>
          </Notice>
        </div>
      ) : <FormError failure={failure} />}

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn btn-main" disabled={!ready}>{joined ? "Added to the case" : busy || filed ? "Filing…" : "File complaint"}</button>
        {!(privacy && terms) && <p className="hint">Tick both boxes to file.</p>}
      </div>
    </form>
  );
}

function Consent({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-action" />
      <span>{children}</span>
    </label>
  );
}
