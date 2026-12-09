import React, { Suspense, useEffect, useState } from 'react';

// Mounts a lazily loaded dialog the first time it opens and keeps it mounted afterwards,
// so its chunk stays out of the initial bundle without changing how it keeps state.
export function MountWhenOpened({ open, children }: { open: boolean; children: React.ReactNode }) {
  const [opened, setOpened] = useState(open);
  useEffect(() => { if (open) setOpened(true); }, [open]);
  if (!open && !opened) return null;
  return <Suspense fallback={null}>{children}</Suspense>;
}
