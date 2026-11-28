import { cn } from '@/utils/cn';

/** Uploaded QReate logo mark/image on #011588 royal blue. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src="/qreate-logo.jpg"
      alt=""
      aria-hidden="true"
      className={cn('h-10 w-auto shrink-0 rounded-md object-contain', className)}
    />
  );
}

export function BrandLogo({ className, imgClassName }: { className?: string; imgClassName?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center', className)}>
      <img
        src="/qreate-logo.jpg"
        alt="QReate"
        className={cn(
          'h-11 w-auto max-w-[165px] rounded-md object-contain sm:h-12 sm:max-w-none md:h-[52px]',
          imgClassName,
        )}
      />
    </span>
  );
}
