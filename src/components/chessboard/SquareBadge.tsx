import React from 'react';
import { MoveClassification } from '../../chess/types';
import { CLASSIFICATION_META } from '../../chess/Classification';
import { ClassificationIcon } from './ClassificationIcon';

interface SquareBadgeProps {
  classification: MoveClassification;
}

export const SquareBadge: React.FC<SquareBadgeProps> = ({ classification }) => {
  const meta = CLASSIFICATION_META[classification];
  if (!meta) return null;

  return (
    <div
      role="img"
      aria-label={`${meta.name}: ${meta.description}`}
      title={`${meta.name}: ${meta.description}`}
      style={{
        position: 'absolute',
        top: '2px',
        right: '2px',
        borderRadius: '50%',
        border: '1.5px solid #ffffff',
        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.5)',
        zIndex: 15,
        userSelect: 'none',
        pointerEvents: 'auto',
        display: 'flex',
        animation: 'badgePop 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
      }}
    >
      <ClassificationIcon classification={classification} size={20} />
    </div>
  );
};
