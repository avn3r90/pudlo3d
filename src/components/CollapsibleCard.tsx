import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface CollapsibleCardProps {
  title: React.ReactNode;
  defaultOpen?: boolean;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}

export const CollapsibleCard: React.FC<CollapsibleCardProps> = ({
  title,
  defaultOpen = true,
  rightSlot,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="section-card">
      <div className="section-collapse-header" onClick={() => setOpen((o) => !o)}>
        <div className="section-collapse-title">
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <h2 className="section-title">{title}</h2>
        </div>
        {rightSlot && (
          <div onClick={(e) => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center' }}>
            {rightSlot}
          </div>
        )}
      </div>
      {open && <div className="section-collapse-body">{children}</div>}
    </div>
  );
};
