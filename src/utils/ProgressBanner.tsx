interface ProgressBannerProps {
  label: string;
}

export const ProgressBanner = ({ label }: ProgressBannerProps): JSX.Element | null => {
  if (!label) {
    return null;
  }
  return (
    <div className="progress-banner" role="status" aria-live="polite">
      <span className="progress-spinner" aria-hidden="true" />
      <span>Processing in progress: {label}… please wait.</span>
    </div>
  );
};
