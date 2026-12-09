import React, { Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// Mounts a lazily loaded dialog the first time it opens and keeps it mounted afterwards,
// so its chunk stays out of the initial bundle without changing how it keeps state.
// `portal` renders into <body>: dialogs inside views would otherwise be positioned
// relative to the workspace, whose transform/backdrop-filter traps `position: fixed`.
export function MountWhenOpened({ open, portal = false, children }: { open: boolean; portal?: boolean; children: React.ReactNode }) {
  const [opened, setOpened] = useState(open);
  useEffect(() => { if (open) setOpened(true); }, [open]);
  if (!open && !opened) return null;
  const content = <Suspense fallback={null}>{children}</Suspense>;
  return portal ? createPortal(content, document.body) : content;
}
