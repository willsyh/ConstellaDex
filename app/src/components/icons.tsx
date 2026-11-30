import type { SVGProps } from 'react';

/** Meteor (shooting star) in the lucide line style — lucide has no meteor/comet glyph. */
export function Meteor(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
      className={`lucide ${props.className ?? ''}`}
    >
      <circle cx="17" cy="7" r="3" />
      <path d="M14.5 9.5 4 20" />
      <path d="M12 5.5 7 10.5" />
      <path d="M18.5 12 13.5 17" />
    </svg>
  );
}
