import { useRef, useState, type DragEvent } from 'react';
import { FileUp } from 'lucide-react';
import { cn } from '@/utils/cn';
import { formatBytes } from '@/utils/format';
import { ACCEPTED_EXTENSIONS, MAX_UPLOAD_MB, validateDesignFile } from './fileRules';

/** Drag-and-drop or click-to-browse file picker with client-side type/size checks. */
export function Dropzone({ onFile, accept = ACCEPTED_EXTENSIONS, file, error, disabled }: { onFile: (f: File | null, error: string | null) => void; accept?: string[]; file?: File | null; error?: string | null; disabled?: boolean }) {
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const take = (f: File | undefined) => {
    if (!f) return;
    onFile(f, validateDesignFile(f, accept));
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (!disabled) take(e.dataTransfer.files[0]);
  };
  return (
    <div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors disabled:opacity-60',
          dragging ? 'border-primary bg-primary-soft' : error ? 'border-danger/50 bg-danger-soft/40' : 'border-line-strong bg-surface-2/40 hover:border-primary/60 hover:bg-surface-2',
        )}
        aria-describedby="dropzone-help"
      >
        <FileUp className={cn('mb-2 size-6', dragging ? 'text-primary' : 'text-fg-subtle')} />
        {file && !error ? (
          <>
            <p className="font-mono text-[13px] font-medium break-all">{file.name}</p>
            <p className="mt-0.5 text-xs text-fg-subtle">{formatBytes(file.size)} · click or drop to replace</p>
          </>
        ) : (
          <>
            <p className="text-[13px] font-medium">
              Drop a file here or <span className="text-primary">browse</span>
            </p>
            <p id="dropzone-help" className="mt-1 text-xs text-fg-subtle">
              {accept.join(' ')} · up to {MAX_UPLOAD_MB} MB
            </p>
          </>
        )}
      </button>
      <input ref={input} type="file" className="sr-only" accept={accept.join(',')} onChange={(e) => take(e.target.files?.[0] ?? undefined)} tabIndex={-1} aria-hidden />
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
