import React from 'react';
import {
  CREATOR_SIGNATURE_STROKES,
  SIGNATURE_VIEWBOX_HEIGHT,
  SIGNATURE_VIEWBOX_WIDTH,
  signatureStrokeToSvgPath,
} from '../shared/signatureStrokes';

interface CreatorSignatureProps {
  className?: string;
  strokeColor?: string;
  label?: string;
}

export const CreatorSignature: React.FC<CreatorSignatureProps> = ({
  className = 'h-10 w-auto',
  strokeColor = '#14213D',
  label = 'Signature of Mulla Tahoor Irfan',
}) => {
  return (
    <svg
      viewBox={`0 0 ${SIGNATURE_VIEWBOX_WIDTH} ${SIGNATURE_VIEWBOX_HEIGHT}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={label}
    >
      {CREATOR_SIGNATURE_STROKES.map((stroke, idx) => (
        <path
          key={idx}
          d={signatureStrokeToSvgPath(stroke)}
          stroke={strokeColor}
          strokeWidth={stroke.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
};
