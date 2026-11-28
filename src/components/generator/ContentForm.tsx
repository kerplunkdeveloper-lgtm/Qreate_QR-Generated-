import { useEffect, useMemo, useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ChevronDown, Eye, EyeOff, Wand2 } from 'lucide-react';
import { CONTENT_TYPE_MAP, TIMEZONES, type FieldSpec } from '@/constants/contentTypes';
import { COUNTRY_CODES } from '@/constants/countries';
import { buildPayload } from '@/lib/qr-encoder/payloads';
import { useEditor } from '@/stores/editorStore';
import type { ContentTypeId, ContentValues } from '@/types/qr';
import { Checkbox, FieldError, Hint, Input, Label, Segmented, Select, Textarea } from '@/components/ui/form';
import { Notice } from '@/components/ui/overlay';
import { useGenerator } from '@/features/qr-generator/GeneratorContext';
import { cn } from '@/utils/cn';

function schemaFor(type: ContentTypeId) {
  return z.record(z.union([z.string(), z.boolean()])).superRefine((v, ctx) => {
    const r = buildPayload(type, v);
    if (!r.ok && r.field) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [r.field], message: r.message });
  });
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function ContentForm() {
  const type = useEditor((s) => s.contentType);
  return <TypeForm key={type} type={type} />;
}

function TypeForm({ type }: { type: ContentTypeId }) {
  const def = CONTENT_TYPE_MAP[type];
  const stored = useEditor((s) => s.valuesByType[type]) ?? def.defaults;
  const setValues = useEditor((s) => s.setValues);
  const resolver = useMemo(() => zodResolver(schemaFor(type)), [type]);
  const form = useForm<ContentValues>({ defaultValues: { ...def.defaults, ...stored }, resolver, mode: 'onChange' });
  const { hints } = useGenerator();

  // form → store
  useEffect(() => {
    const sub = form.watch((v) => {
      const next = v as ContentValues;
      if (!same(next, useEditor.getState().valuesByType[type])) setValues({ ...next });
    });
    return () => sub.unsubscribe();
  }, [form, setValues, type]);

  // store → form (undo/redo, project load, bulk edits)
  useEffect(() => {
    if (!same(stored, form.getValues())) form.reset({ ...def.defaults, ...stored }, { keepTouched: true });
  }, [stored, form, def.defaults]);

  const values = form.watch();
  const grouped = new Map<string, FieldSpec[]>();
  const main: FieldSpec[] = [];
  for (const f of def.fields) {
    if (f.showWhen && !f.showWhen(values)) continue;
    if (f.group) grouped.set(f.group, [...(grouped.get(f.group) ?? []), f]);
    else main.push(f);
  }

  return (
    <form noValidate onSubmit={(e) => e.preventDefault()} className="space-y-4" aria-label={`${def.label} content`}>
      <FieldGrid fields={main} form={form} type={type} />
      {[...grouped].map(([g, fields]) => <FieldGroup key={g} title={g} fields={fields} form={form} type={type} />)}
      {def.notice && <Notice kind={type === 'wifi' || type === 'crypto' ? 'warning' : 'info'}>{def.notice}</Notice>}
      {hints.map((h) => <Notice key={h} kind="info">{h}</Notice>)}
    </form>
  );
}

function FieldGroup({ title, fields, form, type }: { title: string; fields: FieldSpec[]; form: UseFormReturn<ContentValues>; type: ContentTypeId }) {
  const hasValue = fields.some((f) => !!form.getValues(f.name));
  const [open, setOpen] = useState(hasValue);
  return (
    <div className="rounded-lg border border-line">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between px-3.5 py-2.5 text-[13px] font-medium">
        {title} <span className="text-xs font-normal text-muted">(optional)</span>
        <ChevronDown className={cn('ml-auto h-4 w-4 text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="border-t border-line p-3.5"><FieldGrid fields={fields} form={form} type={type} /></div>}
    </div>
  );
}

function FieldGrid({ fields, form, type }: { fields: FieldSpec[]; form: UseFormReturn<ContentValues>; type: ContentTypeId }) {
  return (
    <div className="grid grid-cols-1 gap-x-3 gap-y-4 sm:grid-cols-2">
      {fields.map((f) => (
        <div key={f.name} className={f.half ? 'sm:col-span-1' : 'sm:col-span-2'}>
          <Field spec={f} form={form} type={type} />
        </div>
      ))}
    </div>
  );
}

function Field({ spec, form, type }: { spec: FieldSpec; form: UseFormReturn<ContentValues>; type: ContentTypeId }) {
  const id = `f-${type}-${spec.name}`;
  const { register, setValue, watch, formState } = form;
  const value = watch(spec.name);
  const touched = !!formState.touchedFields[spec.name] || !!formState.dirtyFields[spec.name];
  const err = touched ? (formState.errors[spec.name]?.message as string | undefined) : undefined;
  const [show, setShow] = useState(false);
  const a11y = { id, 'aria-invalid': err ? true : undefined, 'aria-describedby': err ? `${id}-err` : undefined };
  const str = typeof value === 'string' ? value : '';
  const set = (v: string | boolean) => setValue(spec.name, v, { shouldDirty: true, shouldTouch: true, shouldValidate: true });

  if (spec.kind === 'checkbox') {
    return <Checkbox id={id} checked={value === true} onChange={set} label={spec.label} />;
  }
  if (spec.kind === 'segmented') {
    return (
      <div>
        <Label>{spec.label}</Label>
        <Segmented label={spec.label} value={str || spec.options![0].value} onChange={set} options={spec.options!} />
      </div>
    );
  }

  const counter = spec.counter ? `${[...str].length}${spec.maxLength ? ` / ${spec.maxLength}` : ''} chars · ${new TextEncoder().encode(str).length} bytes` : undefined;

  let control;
  switch (spec.kind) {
    case 'textarea':
      control = <Textarea {...a11y} {...register(spec.name)} placeholder={spec.placeholder} maxLength={spec.maxLength} dir="auto" />;
      break;
    case 'select':
      control = <Select {...a11y} {...register(spec.name)}>{spec.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
      break;
    case 'country':
      control = (
        <Select {...a11y} {...register(spec.name)}>
          {COUNTRY_CODES.map((c) => <option key={c.iso} value={c.code}>{c.name} (+{c.code})</option>)}
        </Select>
      );
      break;
    case 'timezone':
      control = <Select {...a11y} {...register(spec.name)}>{TIMEZONES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>;
      break;
    case 'password':
      control = (
        <div className="relative">
          <Input {...a11y} {...register(spec.name)} type={show ? 'text' : 'password'} autoComplete="off" spellCheck={false} className="pr-10" />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-fg" aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      );
      break;
    default: {
      const inputType = spec.kind === 'number' ? 'text' : spec.kind === 'url' ? 'url' : spec.kind;
      control = (
        <Input
          {...a11y}
          {...register(spec.name)}
          type={inputType}
          inputMode={spec.kind === 'number' ? 'decimal' : spec.kind === 'tel' ? 'tel' : undefined}
          placeholder={spec.placeholder}
          maxLength={spec.maxLength}
          autoComplete="off"
          spellCheck={spec.kind === 'text'}
          dir={spec.kind === 'text' ? 'auto' : undefined}
        />
      );
    }
  }

  const needsHttps = spec.kind === 'url' && str.trim() && !/^[a-z][a-z0-9+.-]*:\/\//i.test(str.trim()) && !/^[a-z]+:/i.test(str.trim());
  return (
    <div>
      <Label htmlFor={id} hint={counter}>{spec.label}</Label>
      {control}
      {needsHttps && (
        <button type="button" onClick={() => set(`https://${str.trim().replace(/^\/+/, '')}`)} className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-brand-blue hover:underline">
          <Wand2 className="h-3 w-3" /> Use https://{str.trim().replace(/^\/+/, '').slice(0, 40)}
        </button>
      )}
      <FieldError id={`${id}-err`}>{err}</FieldError>
      {spec.help && (!err || spec.kind === 'password') && <Hint>{spec.help}</Hint>}
    </div>
  );
}
