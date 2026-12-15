type OwlMarkProps = {
  className?: string;
};

export function OwlMark({ className = "size-11" }: OwlMarkProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="48" height="48" rx="14" fill="currentColor" />
      <path
        d="M13 17.5 16.5 11 24 15l7.5-4 3.5 6.5v10.7c0 6.1-4.8 10.8-11 10.8s-11-4.7-11-10.8V17.5Z"
        stroke="var(--logo-mark)"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="19" cy="24" r="3.2" fill="var(--logo-mark)" />
      <circle cx="29" cy="24" r="3.2" fill="var(--logo-mark)" />
      <path d="m24 27-2.2 3h4.4L24 27Z" fill="var(--logo-accent)" />
      <path d="m20 34 4 2 4-2" stroke="var(--logo-mark)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
